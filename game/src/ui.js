// ui.js — click classification and tooltip text. Shared geometry lives in
// config.js so render, input and ui can never disagree about a rectangle.
import { LAYOUT, TOOL_DEFS, toolRect, plotAt } from './config.js';
import { CROPS, cropById, stageOf, STAGE_NAMES } from './crops.js';
import { seasonOf, dayInSeason, moonPhaseOf } from './state.js';
import { MOON_PHASES } from './config.js';

// Inventory row rectangles: seeds list then harvest list then potions.
// These MUST match render.js drawInventoryPanel exactly (same start y, step).
export function seedRows(state) {
  const inv = LAYOUT.inventory;
  const rows = [];
  let y = inv.y + 58;
  for (const crop of CROPS) {
    rows.push({ crop: crop.id, x: inv.x + 10, y, w: inv.w - 20, h: 22 });
    y += 24;
  }
  return rows;
}

export function harvestRows(state) {
  const inv = LAYOUT.inventory;
  const rows = [];
  // Seeds end at inv.y+58 + 8*24; then +8 gap, +18 to the first harvest row.
  let y = inv.y + 58 + CROPS.length * 24 + 8 + 18;
  const items = Object.keys(state.harvest).filter((id) => (state.harvest[id] || 0) > 0);
  for (const id of items) {
    rows.push({ crop: id, kind: 'harvest', x: inv.x + 10, y, w: inv.w - 20, h: 22 });
    y += 24;
  }
  const potions = Object.keys(state.potions).filter((id) => (state.potions[id] || 0) > 0);
  if (potions.length > 0) {
    y += 22; // POTIONS label gap, as in render.js
    for (const id of potions) {
      rows.push({ crop: id, kind: 'potion', x: inv.x + 10, y, w: inv.w - 20, h: 22 });
      y += 24;
    }
  }
  return rows;
}

// Shop modal row rectangles (seeds, then upgrades, then beds).
// These MUST match render.js drawShopModal exactly.
export function shopRows() {
  const m = LAYOUT.shopModal;
  const rows = [];
  let y = m.y + 78;
  for (const crop of CROPS) {
    rows.push({ kind: 'seed', id: crop.id, x: m.x + 16, y, w: m.w - 32, h: 26 });
    y += 28;
  }
  y += 32; // gap + UPGRADES label
  for (const id of ['brassCan', 'sprinkler', 'heater', 'fertilizer']) {
    rows.push({ kind: 'upgrade', id, x: m.x + 16, y, w: m.w - 32, h: 26 });
    y += 28;
  }
  y += 4;
  rows.push({ kind: 'bed', id: 'bed', x: m.x + 16, y, w: m.w - 32, h: 26 });
  return rows;
}

// Journal modal close button.
export function journalCloseRect() {
  const m = LAYOUT.journalModal;
  return { x: m.x + m.w - 46, y: m.y + 10, w: 34, h: 30 };
}

export function shopCloseRect() {
  const m = LAYOUT.shopModal;
  return { x: m.x + m.w - 46, y: m.y + 10, w: 34, h: 30 };
}

function inside(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

// Classify a click in logical coordinates. Returns {kind, ...data}.
export function classifyClick(x, y, state) {
  if (state.shopOpen) {
    if (inside(x, y, shopCloseRect())) return { kind: 'close-shop' };
    for (const row of shopRows()) {
      if (inside(x, y, row)) return { kind: 'shop', rowKind: row.kind, id: row.id };
    }
    return { kind: 'modal' };
  }
  if (state.journalOpen) {
    if (inside(x, y, journalCloseRect())) return { kind: 'close-journal' };
    return { kind: 'modal' };
  }
  if (state.ended) {
    const m = LAYOUT.endModal;
    if (x >= m.x + m.w / 2 - 90 && x < m.x + m.w / 2 + 90 && y >= m.y + m.h - 70 && y < m.y + m.h - 32) {
      return { kind: 'keep-playing' };
    }
    return { kind: 'modal' };
  }
  // Top bar buttons.
  if (inside(x, y, LAYOUT.btnJournal)) return { kind: 'journal' };
  if (inside(x, y, LAYOUT.btnShop)) return { kind: 'shop-open' };
  if (inside(x, y, LAYOUT.btnSleep)) return { kind: 'sleep' };
  if (inside(x, y, LAYOUT.btnMute)) return { kind: 'mute' };
  // Toolbar tools (fertilizer only shows when owned).
  const tools = TOOL_DEFS.filter((t) => t.id !== 'fertilizer' || state.fertilizer > 0);
  for (let i = 0; i < tools.length; i++) {
    if (inside(x, y, toolRect(i))) return { kind: 'tool', id: tools[i].id };
  }
  // Well refills the can.
  const w = LAYOUT.well;
  if (Math.hypot(x - w.x, y - w.y) < w.r + 8) return { kind: 'well' };
  // Order board: click an order to deliver it.
  const ob = LAYOUT.orderBoard;
  if (inside(x, y, ob)) {
    for (let i = 0; i < state.orders.length; i++) {
      const row = { x: ob.x + 8, y: ob.y + 52 + i * 56, w: ob.w - 16, h: 50 };
      if (inside(x, y, row)) return { kind: 'order', index: i };
    }
    return { kind: 'board' };
  }
  // Inventory rows: seeds select, harvest sells, potion sells; shift-click brews.
  for (const row of seedRows(state)) {
    if (inside(x, y, row)) return { kind: 'seed-select', id: row.crop };
  }
  for (const row of harvestRows(state)) {
    if (inside(x, y, row)) {
      const sellBtn = { x: row.x + row.w - 92, y: row.y + 1, w: 42, h: 20 };
      const brewBtn = { x: row.x + row.w - 46, y: row.y + 1, w: 42, h: 20 };
      if (row.kind === 'harvest' && inside(x, y, brewBtn)) return { kind: 'brew', id: row.crop };
      if (inside(x, y, sellBtn)) return { kind: 'sell', id: row.crop, potion: row.kind === 'potion' };
      return { kind: 'seed-select', id: row.crop };
    }
  }
  // Plots.
  const idx = plotAt(x, y);
  if (idx >= 0) return { kind: 'plot', index: idx };
  return { kind: 'none' };
}

// Tooltip line for a plot under the cursor.
export function plotTooltip(state, idx) {
  const p = state.plots[idx];
  if (!p) return '';
  if (idx >= state.bedsOwned) return 'Locked bed — buy more beds in the Shop.';
  if (p.wilted) return 'Wilted plant. Clear it with shears (4).';
  if (!p.tilled) return 'Untilled soil. Use the hoe (1) to till it.';
  if (!p.crop) return 'Tilled bed. Pick a seed (2) and plant it.';
  const crop = cropById(p.crop);
  const stage = stageOf(crop, p.growth);
  const ripe = p.growth >= crop.days;
  const water = p.moisture >= crop.water ? 'watered ✓' : `thirsty — needs ${crop.water} moisture`;
  return `${crop.name} · ${STAGE_NAMES[stage]}${ripe ? ' — RIPE, harvest it!' : ` (${p.growth}/${crop.days} days)`} · ${water} · sells ${crop.price}`;
}

export function calendarText(state) {
  const season = seasonOf(state.day);
  const moon = MOON_PHASES[moonPhaseOf(state.day)];
  return `Day ${dayInSeason(state.day)}/10 · ${['Spring', 'Summer', 'Autumn', 'Winter'][season]} · ${moon.name}`;
}
