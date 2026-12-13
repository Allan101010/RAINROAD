// Audio 100 % procedural con Web Audio (sin archivos): motor por auto según cilindros y
// disposición, turbo, válvula de alivio, cambios, llantas, choques, viento, lluvia y música.

let ctx = null;
const buses = {};
let noiseBuf = null;

export function audioCtx() { return ctx; }

export function unlockAudio(settings) {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    buses.master = ctx.createGain(); buses.master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4;
    comp.connect(buses.master);
    buses.music = ctx.createGain(); buses.music.connect(comp);
    buses.sfx = ctx.createGain(); buses.sfx.connect(comp);
    buses.engine = ctx.createGain(); buses.engine.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  if (settings) setVolumes(settings);
  return ctx;
}

export function setVolumes(s) {
  if (!ctx) return;
  const t = ctx.currentTime;
  buses.music.gain.setTargetAtTime(s.music * 0.5, t, 0.1);
  buses.sfx.gain.setTargetAtTime(s.sfx, t, 0.1);
  buses.engine.gain.setTargetAtTime(s.engine * 0.8, t, 0.1);
}

export function suspendAudio(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }

function noiseSource() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); return s; }

// ---------- Motor ----------
// Un ciclo del motor (720° de cigüeñal) a 3000 rpm grabado en un búfer; se reproduce en bucle
// variando la velocidad con las rpm. La forma de los pulsos depende del tipo de motor.
function engineCycle(voice, load) {
  const ref = 3000;
  const cycle = 120 / ref; // s por ciclo de 4 tiempos
  const sr = ctx.sampleRate;
  const len = Math.round(cycle * sr);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  let fires = [];
  const cyl = voice.cyl;
  if (voice.layout === 'rotary') { for (let i = 0; i < 6; i++) fires.push({ t: i / 6, a: 1 }); }
  else if (voice.layout === 'v8cross') { const pat = [0, 0.125, 0.3125, 0.375, 0.5, 0.625, 0.8125, 0.875]; fires = pat.map((t, i) => ({ t, a: i % 3 === 0 ? 1.25 : 0.85 })); }
  else if (voice.layout === 'boxer') { const pat = [0, 0.2, 0.5, 0.7]; fires = pat.map((t, i) => ({ t, a: i % 2 ? 0.8 : 1.15 })); }
  else for (let i = 0; i < cyl; i++) fires.push({ t: i / cyl, a: 1 + (Math.random() - 0.5) * 0.12 });
  const reso = [voice.layout === 'rotary' ? 480 : 260, 720, 1350].map(f => f * voice.pitch);
  for (const f of fires) {
    const start = Math.floor(f.t * len);
    const plen = Math.floor(len / Math.max(2, fires.length) * 1.6);
    for (let k = 0; k < plen; k++) {
      const tt = k / sr;
      const env = Math.exp(-tt * (load ? 160 : 230));
      let v = Math.sin(2 * Math.PI * reso[0] * tt) * 0.9 + Math.sin(2 * Math.PI * reso[1] * tt) * 0.35 * voice.rasp + Math.sin(2 * Math.PI * reso[2] * tt) * 0.18 * voice.rasp;
      v += (Math.random() * 2 - 1) * 0.25 * voice.rasp * env;
      d[(start + k) % len] += v * env * f.a * (load ? 1 : 0.55);
    }
  }
  // fundamental de bajo (cuerpo del sonido)
  const fBase = fires.length;
  for (let i = 0; i < len; i++) d[i] += Math.sin(2 * Math.PI * fBase * i / len) * 0.35 + Math.sin(2 * Math.PI * fBase * 0.5 * i / len) * (voice.layout === 'v8cross' ? 0.25 : 0.08);
  let mx = 0; for (let i = 0; i < len; i++) mx = Math.max(mx, Math.abs(d[i]));
  for (let i = 0; i < len; i++) d[i] /= mx || 1;
  return { buf, ref };
}

function distCurve(k) {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
  return c;
}

