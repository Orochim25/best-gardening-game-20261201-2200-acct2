// shots.js — four deterministic showcase scenes for screenshots.
// Each scene builds a full game state (via newGame + overrides) so the
// screenshots show the game at its best: all growth stages, a watering can
// mid-pour, the inventory, and the season calendar with moon phase.
// Called from main.js when the URL has ?shot=<scene>&seed=7.
import { newGame, genOrders, moonPhaseOf } from './state.js';
import { cropById } from './crops.js';
import { seededRng } from './state.js';
import { plotRect } from './config.js';

function baseState(seed) {
  const rng = seededRng(seed || 7);
  const s = newGame();
  s.orders = genOrders(rng, s.day);
  return { state: s, rng };
}

function plantAllStages(s, rng) {
  // Beds 0-14: a spread of all five stages across the 8 crops.
  // All beds owned in showcase scenes so no lock icons cover the plants.
  s.bedsOwned = 15;
  const plan = [
    ['moonpetal', 0], ['dewmint', 2], ['emberfern', 1], ['glowcap', 0], ['moonpetal', 3],
    ['starvine', 2], ['lanterngourd', 4], ['ashpoppy', 2], ['frostbell', 3], ['moonpetal', 5],
    ['dewmint', 2], ['glowcap', 3], ['emberfern', 4], ['starvine', 3], ['moonpetal', 2],
  ];
  for (let i = 0; i < 15; i++) {
    const p = s.plots[i];
    p.tilled = true;
    p.moisture = 2 + (i % 2);
    const [id, growth] = plan[i];
    const crop = cropById(id);
    p.crop = id;
    p.growth = Math.min(growth, crop.days);
  }
}

// The gardener pours over plot 7 (bottom-middle bed, right in front of
// him) with droplets in the air.
function setPouring(s) {
  const p = plotRect(2, 2);
  s.pouring = { x: p.x + p.w / 2, y: p.y + p.h / 2 };
  s.selectedTool = 'can';
  s.canWater = 8;
}

export function sceneDusk(seed) {
  const { state: s } = baseState(seed);
  s.day = 13; // Summer, Day 3/10 — full moon (moon cycle is 8 days)
  s.weather = 'clear';
  s.clock = 0.86; // dusk, deep indigo
  s.coins = 186;
  s.seeds = { moonpetal: 3, dewmint: 2, emberfern: 1, starvine: 1, lanterngourd: 0, ashpoppy: 2, frostbell: 0, glowcap: 4 };
  s.harvest = { moonpetal: 2, dewmint: 3, glowcap: 1 };
  s.journal = { moonpetal: true, dewmint: true, glowcap: true };
  plantAllStages(s);
  setPouring(s);
  s.message = 'Dusk in the conservatory. The Moonpetals are glowing — water them before bed.';
  return s;
}

export function sceneInventory(seed) {
  const { state: s } = baseState(seed);
  s.day = 4; // Spring, Day 4/10
  s.weather = 'clear';
  s.clock = 0.3;
  s.coins = 243;
  s.seeds = { moonpetal: 2, dewmint: 4, emberfern: 2, starvine: 0, lanterngourd: 0, ashpoppy: 1, frostbell: 0, glowcap: 3 };
  s.harvest = { dewmint: 4, glowcap: 2, moonpetal: 1 };
  s.potions = { dewmint: 1 };
  s.journal = { dewmint: true, glowcap: true };
  // A few young beds behind the shop panel.
  const plan = [['dewmint', 2], ['moonpetal', 1], ['glowcap', 2], ['emberfern', 0], ['moonpetal', 4], ['dewmint', 2]];
  for (let i = 0; i < 6; i++) {
    const p = s.plots[i];
    p.tilled = true;
    p.moisture = 2;
    const [id, growth] = plan[i];
    p.crop = id;
    p.growth = Math.min(growth, cropById(id).days);
  }
  s.shopOpen = true;
  s.gardenerPos = { x: 170, y: 610 }; // gardener in the open left area, beside the shop panel
  s.message = 'The shop is open. Rare seeds, brass cans, sprinklers — spend wisely, Keeper.';
  return s;
}

export function sceneMoon(seed) {
  const { state: s } = baseState(seed);
  s.day = 37; // Winter, Day 7/10 — full moon (moon cycle is 8 days)
  s.weather = 'frost';
  s.clock = 0.95; // deep night, full moon
  s.coins = 312;
  s.bedsOwned = 15;
  s.upgrades.heater = true;
  s.seeds = { frostbell: 3, moonpetal: 1, glowcap: 2 };
  s.harvest = { frostbell: 2, moonpetal: 1 };
  s.journal = { frostbell: true, moonpetal: true, dewmint: true };
  const plan = [
    ['frostbell', 6], ['frostbell', 3], ['moonpetal', 5], ['glowcap', 3], ['frostbell', 3],
    ['moonpetal', 3], ['frostbell', 6], ['glowcap', 2], ['moonpetal', 4], ['frostbell', 2],
    ['frostbell', 4], ['moonpetal', 3], ['glowcap', 2], ['frostbell', 3], ['moonpetal', 2],
  ];
  for (let i = 0; i < 15; i++) {
    const p = s.plots[i];
    p.tilled = true;
    p.moisture = 1 + (i % 2);
    const [id, growth] = plan[i];
    const crop = cropById(id);
    p.crop = id;
    p.growth = Math.min(growth, crop.days);
  }
  setPouring(s);
  s.message = 'Frost night, full moon. The heater hums — the Frostbells glow ice-blue.';
  return s;
}

export function sceneHarvest(seed) {
  const { state: s } = baseState(seed);
  s.day = 19; // Summer, Day 9/10
  s.weather = 'clear';
  s.clock = 0.72; // golden dusk
  s.coins = 148;
  s.bedsOwned = 15;
  s.seeds = { moonpetal: 1, starvine: 1, emberfern: 2, glowcap: 2 };
  s.harvest = { moonpetal: 6, emberfern: 2, glowcap: 3 };
  s.potions = { moonpetal: 1 };
  s.journal = { moonpetal: true, dewmint: true, emberfern: true, glowcap: true };
  s.orders = [
    { crop: 'moonpetal', qty: 2, reward: 120, done: true },
    { crop: 'emberfern', qty: 2, reward: 66, done: false },
    { crop: 'glowcap', qty: 3, reward: 81, done: false },
  ];
  const plan = [
    ['moonpetal', 5], ['moonpetal', 5], ['starvine', 7], ['emberfern', 4], ['glowcap', 3],
    ['moonpetal', 2], ['emberfern', 4], ['glowcap', 3], ['moonpetal', 5], ['dewmint', 2],
    ['moonpetal', 5], ['glowcap', 3], ['emberfern', 4], ['moonpetal', 3], ['dewmint', 2],
  ];
  for (let i = 0; i < 15; i++) {
    const p = s.plots[i];
    p.tilled = true;
    p.moisture = 2;
    const [id, growth] = plan[i];
    const crop = cropById(id);
    p.crop = id;
    p.growth = Math.min(growth, crop.days);
  }
  s.harvestFlash = { x: 380, y: 380, text: '+40', color: '#ffd76a' };
  s.message = 'Harvest dusk! The Moonpetals are ripe and the apothecary is waiting.';
  return s;
}

export const SCENES = { dusk: sceneDusk, inventory: sceneInventory, moon: sceneMoon, harvest: sceneHarvest };
export { moonPhaseOf };
