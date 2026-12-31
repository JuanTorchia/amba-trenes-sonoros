// Con la app local sobre el horario sintético. Ver CONTRIBUTING.md.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "./chromium.mjs";

test("reproductor por teclado y árbol de accesibilidad", { timeout: 60000 }, async t => {
  const path = new URL("../data/schedule.json", import.meta.url);
  const { source, lines } = JSON.parse(await readFile(path, "utf8"));
  assert.match(source, /^fallback-synthetic/);
  assert.ok(lines.length);
  const send = await chromium(t);
  const url = "http://127.0.0.1:3000/";
  const { errorText } = await send("Page.navigate", { url });
  assert.ifError(errorText);

  async function evaluate(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true });
    assert.ifError(exceptionDetails);
    return result.value;
  }

  async function until(check, message) {
    const limit = Date.now() + 10000;
    do {
      if (await check()) return;
      await delay(30);
    } while (Date.now() < limit);
    assert.fail(message);
  }

  await until(() => evaluate('document.querySelector(".reproductor button")?.matches(":enabled")'),
    "No se habilitó el reproductor. Revisá que Next esté en 127.0.0.1:3000.");
  assert.equal(await evaluate("location.href"), url);
  assert.ok((await evaluate("document.body.innerText")).includes(source));

  const codes = { Tab: 9, Enter: 13, Space: 32, End: 35, Home: 36, ArrowLeft: 37, ArrowRight: 39 };
  async function key(code, shift = false) {
    const text = code === "Enter" ? "\r" : code === "Space" ? " " : "";
    const params = {
      code, key: code === "Space" ? " " : code,
      windowsVirtualKeyCode: codes[code], modifiers: shift ? 8 : 0,
    };
    await send("Input.dispatchKeyEvent", { type: "keyDown", ...params, text });
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...params });
  }

  // Usamos los nombres y estados que expone Chromium, incluso si el control está deshabilitado.
  async function control(role, name, props = {}) {
    await until(async () => {
      const { nodes } = await send("Accessibility.getFullAXTree");
      const matches = nodes.filter(n => !n.ignored && n.name?.value === name && n.role?.value === role);
      assert.ok(matches.length <= 1, `Nombre repetido: ${name}`);
      if (!matches.length) return false;
      const state = Object.fromEntries(matches[0].properties.map(p => [p.name, p.value.value]));
      state.value = matches[0].value?.value;
      return Object.entries(props).every(([k, v]) => String(state[k]) === String(v));
    }, `Falta ${role} «${name}» con ${JSON.stringify(props)}`);
    if (props.focused) {
      assert.ok(await evaluate(`(() => {
        const e = document.activeElement;
        const css = getComputedStyle(e);
        return e.matches(":focus-visible") && css.outlineStyle !== "none" &&
          parseFloat(css.outlineWidth) >= 2 && !["transparent", "rgba(0, 0, 0, 0)"].includes(css.outlineColor);
      })()`), `Foco invisible: ${name}`);
    }
  }

  const focus = { focused: true };
  async function slider(name, value, label) {
    // En Chromium el protocolo puede devolver el número crudo en "valuetext".
    // Comprobamos el valor numérico en el árbol y la etiqueta en el control real.
    await control("slider", name, { ...focus, value });
    assert.equal(await evaluate('document.activeElement.getAttribute("aria-valuetext")'), label);
  }
  const play = "Escuchar el AMBA";
  const follow = "Seguir hora actual";
  const time = "Hora programada";
  await key("Tab");
  await control("button", play, focus);
  await key("Enter");
  await control("button", "Pausar sonificación", focus);
  await key("Space");
  await control("button", play, focus);
  await key("Tab");
  await control("checkbox", follow, { ...focus, checked: true });
  await control("slider", time, { disabled: true });
  await key("Space");
  await control("checkbox", follow, { ...focus, checked: false });
  await key("Tab");
  await control("slider", time, focus);
  for (const [code, minute, label] of [["Home", 0, "00:00"], ["ArrowRight", 1, "00:01"], ["End", 1439, "23:59"]]) {
    await key(code);
    await slider(time, minute, label);
  }
  // Elegí una hora manual distinta de la local. Al volver al reloj
  // tiene que actualizarse incluso en pausa.
  if (await evaluate("new Date().getHours() >= 12")) await key("Home");
  await key("Tab", true);
  await key("Space");
  await control("checkbox", follow, { ...focus, checked: true });
  await control("slider", time, { disabled: true });

  await until(() => evaluate(`(() => {
    const now = new Date();
    const local = now.getHours() * 60 + now.getMinutes();
    const selected = document.querySelector('.reproductor input[type="range"]').valueAsNumber;
    return selected === local || selected === (local + 1439) % 1440;
  })()`), "No volvió a la hora local en pausa");

  for (const [i, { name }] of lines.entries()) {
    const mute = `Silenciar línea ${name}`;
    const volume = `Volumen de ${name}`;
    await key("Tab");
    await control("button", mute, { ...focus, pressed: false });
    await key("Tab");
    await slider(volume, 0, "0 dB");
    await key("ArrowLeft");
    await slider(volume, -1, "-1 dB");
    await key("Tab", true);
    await key("Space");
    await control("button", mute, { ...focus, pressed: true });
    await control("slider", volume, { disabled: true });
    if (i + 1 < lines.length) {
      await key("Tab");
      await control("button", `Silenciar línea ${lines[i + 1].name}`, focus);
      await key("Tab", true);
      await control("button", mute, { ...focus, pressed: true });
    }
    await key("Enter");
    await control("button", mute, { ...focus, pressed: false });
    await key("Tab");
    await slider(volume, -1, "-1 dB");
  }
});
