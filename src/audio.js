// audio.js — every sound is made here in code (WebAudio). No samples.
let ctx = null, master = null, amb = null;
export function audioOn() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  ambience();
}
export function setMuted(m) { if (master) master.gain.value = m ? 0 : 0.8; }
function noiseBuf(sec = 2) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate); const d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } return b; }
function ambience() {
  // wind and water: brown noise through slow filters
  const src = ctx.createBufferSource(); src.buffer = noiseBuf(4); src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
  const g = ctx.createGain(); g.gain.value = 0.10; src.connect(f); f.connect(g); g.connect(master); src.start();
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf(3); src2.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.7;
  const g2 = ctx.createGain(); g2.gain.value = 0.035; src2.connect(bp); bp.connect(g2); g2.connect(master); src2.start();
  amb = { g, g2 };
}
// a bird call: a few chirps; 'kind' changes the pattern
export function birdCall(kind = 'chirp', pan = 0, vol = 0.08) {
  if (!ctx) return; const t0 = ctx.currentTime + 0.02;
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(master); }
  const out = p || master;
  const pat = { chirp: [[3200, 4200, 0.06], [3600, 4600, 0.05], [3000, 3900, 0.07]], kingfisher: [[5200, 6800, 0.05], [5600, 7000, 0.05], [5200, 6800, 0.05], [5600, 7000, 0.05]], lark: [[2800, 4200, 0.04], [3400, 2600, 0.04], [3000, 4600, 0.03], [3600, 3000, 0.04], [3200, 4400, 0.03], [3800, 2800, 0.04]], wren: [[4800, 5200, 0.03], [4400, 5000, 0.03], [5000, 5400, 0.03], [4600, 5000, 0.03], [5200, 6000, 0.08]], magpie: [[1400, 1300, 0.05], [1400, 1300, 0.05], [1400, 1300, 0.05]] }[kind] || [[3000, 4000, 0.06]];
  let t = t0;
  for (const [a, b, d] of pat) {
    const o = ctx.createOscillator(); o.type = kind === 'magpie' ? 'sawtooth' : 'sine'; const g = ctx.createGain();
    o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02); t += d + 0.035;
  }
}
// taking a letter: a paper pluck
export function pluck() {
  if (!ctx) return; const t = ctx.currentTime; const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.3);
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800; const g = ctx.createGain();
  g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 0.2);
  tone(880, 0.12, 0.05, 'triangle');
}
// a word dying: a low soft bell, falling
export function loss(n = 1) {
  if (!ctx) return; const base = 196;
  for (let i = 0; i < Math.min(n, 4); i++) setTimeout(() => { tone(base * (1 - i * 0.06), 2.2, 0.16, 'sine', 0.985); tone(base * 2.01 * (1 - i * 0.06), 1.4, 0.05, 'sine', 0.99); }, i * 260);
}
export function done() { if (!ctx) return; [523.25, 659.25, 783.99].forEach((f, i) => setTimeout(() => tone(f, 0.9, 0.08, 'triangle'), i * 110)); }
export function nope() { if (!ctx) return; tone(160, 0.15, 0.08, 'square'); }
function tone(freq, dur, vol, type = 'sine', glide = 1) {
  const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = type; const g = ctx.createGain();
  o.frequency.setValueAtTime(freq, t); if (glide !== 1) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
// the ending: a few slow notes
export function ending(kept) {
  if (!ctx) return; const notes = kept ? [392, 493.88, 587.33, 783.99] : [392, 349.23, 311.13, 261.63];
  notes.forEach((f, i) => setTimeout(() => tone(f, 2.6, 0.09, 'sine'), i * 700));
}

// ---- the valley's tune: every living word holds one note; when a word dies its note goes silent ----
let music = null;
const SCALE = [0, 2, 4, 7, 9]; // major pentatonic
function noteFreq(base, i) { const o = Math.floor(i / 5); return base * Math.pow(2, (SCALE[i % 5] + 12 * o) / 12); }
export function startMusic(words, isAlive) {
  if (!ctx || music) return;
  const bus = ctx.createGain(); bus.gain.value = 0.0; bus.connect(master); bus.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 4);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(bus);
  // a soft hall: a few short delays fed back
  const dl = ctx.createDelay(1.0); dl.delayTime.value = 0.37; const fb = ctx.createGain(); fb.gain.value = 0.32; const wet = ctx.createGain(); wet.gain.value = 0.35;
  lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(bus);
  // each word: a step in a 32-step loop and a pitch, spread so the tune sounds whole when everything lives
  const steps = 32; const order = words.map((w, i) => i);
  const plan = order.map((i, k) => ({ w: words[i], step: (k * 7) % steps, pitch: noteFreq(293.66, (k * 3) % 10) }));
  const pad = [[146.83, 220, 293.66], [130.81, 196, 261.63], [110, 164.81, 220], [123.47, 185, 246.94]];
  let step = 0, next = ctx.currentTime + 0.2; const spb = 60 / 76 / 2; // eighth notes at 76 bpm
  function pluckAt(t, f, v) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.001; const g = ctx.createGain(); const g2 = ctx.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7); }
  function padAt(t, chord, dur) { for (const f of chord) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022, t + dur * 0.4); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.05); } }
  function tick() {
    while (next < ctx.currentTime + 0.25) {
      if (step % 8 === 0) padAt(next, pad[(step / 8) % 4], spb * 8 + 0.4);
      for (const p of plan) if (p.step === step && isAlive(p.w)) pluckAt(next, p.pitch, 0.05);
      step = (step + 1) % steps; next += spb;
    }
  }
  const id = setInterval(tick, 60); music = { id, bus };
}
export function musicLevel(v, sec = 2) { if (music) music.bus.gain.linearRampToValueAtTime(v, ctx.currentTime + sec); }
