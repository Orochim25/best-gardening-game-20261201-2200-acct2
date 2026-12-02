// config.js — tuning, palette and layout for Moonpetal Conservatory.
// One source of truth: render, input and ui all read the same rectangles.
export const W = 1280;
export const H = 720;

// Night-conservatory palette: deep indigo/teal night, warm amber lanterns.
export const PALETTE = {
  nightTop: '#10173a',
  nightMid: '#16224a',
  nightHorizon: '#2a3a6b',
  tealDeep: '#0f2e33',
  tealGlass: '#123a44',
  goldHour: '#f7c873',
  goldHourTop: '#e8a85c',
  amber: '#ffb45e',
  amberSoft: '#ffd9a0',
  moonlight: '#dfe8ff',
  moonCore: '#f4f7ff',
  soil: '#5a3a28',
  soilWet: '#33200f',
  soilDry: '#6b4a33',
  stone: '#8d8fa3',
  stoneDark: '#5d5f73',
  wood: '#7a5230',
  woodDark: '#54371f',
  leaf: '#3f7d4e',
  leafDark: '#2c5a37',
  panel: 'rgba(16, 22, 48, 0.96)',
  panelEdge: '#3d4a7d',
  text: '#f2ead8',
  textDim: '#b9c2d8',
  coin: '#ffd76a',
  danger: '#ff7a6b',
  good: '#8fe3a0',
};

export const SEASONS = [
  { name: 'Spring', short: 'SPR', sky: '#3d6b58', tint: 'rgba(120, 180, 140, 0.10)', leaf: '#4d9a5f' },
  { name: 'Summer', short: 'SUM', sky: '#8a6a3a', tint: 'rgba(247, 200, 115, 0.10)', leaf: '#3f7d4e' },
  { name: 'Autumn', short: 'AUT', sky: '#7a4a2e', tint: 'rgba(230, 140, 60, 0.12)', leaf: '#b0703a' },
  { name: 'Winter', short: 'WIN', sky: '#2c4a6b', tint: 'rgba(150, 190, 255, 0.12)', leaf: '#5a7a8a' },
];

export const WEATHERS = {
  clear: { label: 'Clear', icon: '☀' },
  rain: { label: 'Rainy', icon: '☂' },
  mist: { label: 'Misty', icon: '≋' },
  frost: { label: 'Frost', icon: '❄' },
};

// Moon phases over an 8-day cycle; index 4 is the full moon.
export const MOON_PHASES = [
  { name: 'New Moon', icon: '●', lit: 0.05 },
  { name: 'Crescent', icon: '☾', lit: 0.25 },
  { name: 'Quarter', icon: '◐', lit: 0.5 },
  { name: 'Gibbous', icon: '◑', lit: 0.75 },
  { name: 'Full Moon', icon: '○', lit: 1.0 },
  { name: 'Gibbous', icon: '◑', lit: 0.75 },
  { name: 'Quarter', icon: '◐', lit: 0.5 },
  { name: 'Crescent', icon: '☾', lit: 0.25 },
];

export const DAYS_PER_SEASON = 10;
export const YEAR_DAYS = 40;
export const CAN_CAP = 10;
export const CAN_CAP_BRASS = 20;
export const START_COINS = 40;
export const BED_PRICES = [120, 200, 320]; // cost to unlock plots 7-9, 10-12, 13-15

export const SHOP = {
  brassCan: { id: 'brassCan', name: 'Brass Can', price: 150, desc: '20 water, pours 3 plots in a row' },
  sprinkler: { id: 'sprinkler', name: 'Silver Sprinkler', price: 250, desc: 'Waters every bed each morning' },
  heater: { id: 'heater', name: 'Glass Heater', price: 180, desc: 'Protects all beds from frost' },
  fertilizer: { id: 'fertilizer', name: 'Fertilizer', price: 15, desc: '+1 growth on one planted plot' },
};

// Tools shown in the left toolbar.
export const TOOL_DEFS = [
  { id: 'hoe', name: 'Hoe', key: '1', glyph: '⛏' },
  { id: 'seeds', name: 'Seeds', key: '2', glyph: '✿' },
  { id: 'can', name: 'Can', key: '3', glyph: '🚿' },
  { id: 'shears', name: 'Shears', key: '4', glyph: '✂' },
  { id: 'fertilizer', name: 'Fertilizer', key: '5', glyph: '✦' },
];

// ---- Layout (logical 1280x720) ----
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 54 },
  calendar: { x: 12, y: 8, w: 520, h: 38 },
  coins: { x: 560, y: 8, w: 160, h: 38 },
  btnJournal: { x: 880, y: 8, w: 86, h: 38 },
  btnShop: { x: 974, y: 8, w: 86, h: 38 },
  btnSleep: { x: 1068, y: 8, w: 96, h: 38 },
  btnMute: { x: 1172, y: 8, w: 96, h: 38 },
  toolbar: { x: 12, y: 66, w: 62, h: 62, gap: 8 },
  orderBoard: { x: 12, y: 400, w: 206, h: 236 },
  cauldron: { x: 112, y: 648, r: 30 },
  well: { x: 962, y: 296, r: 26 },
  beds: { x: 250, y: 330, cols: 5, rows: 3, plotW: 132, plotH: 88, gapX: 12, gapY: 12 },
  inventory: { x: 1000, y: 66, w: 268, h: 500 },
  tooltip: { x: 250, y: 668, w: 708, h: 40 },
  gardener: { x: 620, y: 648 },
  shopModal: { x: 330, y: 96, w: 620, h: 528 },
  journalModal: { x: 360, y: 120, w: 560, h: 480 },
  endModal: { x: 340, y: 180, w: 600, h: 360 },
};

// Plot rectangle for column c (0-4) and row r (0-2).
export function plotRect(c, r) {
  const b = LAYOUT.beds;
  return {
    x: b.x + c * (b.plotW + b.gapX),
    y: b.y + r * (b.plotH + b.gapY),
    w: b.plotW,
    h: b.plotH,
  };
}

// Which plot (index 0-14) contains point x,y, or -1.
export function plotAt(x, y) {
  const b = LAYOUT.beds;
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      const p = plotRect(c, r);
      if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return r * b.cols + c;
    }
  }
  return -1;
}

// Toolbar button rectangle for tool index i.
export function toolRect(i) {
  const t = LAYOUT.toolbar;
  return { x: t.x, y: t.y + i * (t.h + t.gap), w: t.w, h: t.h };
}
