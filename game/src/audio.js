// All sound is synthesised with WebAudio — no audio files, no network.
// A tiny synth: oscillators + noise, with a mute toggle persisted in memory.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol = 0.3, lowpass = 1200, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // Named game sounds.
  gobble() {
    // A comic two-note gobble: low cluck, high cluck.
    this.tone(180, 0.09, 'square', 0.28, 120);
    this.tone(320, 0.08, 'square', 0.22, 240, 0.09);
    this.tone(240, 0.12, 'square', 0.22, 150, 0.18);
  }
  jump() { this.tone(300, 0.16, 'sine', 0.32, 620); }
  doubleJump() { this.tone(420, 0.14, 'sine', 0.3, 880); }
  dash() { this.noise(0.22, 0.35, 2600); this.tone(200, 0.2, 'sawtooth', 0.12, 700); }
  pickup() { this.tone(880, 0.08, 'sine', 0.3); this.tone(1320, 0.12, 'sine', 0.28, null, 0.07); }
  feather() { this.tone(660, 0.1, 'triangle', 0.3); this.tone(990, 0.1, 'triangle', 0.3, null, 0.09); this.tone(1320, 0.16, 'triangle', 0.3, null, 0.18); }
  chili() { this.tone(520, 0.12, 'sawtooth', 0.25, 1040); this.noise(0.15, 0.2, 3200, 0.05); }
  hit() {
    this.noise(0.25, 0.5, 700);
    this.tone(160, 0.3, 'sawtooth', 0.35, 60);
    this.tone(300, 0.1, 'square', 0.2, 180, 0.05); // squawk
  }
  spotted() { this.tone(1100, 0.09, 'square', 0.22); this.tone(1100, 0.09, 'square', 0.22, null, 0.12); }
  stageClear() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.3, null, i * 0.09));
  }
  escaped() {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.32, null, i * 0.11));
    this.noise(0.5, 0.12, 5000, 0.2);
  }
  caught() {
    [392, 370, 349, 311].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.22, null, i * 0.22));
  }
  click() { this.tone(700, 0.05, 'sine', 0.25); }
}
