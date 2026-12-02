// audio.js — every sound is synthesized with the Web Audio API.
// No audio files, no network. All calls are safe before any user gesture:
// the context is created lazily and every play is wrapped in try/catch.
let ctx = null;
let master = null;
let padNodes = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  startAmbientPad();
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type, vol, when, slideTo) {
  const c = ensureCtx();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + (when || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch { /* audio is best-effort */ }
}

function noiseBurst(dur, vol, filterFreq, when) {
  const c = ensureCtx();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const g = c.createGain();
    g.gain.value = vol || 0.15;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  } catch { /* audio is best-effort */ }
}

// Water pour: falling filtered noise, pitch dropping as the can empties.
export function playPour() {
  noiseBurst(0.45, 0.22, 900);
  noiseBurst(0.3, 0.12, 600, 0.1);
}

// Plant pat: a soft low thump.
export function playPlant() {
  tone(180, 0.12, 'sine', 0.3, 0, 90);
  noiseBurst(0.08, 0.08, 500);
}

// Harvest chime: a little pentatonic arpeggio.
export function playHarvestChime() {
  const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
  notes.forEach((f, i) => tone(f, 0.5, 'sine', 0.16, i * 0.07));
}

// Coin: two bright ticks.
export function playCoin() {
  tone(987.77, 0.09, 'triangle', 0.18);
  tone(1318.5, 0.18, 'triangle', 0.18, 0.08);
}

export function playClick() {
  tone(660, 0.05, 'square', 0.07);
}

export function playSleep() {
  tone(392, 0.4, 'sine', 0.14, 0, 523.25);
  tone(523.25, 0.6, 'sine', 0.12, 0.15);
}

// Gentle ambient pad: two detuned sines through a lowpass, very quiet.
export function startAmbientPad() {
  const c = ensureCtx();
  if (!c || !master || padNodes) return;
  try {
    const g = c.createGain();
    g.gain.value = 0.05;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const o1 = c.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 110;
    const o2 = c.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 164.81;
    const o3 = c.createOscillator();
    o3.type = 'triangle';
    o3.frequency.value = 220;
    const g3 = c.createGain();
    g3.gain.value = 0.3;
    o1.connect(filter);
    o2.connect(filter);
    o3.connect(g3);
    g3.connect(filter);
    filter.connect(g);
    g.connect(master);
    o1.start();
    o2.start();
    o3.start();
    padNodes = { o1, o2, o3, g };
  } catch { /* audio is best-effort */ }
}
