// input.js — pointer and keyboard input, converted to logical canvas
// coordinates (the canvas is scaled by devicePixelRatio).
import { W, H } from './config.js';

export function bindPointer(canvas, onClick, onMove) {
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    onClick(x, y, e);
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    onMove(x, y);
  });
}

export function bindKeys(onKey) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    onKey(e.key.toLowerCase());
  });
}

// Key shortcuts: 1-5 tools, space sleep, m mute, s shop, j journal, esc close.
export function keyAction(key) {
  const tools = { 1: 'hoe', 2: 'seeds', 3: 'can', 4: 'shears', 5: 'fertilizer' };
  if (tools[key]) return { kind: 'tool', id: tools[key] };
  if (key === ' ' || key === 'spacebar') return { kind: 'sleep' };
  if (key === 'm') return { kind: 'mute' };
  if (key === 's') return { kind: 'shop-open' };
  if (key === 'j') return { kind: 'journal' };
  if (key === 'escape') return { kind: 'escape' };
  return null;
}
