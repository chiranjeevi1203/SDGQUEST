// All sound is synthesised with the Web Audio API: no audio files needed.
let ctx = null;
let master = null;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(ctx.destination);
  startAmbience();
  startMusic();
}

function tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

let noiseBuf = null;
function noise(dur, vol, freq = 1200, when = 0, q = 0.8) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + when;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(freq * 2.5, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur + 0.05);
}

let lastCoin = 0;
export const sfx = {
  coin() {
    if (!ctx || ctx.currentTime - lastCoin < 0.06) return;
    lastCoin = ctx.currentTime;
    tone(988, 0.07, 'square', 0.07);
    tone(1319, 0.22, 'square', 0.07, 0.06);
  },
  correct() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, i * 0.065)); },
  wrong() { tone(196, 0.4, 'sawtooth', 0.12, 0, 98); tone(185, 0.4, 'square', 0.05, 0.02, 92); },
  miss() { tone(392, 0.5, 'triangle', 0.14, 0, 130); },
  chime() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.9, 'sine', 0.1, i * 0.09)); },
  grab() { tone(520, 0.09, 'sine', 0.14, 0, 880); },
  whoosh() { noise(0.35, 0.18, 500); },
  tick() { tone(880, 0.08, 'square', 0.06); },
  go() { tone(1047, 0.35, 'square', 0.1); tone(1568, 0.35, 'triangle', 0.1, 0.05); },
  press() { tone(330, 0.08, 'square', 0.08); },
  teleport() { tone(300, 0.3, 'sine', 0.12, 0, 900); },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.9 : 0.18, 'triangle', 0.16, i * 0.12));
  },
  firework() { noise(0.6, 0.12, 300, 0, 0.5); },
  rustle() { noise(0.6, 0.16, 2400, 0, 0.6); noise(0.4, 0.1, 3200, 0.15, 0.6); },
  collect() { [659, 880, 1175].forEach((f, i) => tone(f, 0.16, 'triangle', 0.14, i * 0.05)); },
  grow() { tone(260, 1.2, 'sine', 0.14, 0, 780); [523, 659, 784].forEach((f, i) => tone(f, 0.5, 'triangle', 0.08, 0.6 + i * 0.12)); },
  splash() { noise(0.4, 0.2, 700, 0, 0.7); },
  portal() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.8, 'sine', 0.09, i * 0.08)); noise(1.2, 0.06, 900); },
  crackle() { for (let i = 0; i < 6; i++) noise(0.05, 0.12, 1500 + Math.random() * 1500, Math.random() * 0.5, 2); },
};

// Soft generative music: pentatonic plucks over slow pad chords.
let musicOn = false;
export function startMusic() {
  if (!ctx || musicOn) return;
  musicOn = true;
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const chords = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
  const base = 261.63;
  const f = (s) => base * Math.pow(2, s / 12);
  let step = 0;
  const tick = () => {
    if (ctx.state === 'running') {
      if (step % 16 === 0) {
        const ch = chords[(step / 16) % chords.length];
        ch.forEach((s) => tone(f(s - 12), 6.5, 'sine', 0.022, 0));
      }
      if (Math.random() < 0.42) tone(f(scale[Math.floor(Math.random() * scale.length)]), 1.4, 'triangle', 0.028, 0);
      step++;
    }
    setTimeout(tick, 420);
  };
  tick();
}

// Gentle wind + random bird chirps.
function startAmbience() {
  if (!ctx) return;
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 500;
  const g = ctx.createGain();
  g.gain.value = 0.25;
  const lfo = ctx.createOscillator();
  const lfoG = ctx.createGain();
  lfo.frequency.value = 0.08;
  lfoG.gain.value = 0.12;
  lfo.connect(lfoG).connect(g.gain);
  src.connect(lp).connect(g).connect(master);
  src.start();
  lfo.start();

  const chirp = () => {
    if (ctx.state === 'running') {
      const base = 2200 + Math.random() * 1800;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) tone(base, 0.09, 'sine', 0.025, i * 0.11, base * (1.2 + Math.random() * 0.4));
    }
    setTimeout(chirp, 1500 + Math.random() * 4500);
  };
  setTimeout(chirp, 1200);
}
