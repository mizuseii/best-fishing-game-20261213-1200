// audio-synth.js — every sound is synthesised with WebAudio at play
// time: no audio files, no network. Cast whoosh, bobber plop, nibble
// ticks, the bite splash, reel clicks whose rate follows tension, a
// catch jingle pitched by rarity, and a quiet water/bird/cricket
// ambience that follows the daypart.
//
// The context is created lazily on the first user gesture (browser
// autoplay rules) and every entry point is safe to call before that:
// sounds simply do not play until audio is awake.

import { state, currentDaypart } from './state-day.js';

let ctx = null;
let master = null;
let ambienceNodes = null;
let lastReelClick = 0;

export function wakeAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = state.muted ? 0 : 0.9;
    master.connect(ctx.destination);
    startAmbience();
  } catch {
    ctx = null; // no audio device: the game plays silently
  }
}

export function setMuted(muted) {
  state.muted = muted;
  if (master && ctx) {
    master.gain.linearRampToValueAtTime(muted ? 0 : 0.9, ctx.currentTime + 0.15);
  }
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.2, gain = 0.15, delay = 0 }) {
  if (!ctx || state.muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.25, gain = 0.12, from = 1200, to = 300, delay = 0, q = 0.8 }) {
  if (!ctx || state.muted) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  source.connect(filter).connect(env).connect(master);
  source.start(t0);
}

// ------------------------------------------------------------- one-shots
export function soundCast() {
  noiseBurst({ dur: 0.45, gain: 0.10, from: 500, to: 2400, q: 2.2 });
}

export function soundPlop(big = false) {
  tone({ freq: big ? 320 : 460, end: 90, type: 'sine', dur: 0.22, gain: big ? 0.22 : 0.13 });
  noiseBurst({ dur: 0.16, gain: big ? 0.12 : 0.06, from: 900, to: 250 });
}

export function soundNibble() {
  tone({ freq: 880, end: 660, type: 'triangle', dur: 0.07, gain: 0.05 });
}

export function soundBite() {
  // The unmistakable one: splash down, then two bright pings.
  soundPlop(true);
  tone({ freq: 1175, type: 'triangle', dur: 0.12, gain: 0.14, delay: 0.03 });
  tone({ freq: 1568, type: 'triangle', dur: 0.16, gain: 0.14, delay: 0.13 });
}

export function soundHookSet() {
  noiseBurst({ dur: 0.18, gain: 0.14, from: 1800, to: 500, q: 1.4 });
  tone({ freq: 220, end: 440, type: 'triangle', dur: 0.14, gain: 0.10 });
}

export function soundScare() {
  noiseBurst({ dur: 0.3, gain: 0.10, from: 1400, to: 300 });
  tone({ freq: 520, end: 180, type: 'sine', dur: 0.3, gain: 0.08 });
}

// Reel clicks: called every frame while reeling; rate and pitch climb
// with tension so you can hear the red zone coming.
export function soundReelClick(tension01, nowSec) {
  const interval = 0.16 - tension01 * 0.10;
  if (nowSec - lastReelClick < interval) return;
  lastReelClick = nowSec;
  tone({
    freq: 1500 + tension01 * 1400, type: 'square',
    dur: 0.025, gain: 0.028 + tension01 * 0.03,
  });
}

export function soundLineStrain(tension01) {
  if (tension01 < 0.82) return;
  tone({ freq: 90 + tension01 * 60, type: 'sawtooth', dur: 0.09, gain: 0.035 });
}

export function soundSnap() {
  noiseBurst({ dur: 0.12, gain: 0.22, from: 3200, to: 400, q: 3 });
  tone({ freq: 1400, end: 200, type: 'triangle', dur: 0.35, gain: 0.12, delay: 0.02 });
}

export function soundSplashJump() {
  noiseBurst({ dur: 0.35, gain: 0.13, from: 700, to: 1800, q: 0.7 });
  soundPlop(true);
}

const RARITY_NOTES = {
  common: [523, 659],
  uncommon: [523, 659, 784],
  rare: [587, 740, 880, 1175],
  epic: [659, 831, 988, 1319, 1568],
  legendary: [523, 659, 784, 1047, 1319, 1568, 2093],
};

export function soundCatch(rarity) {
  const notes = RARITY_NOTES[rarity] || RARITY_NOTES.common;
  notes.forEach((freq, i) => {
    tone({ freq, type: 'triangle', dur: 0.34, gain: 0.14, delay: i * 0.11 });
    tone({ freq: freq * 2, type: 'sine', dur: 0.2, gain: 0.04, delay: i * 0.11 });
  });
  noiseBurst({ dur: 0.5, gain: 0.07, from: 600, to: 1600, delay: 0.05 });
}

export function soundCoins() {
  [988, 1319, 1568].forEach((freq, i) =>
    tone({ freq, type: 'square', dur: 0.09, gain: 0.045, delay: i * 0.06 }));
}

export function soundUiClick() {
  tone({ freq: 740, type: 'triangle', dur: 0.05, gain: 0.05 });
}

export function soundOrderDone() {
  [784, 988, 1175, 1568].forEach((freq, i) =>
    tone({ freq, type: 'triangle', dur: 0.22, gain: 0.11, delay: i * 0.09 }));
}

// -------------------------------------------------------------- ambience
// A looped, heavily filtered noise bed for water, plus scheduled
// chirps: birds at dawn/day, crickets at dusk/night. Kept very quiet;
// it is there to make the stillness between bites feel alive.
function startAmbience() {
  if (!ctx || ambienceNodes) return;
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04; // brown-ish, soft
    data[i] = last * 3.2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.018;
  lfo.connect(lfoGain).connect(gain.gain);
  source.connect(filter).connect(gain).connect(master);
  source.start();
  lfo.start();
  ambienceNodes = { source, gain };
  scheduleChirp();
}

function scheduleChirp() {
  if (!ctx) return;
  const part = currentDaypart().id;
  const waitMs = 2600 + Math.random() * 5200;
  setTimeout(() => {
    if (!state.muted && ctx && ctx.state === 'running') {
      if (part === 'dawn' || part === 'day') {
        const base = 2200 + Math.random() * 900;
        tone({ freq: base, end: base * 1.35, type: 'sine', dur: 0.11, gain: 0.028 });
        tone({ freq: base * 1.12, end: base * 0.9, type: 'sine', dur: 0.09, gain: 0.022, delay: 0.16 });
      } else {
        for (let i = 0; i < 3; i++) {
          tone({ freq: 4200, type: 'sine', dur: 0.045, gain: 0.016, delay: i * 0.09 });
        }
      }
    }
    scheduleChirp();
  }, waitMs);
}
