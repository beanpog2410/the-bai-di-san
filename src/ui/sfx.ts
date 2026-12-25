// Âm thanh mẫu tạo bằng Web Audio, không cần tệp âm thanh.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem('the-bai-di-san/mute') === '1';
let amb: { gain: GainNode; chirp: number | null; level: number } | null = null;

function ac(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null;
    ctx = new C() as AudioContext; master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
function noiseBuf(c: AudioContext, sec: number) {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b;
}
function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slide = 0, delay = 0) {
  const c = ac(); if (!c || !master) return; const t = c.currentTime + delay;
  const o = c.createOscillator(); const g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur: number, f: number, q = 1, vol = 0.3, type: BiquadFilterType = 'bandpass', sweep = 0, delay = 0) {
  const c = ac(); if (!c || !master) return; const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuf(c, dur + 0.05);
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f + sweep), t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}
export const sfx = {
  pick() { tone(660, 0.12, 'triangle', 0.18); tone(990, 0.16, 'triangle', 0.12, 0, 0.06); },
  flip() { noise(0.08, 2400, 0.8, 0.22, 'bandpass', -1200); },
  step() { noise(0.12, 300, 1, 0.2, 'lowpass'); },
  hit() { tone(140, 0.18, 'sine', 0.4, -80); noise(0.1, 900, 0.7, 0.2); },
  hurt() { tone(90, 0.3, 'sawtooth', 0.18, -40); noise(0.2, 400, 0.5, 0.2, 'lowpass'); },
  block() { tone(320, 0.12, 'square', 0.08); noise(0.08, 1800, 2, 0.15); },
  crack() { for (let i = 0; i < 5; i++) noise(0.04, 3000 + i * 700, 6, 0.25, 'bandpass', 0, i * 0.035); tone(1800, 0.25, 'sine', 0.06, -900, 0.05); },
  broken() { for (let i = 0; i < 8; i++) noise(0.05, 2000 + Math.random() * 3000, 5, 0.2, 'bandpass', 0, i * 0.04); },
  burn() { noise(0.7, 400, 0.6, 0.3, 'bandpass', 2600); tone(220, 0.6, 'sine', 0.08, 220); },
  seal() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, 0, i * 0.07)); },
  gate() { [196, 247, 294, 392].forEach((f, i) => tone(f, 1.6, 'sine', 0.1, 0, i * 0.12)); noise(1.4, 600, 0.5, 0.12, 'bandpass', 1800); },
  merge() { tone(440, 0.2, 'triangle', 0.14); tone(660, 0.3, 'triangle', 0.12, 0, 0.1); },
  danger() { tone(180, 0.4, 'triangle', 0.12); tone(170, 0.4, 'triangle', 0.12, 0, 0.25); },
  close() { tone(110, 1.2, 'sine', 0.15, -40); noise(1, 200, 0.5, 0.12, 'lowpass'); },
  /** Tiếng côn trùng và rễ cây lấn át dần khi thành phố khép lại (0..1). */
  ambient(level: number) {
    const c = ac(); if (!c || !master) return;
    if (!amb) {
      const s = c.createBufferSource(); s.buffer = noiseBuf(c, 2); s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = 8;
      const g = c.createGain(); g.gain.value = 0;
      const lfo = c.createOscillator(); lfo.frequency.value = 9; const lg = c.createGain(); lg.gain.value = 0.5;
      lfo.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(master); s.start(); lfo.start();
      amb = { gain: g, chirp: null, level: 0 };
    }
    amb.level = level;
    amb.gain.gain.setTargetAtTime(0.01 + level * 0.06, c.currentTime, 1.5);
    if (amb.chirp === null) amb.chirp = window.setInterval(() => { if (!amb || muted) return; if (Math.random() < amb.level) { tone(80 + Math.random() * 40, 0.5, 'sawtooth', 0.03 * amb.level, -20); } if (Math.random() < 0.3 + amb.level * 0.5) tone(3800 + Math.random() * 800, 0.05, 'sine', 0.02, 200); }, 900);
  },
  isMuted: () => muted,
  setMuted(m: boolean) { muted = m; localStorage.setItem('the-bai-di-san/mute', m ? '1' : '0'); if (m && ctx) void ctx.suspend(); if (!m && ctx) void ctx.resume(); },
};
