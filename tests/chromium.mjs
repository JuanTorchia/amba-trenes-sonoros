// Prueba local con el Chromium instalado. El protocolo viaja por dos pipes
// privados del proceso hijo. No abre un puerto de depuración.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function chromium(t) {
  const profile = await mkdtemp(join(tmpdir(), "amba-browser-"));
  const proc = spawn(process.env.CHROME_BIN || "chromium", [
    "--headless", "--disable-background-networking", "--no-first-run", "--mute-audio",
    "--remote-debugging-pipe", `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"] });

  const closed = new Promise(resolve => proc.once("close", resolve));
  t.after(async () => {
    if (proc.pid && proc.exitCode === null) proc.kill();
    await closed;
    await rm(profile, { recursive: true, force: true });
  });
  await once(proc, "spawn");

  const input = proc.stdio[3];
  const output = proc.stdio[4];
  let buffer = "";
  let id = 0;
  let sessionId;
  const pending = new Map();
  function fail(error) {
    for (const p of pending.values()) p.reject(error);
    pending.clear();
  }
  input.on("error", fail);
  output.on("error", fail);
  output.on("end", () => fail(new Error("Chromium cerró el canal de pruebas")));
  output.setEncoding("utf8").on("data", chunk => {
    buffer += chunk;
    const replies = buffer.split("\0");
    buffer = replies.pop();
    for (const text of replies) {
      const reply = JSON.parse(text);
      const entry = pending.get(reply.id);
      if (!entry) continue;
      pending.delete(reply.id);
      if (reply.error) entry.reject(new Error(reply.error.message));
      else entry.resolve(reply.result);
    }
  });

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (!input.writable || output.readableEnded) return reject(new Error("Chromium desconectado"));
      pending.set(++id, { resolve, reject });
      input.write(JSON.stringify({ id, sessionId, method, params }) + "\0");
    });
  }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId;
  await send("Page.bringToFront");
  return send;
}
