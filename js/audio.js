// All sound is synthesised: bansuri, plucked dotara, drone and dhol.
let ctx = null, master, musicBus, sfxBus, noiseBuf, timer = null;
let mood = null, step = 0, nextAt = 0;
const vol = { music: 0.6, sfx: 0.8, muted: false };

const SCALES = {
  menu:    { root: 293.7, notes: [0, 2, 4, 7, 9, 12, 14], beat: 0.34, drum: 0 },
  village: { root: 293.7, notes: [0, 2, 4, 7, 9, 12, 16], beat: 0.3, drum: 1 },
  forest:  { root: 261.6, notes: [0, 1, 3, 7, 8, 12, 13], beat: 0.42, drum: 0 },
  palace:  { root: 277.2, notes: [0, 2, 4, 6, 7, 11, 12], beat: 0.4, drum: 0 },
  lair:    { root: 220, notes: [0, 1, 4, 5, 7, 8, 12], beat: 0.34, drum: 1 },
  battle:  { root: 293.7, notes: [0, 3, 5, 7, 10, 12, 15], beat: 0.17, drum: 2 },
  boss:    { root: 220, notes: [0, 1, 4, 5, 7, 8, 11], beat: 0.15, drum: 2 },
};
const PHRASE = [0, 2, 3, -1, 4, 3, 2, -1, 3, 4, 5, 4, 3, -1, 2, 1, 0, -1, 2, 3, 1, -1, 0, -1, 4, 5, 6, -1, 5, 4, 3, -1];

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ctx = new C();
  master = ctx.createGain(); master.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  apply();
  nextAt = ctx.currentTime + 0.1;
  timer = setInterval(schedule, 90);
}
export const wake = unlock;
export function setVolumes(v) { Object.assign(vol, v); apply(); }
function apply() {
  if (!ctx) return;
  master.gain.value = vol.muted ? 0 : 1;
  musicBus.gain.value = vol.music * 0.5;
  sfxBus.gain.value = vol.sfx * 0.7;
}
export const muted = () => !!vol.muted;
// music drops while somebody is speaking
export function duck(on) { if (musicBus) musicBus.gain.setTargetAtTime(vol.music * (on ? 0.16 : 0.5), ctx.currentTime, 0.15); }
export function setMood(m) { mood = m; }
export function suspend(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }

function tone(bus, t, { f, to = f, dur, type = 'sine', gain = 0.3, attack = 0.005, vibrato = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  if (vibrato) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = 5.5; lg.gain.value = vibrato;
    l.connect(lg).connect(o.frequency);
    l.start(t); l.stop(t + dur + 0.1);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(bus, t, { dur, freq, to = freq, gain = 0.3, q = 1, type = 'bandpass' }) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  const s = SCALES[mood];
  if (!s) { nextAt = ctx.currentTime + 0.1; return; }
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.3) {
    const t = nextAt, i = step % PHRASE.length;
    const hz = (n, oct = 0) => s.root * Math.pow(2, n / 12 + oct);
    const n = PHRASE[i];
    if (n >= 0 && (s.drum < 2 || i % 2 === 0)) {
      const f = hz(s.notes[n]);
      tone(musicBus, t, { f: f * 0.995, to: f, dur: s.beat * 2.4, gain: 0.17, attack: 0.07, vibrato: 4 });          // বাঁশি
      noise(musicBus, t, { dur: s.beat, freq: f * 3, gain: 0.014, q: 8 });
    }
    if (i % 4 === 0) {                                                                                                // একতারার ড্রোন
      tone(musicBus, t, { f: hz(0, -1), dur: s.beat * 4.5, type: 'triangle', gain: 0.12, attack: 0.1 });
      tone(musicBus, t, { f: hz(7, -1), dur: s.beat * 4.5, type: 'sine', gain: 0.07, attack: 0.2 });
    }
    if (i % 2 === 1) tone(musicBus, t, { f: hz(s.notes[(i * 3) % s.notes.length]), dur: 0.22, type: 'sawtooth', gain: 0.025 });   // দোতারা
    if (s.drum) {
      const hits = s.drum === 2 ? [1, 0, 2, 1, 1, 2, 1, 2] : [1, 0, 0, 0, 2, 0, 0, 0];
      const h = hits[i % 8];
      if (h === 1) { tone(musicBus, t, { f: 120, to: 55, dur: 0.22, gain: 0.4 }); noise(musicBus, t, { dur: 0.04, freq: 900, gain: 0.08 }); }    // ধিন
      if (h === 2) noise(musicBus, t, { dur: 0.09, freq: 1800, gain: 0.14, q: 2 });                                    // তা
    }
    nextAt += s.beat;
    step++;
  }
}

