// state.js — game state, day rollover, weather, moon, orders, save/load.
// State is plain JSON so it autosaves to localStorage (try/catch: the game
// must keep working when storage is unavailable, e.g. on the hosting CSP).
import { CROPS, isInSeason } from './crops.js';
import { DAYS_PER_SEASON, YEAR_DAYS, CAN_CAP, START_COINS, BED_PRICES } from './config.js';
import { mulberry32 } from './random.js';

const SAVE_KEY = 'moonpetal-conservatory-save-v1';

// A fresh plot: untilled stone slab.
export function emptyPlot() {
  return { tilled: false, crop: null, growth: 0, moisture: 0, dryDays: 0, wilted: false, pop: 0 };
}

export function newGame() {
  const plots = [];
  for (let i = 0; i < 15; i++) plots.push(emptyPlot());
  return {
    coins: START_COINS,
    day: 1,
    weather: 'clear',
    clock: 0.15, // 0 morning -> 1 deep night; advances slowly, Sleep resets it
    plots,
    bedsOwned: 6,
    seeds: { dewmint: 3, moonpetal: 1, glowcap: 2 },
    harvest: {},
    potions: {},
    brew: [], // {crop, days} — ready tomorrow
    orders: [],
    canWater: CAN_CAP,
    upgrades: { brassCan: false, sprinkler: false, heater: false },
    fertilizer: 0,
    journal: {}, // cropId -> true once harvested
    selectedTool: 'can',
    selectedSeed: 'moonpetal',
    shopOpen: false,
    journalOpen: false,
    ended: false,
    endReason: '',
    muted: false,
    time: 0, // animation clock (seconds)
    message: 'Welcome to the Moonpetal Conservatory. Till a bed, plant, water, then Sleep.',
    floaters: [], // {x, y, text, color, life} — rebuilt by render, not saved
  };
}

export function seasonOf(day) {
  return Math.min(3, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

// Moon phase index 0-7 over an 8-day cycle; 4 is the full moon.
export function moonPhaseOf(day) {
  return (day - 1) % 8;
}

export function isFullMoon(day) {
  return moonPhaseOf(day) === 4;
}

// Weighted weather roll with a seeded rng (Math.random in live play).
export function rollWeather(rng, seasonIdx) {
  const r = rng();
  if (seasonIdx === 3) {
    // Winter: frost is common.
    if (r < 0.3) return 'frost';
    if (r < 0.55) return 'clear';
    if (r < 0.8) return 'mist';
    return 'rain';
  }
  if (r < 0.45) return 'clear';
  if (r < 0.7) return 'rain';
  if (r < 0.88) return 'mist';
  return seasonIdx === 1 ? 'clear' : 'frost';
}

// Three fresh apothecary orders each morning; pay 1.5-2x the sell price.
export function genOrders(rng, day) {
  const pool = CROPS.filter((c) => c.price >= 9);
  const orders = [];
  const used = new Set();
  for (let i = 0; i < 3; i++) {
    let crop = pool[Math.floor(rng() * pool.length)];
    let guard = 0;
    while (used.has(crop.id) && guard++ < 20) crop = pool[Math.floor(rng() * pool.length)];
    used.add(crop.id);
    const qty = 1 + Math.floor(rng() * 2);
    const mult = 1.5 + rng() * 0.5;
    orders.push({ crop: crop.id, qty, reward: Math.round(crop.price * qty * mult), done: false });
  }
  return orders;
}

export function canCap(state) {
  return state.upgrades.brassCan ? 20 : CAN_CAP;
}

// One full day passes: watering, growth, wilt, frost, brew, weather, orders.
export function rolloverDay(state, rng) {
  const rngFn = rng || Math.random;
  const seasonIdx = seasonOf(state.day);
  const fullMoon = isFullMoon(state.day);

  // Sprinkler waters every tilled bed before growth is checked.
  if (state.upgrades.sprinkler) {
    for (const p of state.plots) if (p.tilled && !p.wilted) p.moisture = 3;
  }
  if (state.weather === 'rain') {
    for (const p of state.plots) if (p.tilled && !p.wilted) p.moisture = 3;
  }

  for (const p of state.plots) {
    if (!p.tilled || !p.crop || p.wilted) continue;
    const crop = CROPS.find((c) => c.id === p.crop);
    if (!crop) continue;
    // Out of season: the plant wilts at the next rollover.
    if (!isInSeason(crop, seasonIdx)) {
      p.wilted = true;
      p.crop = null;
      continue;
    }
    // Frost kills unprotected crops (Frostbell and a heated conservatory survive).
    if (state.weather === 'frost' && !crop.frostProof && !state.upgrades.heater) {
      p.wilted = true;
      p.crop = null;
      continue;
    }
    if (p.moisture >= crop.water) {
      p.growth += 1;
      if (crop.night && fullMoon) p.growth += 1; // night-bloomers surge on the full moon
      p.dryDays = 0;
      p.pop = 1; // growth pop animation
    } else {
      p.dryDays += 1;
      if (p.dryDays >= 3) {
        p.wilted = true;
        p.crop = null;
      }
    }
    // Moisture falls each day (rain already refilled; mist holds it).
    if (state.weather === 'clear' || state.weather === 'frost') p.moisture = Math.max(0, p.moisture - 1);
  }

  // Brew finishes overnight: harvested crop becomes a potion worth 1.5x.
  const ready = [];
  for (const b of state.brew) {
    b.days -= 1;
    if (b.days <= 0) ready.push(b.crop);
  }
  state.brew = state.brew.filter((b) => b.days > 0);
  for (const id of ready) state.potions[id] = (state.potions[id] || 0) + 1;

  state.day += 1;
  state.clock = 0.12;
  state.canWater = canCap(state);
  state.weather = rollWeather(rngFn, seasonOf(state.day));
  state.orders = genOrders(rngFn, state.day);

  if (state.day > YEAR_DAYS) {
    state.ended = true;
    state.endReason = 'year';
  }
  const journalCount = Object.keys(state.journal).length;
  if (journalCount >= CROPS.length) {
    state.ended = true;
    state.endReason = 'journal';
  }
  return state;
}

export function bedPrice(state) {
  const tier = Math.floor((state.bedsOwned - 6) / 3);
  return BED_PRICES[tier];
}

export function saveGame(state) {
  try {
    const copy = { ...state, floaters: undefined, message: state.message };
    delete copy.floaters;
    delete copy.gardenerPos; // showcase-only override, never persisted
    localStorage.setItem(SAVE_KEY, JSON.stringify(copy));
  } catch {
    // Storage unavailable (hosting CSP, private mode): the game keeps running.
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.day !== 'number' || !Array.isArray(data.plots)) return null;
    const fresh = newGame();
    return { ...fresh, ...data, floaters: [], message: 'Welcome back, Keeper.' };
  } catch {
    return null;
  }
}

// Deterministic rng helper for showcase scenes.
export function seededRng(seed) {
  return mulberry32(seed);
}
