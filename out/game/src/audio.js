// audio.js — Semua bunyi disintesis dengan WebAudio, tanpa file audio.
// Mesin berdengung mengikuti kecepatan, koin berdenting, tabrakan berdebum,
// nitro mendesing, hitung mundur berbip, dan finis berfanfare kecil.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      // Dengung mesin: dua osilator sawtooth yang nadanya mengikuti kecepatan.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      const sub = this.ctx.createOscillator();
      sub.type = 'square';
      sub.frequency.value = 30;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.4;
      this.engineOsc.connect(this.engineGain);
      sub.connect(subGain);
      subGain.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      sub.start();
      this._engineSub = sub;
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  setEngine(speedRatio, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165 + (boosting ? 45 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
    if (this._engineSub) this._engineSub.frequency.setTargetAtTime(freq / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.06, t, 0.1);
  }

  engineOff() {
    if (!this.ctx || !this.engineGain) return;
    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  coin() { this._tone(1320, 0.12, 'sine', 0.25, 1980); }
  nitroPickup() { this._tone(520, 0.18, 'triangle', 0.25, 1040); }
  wrench() { this._tone(660, 0.1, 'square', 0.18); this._tone(990, 0.16, 'square', 0.18); }
  boost() { this._noise(0.5, 0.3, 2400); }
  crash() { this._noise(0.22, 0.5, 500); this._tone(90, 0.2, 'sine', 0.4, 45); }
  scrape() { this._noise(0.12, 0.18, 1200); }
  bump() { this._tone(180, 0.08, 'sine', 0.25, 120); }
  beep(final) {
    if (final) { this._tone(880, 0.45, 'square', 0.25); }
    else this._tone(440, 0.16, 'square', 0.22);
  }
  lap() { this._tone(523, 0.12, 'triangle', 0.25); this._tone(784, 0.2, 'triangle', 0.25); }
  finish() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.28, 'triangle', 0.28), i * 130);
    });
  }
}