const SFX = {
  swing: (t) => noise(sfxBus, t, { dur: 0.13, freq: 700, to: 3200, gain: 0.35, q: 2 }),
  heavy: (t) => { noise(sfxBus, t, { dur: 0.22, freq: 400, to: 2400, gain: 0.45 }); tone(sfxBus, t, { f: 210, to: 90, dur: 0.2, type: 'triangle', gain: 0.25 }); },
  hit: (t) => { noise(sfxBus, t, { dur: 0.09, freq: 1400, to: 300, gain: 0.6, type: 'lowpass' }); tone(sfxBus, t, { f: 180, to: 60, dur: 0.12, gain: 0.4 }); },
  hurt: (t) => tone(sfxBus, t, { f: 330, to: 110, dur: 0.28, type: 'sawtooth', gain: 0.22 }),
  roll: (t) => noise(sfxBus, t, { dur: 0.22, freq: 1200, to: 300, gain: 0.25 }),
  die: (t) => { tone(sfxBus, t, { f: 520, to: 70, dur: 0.5, type: 'square', gain: 0.12 }); noise(sfxBus, t, { dur: 0.4, freq: 2000, to: 200, gain: 0.2 }); },
  roar: (t) => { tone(sfxBus, t, { f: 130, to: 55, dur: 0.8, type: 'sawtooth', gain: 0.3, vibrato: 18 }); noise(sfxBus, t, { dur: 0.7, freq: 500, to: 120, gain: 0.4, type: 'lowpass' }); },
  slam: (t) => { tone(sfxBus, t, { f: 90, to: 30, dur: 0.6, gain: 0.7 }); noise(sfxBus, t, { dur: 0.5, freq: 700, to: 80, gain: 0.5, type: 'lowpass' }); },
  wisp: (t) => tone(sfxBus, t, { f: 620, to: 980, dur: 0.35, gain: 0.16, vibrato: 30 }),
  coin: (t) => { tone(sfxBus, t, { f: 988, dur: 0.1, gain: 0.2 }); tone(sfxBus, t + 0.07, { f: 1319, dur: 0.22, gain: 0.2 }); },
  heal: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(sfxBus, t + i * 0.07, { f, dur: 0.25, type: 'triangle', gain: 0.18 })),
  swap: (t) => tone(sfxBus, t, { f: 300, to: 900, dur: 0.18, type: 'triangle', gain: 0.25 }),
  blip: (t) => tone(sfxBus, t, { f: 520 + Math.random() * 80, dur: 0.045, gain: 0.07 }),
  select: (t) => tone(sfxBus, t, { f: 660, to: 880, dur: 0.1, type: 'triangle', gain: 0.16 }),
  win: (t) => [392, 494, 587, 784, 587, 784, 988].forEach((f, i) => tone(sfxBus, t + i * 0.13, { f, dur: 0.4, type: 'triangle', gain: 0.22 })),
  bolt: (t) => { noise(sfxBus, t, { dur: 0.28, freq: 5000, to: 500, gain: 0.55, q: 0.8 }); tone(sfxBus, t, { f: 1500, to: 120, dur: 0.22, type: 'sawtooth', gain: 0.18 }); },
  splash: (t) => noise(sfxBus, t, { dur: 0.6, freq: 1800, to: 250, gain: 0.45, type: 'lowpass' }),
  conch: (t) => { tone(sfxBus, t, { f: 220, to: 233, dur: 1.5, type: 'sawtooth', gain: 0.14, attack: 0.3, vibrato: 3 }); tone(sfxBus, t, { f: 440, to: 466, dur: 1.5, gain: 0.12, attack: 0.3 }); },   // শঙ্খ
};
export function play(name) { if (ctx && ctx.state === 'running') SFX[name]?.(ctx.currentTime); }
