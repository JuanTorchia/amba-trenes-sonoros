import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import AdmZip from "adm-zip";

// Node necesita las extensiones explícitas que resuelve tsx en el build.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const local = ["../lib/lines", "./fallback-data", "./service-day"].includes(specifier);
    return next(local ? specifier + ".ts" : specifier, context);
  },
});
const { refresh } = await import("../scripts/gtfs.ts");
hooks.deregister();

const urls = ["https://uno.example/trenes.zip", "https://dos.example/trenes.zip"];
const now = new Date("2026-01-06T01:30:00Z"); // Todavía es lunes 5 en Buenos Aires.
const monday = "20260105";
const calendar = [
  "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date",
  "H,1,1,1,1,1,0,0,20260101,20260131",
  "D,0,0,0,0,0,0,1,20260101,20260131",
].join("\n");
const fields = "service_id,date,exception_type\n";

function archive(overrides = {}) {
  const zip = new AdmZip();
  const files = {
    routes: "route_id,route_short_name\nr,Mitre",
    trips: "trip_id,route_id,service_id\na,r,H\nb,r,D",
    stop_times: [
      "trip_id,departure_time",
      "a,08:10:00", "a,08:30:00",
      "b,09:10:00", "b,09:45:00",
    ].join("\n"),
    calendar,
    ...overrides,
  };
  for (const [file, text] of Object.entries(files)) {
    if (text !== null) zip.addFile(file + ".txt", Buffer.from(text));
  }
  return zip.toBuffer();
}

function setup(t, responses, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), "amba-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, "schedule.json");
  const calls = [];
  const request = async (url, init) => {
    calls.push([url, init.redirect]);
    return responses[calls.length - 1];
  };
  return {
    output, dir, calls,
    run: () => refresh(dir, urls.slice(0, responses.length), { now, request, ...options }),
    read: () => JSON.parse(readFileSync(output, "utf8")),
  };
}

test("lunes local, una sola ruta, segundo origen tras un 404", async (t) => {
  const zip = archive();
  const f = setup(t, [new Response(null, { status: 404 }), new Response(zip)]);
  await f.run();
  assert.deepEqual(f.calls, urls.map(url => [url, "error"]));
  const result = f.read();
  assert.equal(result.source, urls[1]);
  assert.equal(result.referenceDate, monday);
  assert.deepEqual(result.trips.map(v => [v.tripId, v.startsAtMinute, v.durationMinutes]), [["a", 490, 20]]);
  assert.deepEqual(readFileSync(join(f.dir, "raw/gtfs.zip")), zip);
});

test("baja del hábil y alta del domingo en la fecha elegida", async (t) => {
  const zip = archive({ calendar_dates: fields + "H,20260107,2\nD,20260107,1\nH,20260108,1" });
  const f = setup(t, [new Response(zip)], { referenceDate: "20260107" });
  await f.run();
  assert.equal(f.read().referenceDate, "20260107");
  assert.deepEqual(f.read().trips.map(v => v.tripId), ["b"]);
});

test("sólo calendar_dates y ejecución el sábado, selecciona el lunes", async (t) => {
  const zip = archive({ calendar: null, calendar_dates: fields + "D,20260103,1\nH,20260105,1" });
  const f = setup(t, [new Response(zip)], { now: new Date("2026-01-03T18:00:00Z") });
  await f.run();
  assert.equal(f.read().referenceDate, monday);
  assert.deepEqual(f.read().trips.map(v => v.tripId), ["a"]);
});

test("descarta un ZIP roto y no acorta un viaje que termina después de medianoche", async (t) => {
  const zip = archive({ stop_times: "trip_id,departure_time\na,23:55:00\na,24:12:00" });
  const f = setup(t, [new Response("truncado"), new Response(zip)]);
  await f.run();
  const result = f.read();
  assert.equal(result.source, urls[1]);
  assert.deepEqual(result.trips.map(v => [v.startsAtMinute, v.durationMinutes]), [[1435, 17]]);
});

const old = Buffer.from('{ "source": "schedule anterior", "trips": [] }\n');
const expired = new Date("2026-02-01T12:00:00Z");
for (const [name, response, options] of [
  ["404", new Response(null, { status: 404 })],
  ["ZIP roto", new Response("no es un ZIP")],
  ["redirección sin autorizar", Response.redirect("https://tres.example/trenes.zip")],
  ["hora inválida", new Response(archive({ stop_times: "trip_id,departure_time\na,08:10:00\na,08:60:00" }))],
  ["baja futura no extiende vigencia", new Response(archive({
    calendar_dates: fields + "H,20260203,2",
  })), { now: expired, referenceDate: monday }],
  ["sin horarios", new Response(archive({ stop_times: null }))],
  ["fecha inexistente", new Response(archive()), { referenceDate: "20260230" }],
  ["fecha fuera del calendario", new Response(archive()), { referenceDate: "20260202" }],
  ["fecha histórica no salva un feed vencido", new Response(archive()), { now: expired, referenceDate: monday }],
  ["feed_info vencido", new Response(archive({ feed_info: "feed_end_date\n20260104" }))],
  ["sin calendario", new Response(archive({ calendar: null }))],
  ["sin servicio por excepción", new Response(archive({ calendar_dates: fields + "H,20260105,2" }))],
]) {
  test(name + " conserva el snapshot byte por byte", async (t) => {
    const f = setup(t, [response], options);
    writeFileSync(f.output, old);
    await f.run();
    assert.ok(readFileSync(f.output).equals(old), "Cambió el archivo anterior");
    assert.equal(existsSync(join(f.dir, "raw/gtfs.zip")), false);
  });
}

test("sin archivo anterior ni fuente utilizable genera una muestra sintética", async (t) => {
  const f = setup(t, [new Response(null, { status: 404 })]);
  await f.run();
  assert.equal(f.read().source, "fallback-synthetic");
  assert.ok(f.read().trips.length > 0);
});
