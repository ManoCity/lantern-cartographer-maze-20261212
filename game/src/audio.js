// Synthesised sound: no audio files, every cue is a few oscillators.
// The context only starts after the player's first gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, seconds, { type = "sine", gain = 0.16, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + seconds);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  step(sprinting) {
    this.tone(sprinting ? 150 : 120, 0.07, { type: "triangle", gain: 0.045, slideTo: 70 });
  }

  chalk() {
    this.tone(1900, 0.09, { type: "sawtooth", gain: 0.025, slideTo: 1200 });
  }

  seal(index) {
    const base = 523.25 * Math.pow(2, index / 6);
    this.tone(base, 0.5, { gain: 0.16 });
    this.tone(base * 1.5, 0.65, { gain: 0.12, delay: 0.09 });
    this.tone(base * 2, 0.8, { gain: 0.08, delay: 0.18 });
  }

  gateOpen() {
    this.tone(98, 1.4, { type: "sawtooth", gain: 0.045, slideTo: 65 });
    for (const [i, f] of [261.6, 329.6, 392, 523.3].entries()) {
      this.tone(f, 1.1, { type: "triangle", gain: 0.14, delay: i * 0.13 });
    }
  }

  wispTouch() {
    this.tone(880, 0.45, { type: "sawtooth", gain: 0.07, slideTo: 180 });
    this.tone(440, 0.6, { gain: 0.1, slideTo: 110, delay: 0.05 });
  }

  ping() {
    this.tone(1318, 0.7, { gain: 0.07, slideTo: 1174 });
  }

  locked() {
    this.tone(196, 0.18, { type: "square", gain: 0.05 });
    this.tone(147, 0.24, { type: "square", gain: 0.05, delay: 0.13 });
  }

  win() {
    for (const [i, f] of [392, 523.3, 659.3, 784, 1046.5].entries()) {
      this.tone(f, 1.2, { type: "triangle", gain: 0.15, delay: i * 0.14 });
    }
  }
}
