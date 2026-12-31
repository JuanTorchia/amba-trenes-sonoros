import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Compressor, synths } from "./tone.mjs";

// Node no conoce los alias de Next. Sustituimos sólo el horario y la salida de audio.
const aliases = new Map([
  ["@/data/schedule.json", "./horario.mjs"],
  ["tone", "./tone.mjs"],
  ["./scales", "../lib/scales.ts"],
]);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const path = aliases.get(specifier);
    return path ? next(new URL(path, import.meta.url).href, context) : next(specifier, context);
  },
});
const { getActiveTrainsAt, getLines, nowToMinute } = await import("../lib/schedule.ts");
const { noteForIndex } = await import("../lib/scales.ts");
const { TrainsConductor } = await import("../lib/sonify.ts");
hooks.deregister();

test("el viaje incluye la salida y excluye la llegada, con reloj local fijo", () => {
  const t = nowToMinute(new Date(2026, 0, 2, 8, 0, 59));
  assert.equal(t, 480);
  const active = (minute) => getActiveTrainsAt(minute).map(({ tripId, progress, note }) =>
    [tripId, progress, note]);
  assert.deepEqual(active(t - 1), []);
  assert.deepEqual(active(t), [["a", 0, "C3"]]);
  assert.deepEqual(active(t + 5), [["a", 0.5, "C3"], ["b", 0, "C4"]]);
  assert.deepEqual(active(t + 10), [["c", 0, "C5"]]);
  assert.deepEqual(active(t + 11), []);
  assert.deepEqual(active(t - 1440), active(t));
  assert.deepEqual(active(t + 1440), active(t));
});

test("cada 15 minutos se repiten los cinco grados de tres octavas", () => {
  const notes = [3, 4, 5].flatMap(octave => [..."CDEGA"].map(name => name + octave));
  for (let i = 0; i < 1440; i++) assert.equal(noteForIndex(i), notes[i % 15]);
});

function conductor(t) {
  synths.length = 0;
  const engine = new TrainsConductor(getLines());
  t.after(() => engine.stop());
  return engine;
}

test("cada línea recibe hasta cuatro notas distintas por pulso", async (t) => {
  const engine = conductor(t);
  const [sur, norte] = getActiveTrainsAt(485);
  const trains = ["C3", "C3", "D3", "E3", "G3", "A3"].map(note => ({ ...sur, note }));
  engine.playTick([...trains, norte]);
  assert.equal(synths.length, 0);
  await engine.start();
  engine.playTick([...trains, norte]);
  assert.deepEqual(synths.map(s => s.calls), [[["C3", "D3", "E3", "G3"]], [["C4"]]]);
});

test("la mezcla completa pasa por el limitador antes de la salida", async (t) => {
  const engine = conductor(t);
  await engine.start();
  assert.equal(synths.length, getLines().length);
  const master = synths[0].effect.output;
  const limiter = master.output;
  for (const { effect: reverb } of synths) assert.equal(reverb.output, master);
  assert.equal(master.volume.value, -15);
  assert.ok(limiter instanceof Compressor);
  assert.deepEqual(limiter.options, {
    threshold: -6,
    knee: 0,
    ratio: 20,
    attack: 0.001,
    release: 0.25,
  });
  assert.equal(limiter.output, "destination");
  engine.stop();
  assert.equal(limiter.disposed, true);
});

test("silenciar y regular una línea deja a la otra independiente", async (t) => {
  const engine = conductor(t);
  const trains = getActiveTrainsAt(485);
  await engine.start();
  const [sur, norte] = synths;
  engine.setLineVolumeDb("norte", -12);
  assert.equal(sur.output.volume.value, 0);
  engine.setMuted("sur", true);
  const silenced = sur.output.volume.value;
  engine.setLineVolumeDb("sur", -9);
  engine.playTick(trains);
  assert.equal(sur.output.mute, true);
  assert.equal(sur.output.volume.value, silenced);
  assert.equal(norte.output.mute, false);
  assert.equal(norte.output.volume.value, -12);
  assert.deepEqual(sur.calls, []);
  assert.deepEqual(norte.calls, [["C4"]]);
  engine.setMuted("sur", false);
  engine.playTick(trains);
  assert.equal(sur.output.mute, false);
  assert.equal(sur.output.volume.value, -9);
  assert.deepEqual(sur.calls, [["C3"]]);
  assert.deepEqual(norte.calls, [["C4"], ["C4"]]);
});

test("los ajustes previos a escuchar están vigentes en el primer pulso", async (t) => {
  const engine = conductor(t);
  engine.setMuted("sur", true);
  engine.setLineVolumeDb("norte", -18);
  assert.equal(synths.length, 0);
  await engine.start();
  engine.playTick(getActiveTrainsAt(485));
  const [sur, norte] = synths;
  assert.deepEqual(sur.calls, []);
  assert.equal(sur.output.mute, true);
  assert.deepEqual(norte.calls, [["C4"]]);
  assert.equal(norte.output.volume.value, -18);
});

test("al reanudar se conserva la mezcla con los cambios de la pausa", async (t) => {
  const engine = conductor(t);
  const trains = getActiveTrainsAt(485);
  await engine.start();
  engine.setLineVolumeDb("sur", -8);
  engine.setLineVolumeDb("norte", -10);
  engine.setMuted("norte", true);
  engine.stop();
  engine.playTick(trains);
  assert.ok(synths.every(s => s.disposed && !s.calls.length));
  engine.setLineVolumeDb("sur", -15);
  await engine.start();
  engine.playTick(trains);
  const [, , sur, norte] = synths;
  assert.equal(sur.output.volume.value, -15);
  assert.deepEqual(sur.calls, [["C3"]]);
  assert.equal(norte.output.mute, true);
  assert.deepEqual(norte.calls, []);
  engine.setMuted("norte", false);
  assert.equal(norte.output.volume.value, -10);
});