export class EngineSound {
  constructor(voice, opts = {}) {
    this.voice = voice;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    (this.pan ? this.out.connect(this.pan) : null);
    (this.pan || this.out).connect(opts.bus || buses.engine);
    const on = engineCycle(voice, true), off = engineCycle(voice, false);
    this.ref = on.ref;
    this.srcOn = ctx.createBufferSource(); this.srcOn.buffer = on.buf; this.srcOn.loop = true;
    this.srcOff = ctx.createBufferSource(); this.srcOff.buffer = off.buf; this.srcOff.loop = true;
    this.gOn = ctx.createGain(); this.gOff = ctx.createGain();
    this.shaper = ctx.createWaveShaper(); this.shaper.curve = distCurve(2 + voice.rasp * 6);
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.9;
    this.srcOn.connect(this.gOn); this.srcOff.connect(this.gOff);
    this.gOn.connect(this.shaper); this.gOff.connect(this.shaper);
    this.shaper.connect(this.lp); this.lp.connect(this.out);
    // admisión
    this.intake = noiseSource();
    this.intakeF = ctx.createBiquadFilter(); this.intakeF.type = 'bandpass'; this.intakeF.Q.value = 1.2;
    this.intakeG = ctx.createGain(); this.intakeG.gain.value = 0;
    this.intake.connect(this.intakeF); this.intakeF.connect(this.intakeG); this.intakeG.connect(this.out);
    // turbo
    if (voice.turbo) {
      this.whistle = ctx.createOscillator(); this.whistle.type = 'sine';
      this.whistleG = ctx.createGain(); this.whistleG.gain.value = 0;
      this.whistle.connect(this.whistleG); this.whistleG.connect(this.out);
      this.whistle.start();
      this.bov = noiseSource();
      this.bovF = ctx.createBiquadFilter(); this.bovF.type = 'bandpass'; this.bovF.frequency.value = 2600; this.bovF.Q.value = 1.4;
      this.bovG = ctx.createGain(); this.bovG.gain.value = 0;
      this.bov.connect(this.bovF); this.bovF.connect(this.bovG); this.bovG.connect(this.out);
      this.bov.start();
    }
    this.srcOn.start(); this.srcOff.start(); this.intake.start();
    this.lastShift = 0; this.lastBlow = 0; this.volume = opts.volume ?? 1;
    this.out.gain.setTargetAtTime(0.55 * this.volume, ctx.currentTime, 0.2);
  }

  update(rpm, throttle, boost, blowoff, limiter, shiftEvent, redline) {
    const t = ctx.currentTime;
    const rate = Math.max(0.2, rpm / this.ref);
    this.srcOn.playbackRate.setTargetAtTime(rate, t, 0.015);
    this.srcOff.playbackRate.setTargetAtTime(rate, t, 0.015);
    const load = Math.min(1, throttle);
    const lim = limiter > 0 ? 0.55 : 1;
    this.gOn.gain.setTargetAtTime((0.25 + load * 0.75) * lim, t, 0.03);
    this.gOff.gain.setTargetAtTime((1 - load) * 0.7, t, 0.05);
    const r = rpm / redline;
    this.lp.frequency.setTargetAtTime(500 + r * 2600 + load * 2600, t, 0.04);
    this.intakeF.frequency.setTargetAtTime(400 + r * 1800, t, 0.05);
    this.intakeG.gain.setTargetAtTime(load * r * 0.12 * this.voice.rasp, t, 0.05);
    if (this.whistle) {
      this.whistle.frequency.setTargetAtTime(1800 + boost * 5200, t, 0.05);
      this.whistleG.gain.setTargetAtTime(boost * boost * 0.035, t, 0.05);
      if (blowoff > 0.9 && t - this.lastBlow > 0.6) {
        this.lastBlow = t;
        this.bovG.gain.cancelScheduledValues(t);
        this.bovG.gain.setValueAtTime(0.32, t);
        this.bovG.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        this.bovF.frequency.setValueAtTime(3400, t); this.bovF.frequency.exponentialRampToValueAtTime(1200, t + 0.4);
      }
    }
    if (shiftEvent !== this.lastShift) {
      this.lastShift = shiftEvent;
      this.out.gain.cancelScheduledValues(t);
      this.out.gain.setValueAtTime(0.25 * this.volume, t);
      this.out.gain.linearRampToValueAtTime(0.55 * this.volume, t + 0.12);
      click(0.15, 180);
    }
  }

