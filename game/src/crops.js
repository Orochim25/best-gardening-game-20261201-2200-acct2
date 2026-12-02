// crops.js — data-driven crop table for Moonpetal Conservatory.
// 8 original crops, 5 growth stages each: seed -> sprout -> bud -> bloom -> glowing ripe.
// seasons: 0 Spring, 1 Summer, 2 Autumn, 3 Winter. night: night-bloomer (2x on full moon).
export const CROPS = [
  { id: 'moonpetal', name: 'Moonpetal', days: 5, water: 2, seasons: [0, 1, 2, 3], price: 40, seedPrice: 12, glow: '#c9a6ff', petal: '#e8d9ff', shape: 'starflower', night: true, frostProof: false, desc: 'Signature night bloom. Glows violet-white.' },
  { id: 'dewmint', name: 'Dewmint', days: 2, water: 2, seasons: [0], price: 9, seedPrice: 3, glow: '#7be3a8', petal: '#a9f0c2', shape: 'sprig', night: false, frostProof: false, desc: 'Fast spring mint. Quick early coins.' },
  { id: 'emberfern', name: 'Ember Fern', days: 4, water: 1, seasons: [1], price: 22, seedPrice: 6, glow: '#ff9a4d', petal: '#ffb27a', shape: 'fern', night: false, frostProof: false, desc: 'Drought-hardy fern, ember orange.' },
  { id: 'starvine', name: 'Starvine', days: 9, water: 2, seasons: [0, 1], price: 70, seedPrice: 20, glow: '#ffe9a8', petal: '#fff3c4', shape: 'vine', night: true, frostProof: false, desc: 'Slow golden vine. The richest harvest.' },
  { id: 'lanterngourd', name: 'Lantern Gourd', days: 8, water: 2, seasons: [2], price: 48, seedPrice: 14, glow: '#ffc95e', petal: '#ffe1a1', shape: 'gourd', night: false, frostProof: false, desc: 'A gourd shaped like a lantern.' },
  { id: 'ashpoppy', name: 'Ashpoppy', days: 4, water: 1, seasons: [2], price: 26, seedPrice: 7, glow: '#ff8a9a', petal: '#ffb3bd', shape: 'poppy', night: false, frostProof: false, desc: 'Quick autumn poppy, rose and ash.' },
  { id: 'frostbell', name: 'Frostbell', days: 6, water: 1, seasons: [3], price: 30, seedPrice: 9, glow: '#9fd8ff', petal: '#cfeaff', shape: 'bell', night: false, frostProof: true, desc: 'Ice-blue bell. Laughs at frost.' },
  { id: 'glowcap', name: 'Glowcap', days: 3, water: 1, seasons: [0, 1, 2, 3], price: 18, seedPrice: 5, glow: '#5fe8d8', petal: '#9ff5ea', shape: 'mushroom', night: true, frostProof: false, desc: 'Glowing teal mushroom of the shady shelf.' },
];

export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}

// Growth stage 0-4 from growth points vs days to ripen.
export function stageOf(crop, growth) {
  if (growth <= 0) return 0;
  if (growth >= crop.days) return 4;
  return Math.min(4, 1 + Math.floor((growth / crop.days) * 3));
}

export function isInSeason(crop, seasonIdx) {
  return crop.seasons.includes(seasonIdx);
}

export function glowColorOf(crop) {
  return crop.glow;
}

export const STAGE_NAMES = ['Seed', 'Sprout', 'Bud', 'Bloom', 'Glowing Ripe'];
