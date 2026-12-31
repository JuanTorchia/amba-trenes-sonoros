// Doble mínimo de Tone. Observamos las llamadas de salida, sin AudioContext.
export const synths = [];
export async function start() {}
export class Synth {}

export class Volume {
  mute = false;
  constructor(db) {
    this.volume = { value: db, rampTo: (next) => { this.volume.value = next; } };
  }
  toDestination() { return this; }
  dispose() {}
}

export class Reverb {
  connect() { return this; }
  dispose() {}
}

export class PolySynth {
  calls = [];
  constructor() { synths.push(this); }
  chain(output) { this.output = output; }
  triggerAttackRelease(notes) { this.calls.push(notes); }
  releaseAll() {}
  dispose() { this.disposed = true; }
}
