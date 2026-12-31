// Doble mínimo de Tone. Observamos las llamadas de salida, sin AudioContext.
export const synths = [];
export async function start() {}
export class Synth {}

export class Volume {
  mute = false;
  constructor(db) {
    this.volume = { value: db, rampTo: (next) => { this.volume.value = next; } };
  }
  connect(output) { this.output = output; return this; }
  dispose() {}
}

export class Compressor {
  constructor(options) { this.options = options; }
  toDestination() { this.output = "destination"; return this; }
  dispose() { this.disposed = true; }
}

export class Reverb {
  connect(output) { this.output = output; return this; }
  dispose() {}
}

export class PolySynth {
  calls = [];
  constructor() { synths.push(this); }
  chain(output, effect) { this.output = output; this.effect = effect; }
  triggerAttackRelease(notes) { this.calls.push(notes); }
  releaseAll() {}
  dispose() { this.disposed = true; }
}