  setVolume(v, pan = 0) { this.volume = v; this.out.gain.setTargetAtTime(0.55 * v, ctx.currentTime, 0.1); if (this.pan) this.pan.pan.setTargetAtTime(pan, ctx.currentTime, 0.1); }

  stop() {
    const t = ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.08);
    setTimeout(() => { try { this.srcOn.stop(); this.srcOff.stop(); this.intake.stop(); this.whistle?.stop(); this.bov?.stop(); this.out.disconnect(); } catch { /* ya detenido */ } }, 400);
  }
}

// ---------- Llantas, viento, lluvia ----------
export class TireAudio {
  constructor() {
    this.src = noiseSource();
    this.bp = ctx.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.frequency.value = 1000; this.bp.Q.value = 5;
    this.bp2 = ctx.createBiquadFilter(); this.bp2.type = 'bandpass'; this.bp2.frequency.value = 1900; this.bp2.Q.value = 7;
    this.g = ctx.createGain(); this.g.gain.value = 0;
    this.src.connect(this.bp); this.src.connect(this.bp2); this.bp.connect(this.g); this.bp2.connect(this.g);
    this.g.connect(buses.sfx);
    this.rumbleSrc = noiseSource();
    this.rumbleF = ctx.createBiquadFilter(); this.rumbleF.type = 'lowpass'; this.rumbleF.frequency.value = 220;
    this.rumbleG = ctx.createGain(); this.rumbleG.gain.value = 0;
    this.rumbleSrc.connect(this.rumbleF); this.rumbleF.connect(this.rumbleG); this.rumbleG.connect(buses.sfx);
    this.wind = noiseSource();
    this.windF = ctx.createBiquadFilter(); this.windF.type = 'lowpass'; this.windF.frequency.value = 600;
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    this.wind.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(buses.sfx);
    this.rain = noiseSource();
    this.rainF = ctx.createBiquadFilter(); this.rainF.type = 'highpass'; this.rainF.frequency.value = 2500;
    this.rainG = ctx.createGain(); this.rainG.gain.value = 0;
    this.rain.connect(this.rainF); this.rainF.connect(this.rainG); this.rainG.connect(buses.sfx);
    for (const s of [this.src, this.rumbleSrc, this.wind, this.rain]) s.start();
  }

  update(slip, speed, rumble, rain, wet) {
    const t = ctx.currentTime;
    const sq = Math.min(1, Math.max(0, (slip - 2.5) / 9));
    this.g.gain.setTargetAtTime(sq * (wet ? 0.12 : 0.42), t, 0.05);
    this.bp.frequency.setTargetAtTime(700 + Math.min(900, speed * 12) + sq * 300, t, 0.08);
    this.bp2.frequency.setTargetAtTime(1500 + Math.min(1100, speed * 16), t, 0.08);
    this.rumbleG.gain.setTargetAtTime(Math.min(0.5, rumble * speed * 0.02), t, 0.05);
    this.windG.gain.setTargetAtTime(Math.min(0.35, speed * speed * 0.00006), t, 0.1);
    this.windF.frequency.setTargetAtTime(300 + speed * 18, t, 0.1);
    this.rainG.gain.setTargetAtTime(rain ? 0.12 : 0, t, 0.3);
  }

  stop() {
    this.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    for (const g of [this.rumbleG, this.windG, this.rainG]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    setTimeout(() => { for (const s of [this.src, this.rumbleSrc, this.wind, this.rain]) try { s.stop(); } catch { /* */ } }, 300);
  }
}

// ---------- Efectos sueltos ----------
export function crash(strength) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const s = noiseSource();
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600 + strength * 2500;
  const g = ctx.createGain(); g.gain.setValueAtTime(Math.min(1, 0.2 + strength * 0.8), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + strength * 0.3);
  s.connect(f); f.connect(g); g.connect(buses.sfx); s.start(t); s.stop(t + 0.8);
  for (const fr of [310, 517, 893]) {
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = fr * (0.9 + Math.random() * 0.2);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.05 * strength, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(og); og.connect(buses.sfx); o.start(t); o.stop(t + 0.3);
  }
}

export function click(vol = 0.2, freq = 880) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.06);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  o.connect(g); g.connect(buses.sfx); o.start(t); o.stop(t + 0.1);
}

export function chime(kind = 'good') {
  if (!ctx) return;
  const t = ctx.currentTime;
  const notes = kind === 'good' ? [660, 880, 1320] : kind === 'coin' ? [1320, 1760] : kind === 'level' ? [523, 659, 784, 1046] : [330, 247];
  notes.forEach((f, i) => {
    const o = ctx.createOscillator(); o.type = kind === 'bad' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
    const g = ctx.createGain(); const s = t + i * 0.07;
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.18, s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.35);
    o.connect(g); g.connect(buses.sfx); o.start(s); o.stop(s + 0.4);
  });
}

export function countdownBeep(final) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = final ? 1046 : 523;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (final ? 0.6 : 0.25));
  o.connect(g); g.connect(buses.sfx); o.start(t); o.stop(t + 0.7);
}

// ---------- Música procedural (synthwave) ----------
const SONGS = {
  menu: { bpm: 92, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], bass: [45, 41, 36, 43], drums: 'soft', lead: false },
  race: { bpm: 118, chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]], bass: [38, 34, 36, 33], drums: 'full', lead: true },
  night: { bpm: 104, chords: [[52, 55, 59], [48, 52, 55], [50, 53, 57], [47, 50, 54]], bass: [40, 36, 38, 35], drums: 'full', lead: true },
};
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export class Music {
  constructor() { this.song = null; this.timer = null; this.step = 0; this.out = null; }
  play(name) {
    if (!ctx || this.name === name) return;
    this.stop();
    this.name = name;
    this.song = SONGS[name];
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(buses.music);
    this.out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 2400; this.filter.connect(this.out);
    this.delay = ctx.createDelay(); this.delay.delayTime.value = 60 / this.song.bpm * 0.75;
    this.fb = ctx.createGain(); this.fb.gain.value = 0.3;
    this.delay.connect(this.fb); this.fb.connect(this.delay); this.delay.connect(this.filter);
    this.next = ctx.currentTime + 0.1; this.step = 0;
    this.timer = setInterval(() => this.schedule(), 50);
  }
  schedule() {
    const s = this.song, spb = 60 / s.bpm / 4; // semicorcheas
    while (this.next < ctx.currentTime + 0.25) {
      const st = this.step, t = this.next;
      const bar = Math.floor(st / 16) % 4;
      const beat = st % 16;
      if (beat === 0) this.pad(s.chords[bar], t, spb * 16);
      if (beat % 2 === 0) this.bass(s.bass[bar] + (beat % 8 === 6 ? 12 : 0), t, spb * 1.6);
      if (s.drums === 'full') {
        if (beat % 4 === 0) this.kick(t);
        if (beat === 4 || beat === 12) this.snare(t);
        this.hat(t, beat % 2 ? 0.03 : 0.06);
      } else {
        if (beat === 0 || beat === 10) this.kick(t, 0.5);
        if (beat % 4 === 2) this.hat(t, 0.025);
      }
      if (s.lead && Math.floor(st / 64) % 2 === 1 && [0, 3, 6, 10, 12].includes(beat)) {
        const ch = s.chords[bar];
        this.lead(ch[(beat / 3 | 0) % 3] + 12, t, spb * 2);
      }
      this.next += spb; this.step++;
    }
  }
  voice(type, freq, t, dur, vol, dest, attack = 0.01) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  pad(notes, t, dur) { for (const n of notes) for (const det of [-7, 7]) { const o = this.voice('sawtooth', mtof(n), t, dur, 0.03, this.filter, 0.6); o.detune.value = det; } }
  bass(n, t, dur) { this.voice('sawtooth', mtof(n), t, dur, 0.09, this.filter); }
  lead(n, t, dur) { const o = this.voice('square', mtof(n), t, dur, 0.035, this.delay); o.connect; this.voice('square', mtof(n), t, dur, 0.03, this.filter); }
  kick(t, v = 1) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); const g = ctx.createGain(); g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.3); }
  snare(t) { const s = noiseSource(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + 0.2); }
  hat(t, v) { const s = noiseSource(); const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + 0.06); }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.out) { const o = this.out; o.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => o.disconnect(), 1500); }
    this.name = null;
  }
}
