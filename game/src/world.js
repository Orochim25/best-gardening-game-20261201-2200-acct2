// world.js — every plot action: till, plant, water, harvest, brew, fertilize.
// Each function mutates state and returns a short message for the tooltip.
import { cropById, isInSeason } from './crops.js';
import { seasonOf, canCap, bedPrice } from './state.js';
import { BED_PRICES } from './config.js';

export function tillPlot(state, idx) {
  const p = state.plots[idx];
  if (!p || idx >= state.bedsOwned) return 'That bed is locked. Buy more beds in the Shop.';
  if (p.tilled) return 'Already tilled. Plant a seed here.';
  if (p.wilted) return 'Clear the wilted plant with shears first.';
  p.tilled = true;
  p.moisture = 0;
  return 'Soil tilled. Ready for seeds.';
}

export function plantSeed(state, idx) {
  const p = state.plots[idx];
  if (!p || idx >= state.bedsOwned) return 'That bed is locked.';
  if (!p.tilled) return 'Till the soil with the hoe first.';
  if (p.crop) return 'Something already grows here.';
  if (p.wilted) return 'Clear the wilted plant with shears first.';
  const id = state.selectedSeed;
  const crop = cropById(id);
  if (!crop) return 'Pick a seed from the inventory first.';
  if ((state.seeds[id] || 0) <= 0) return `No ${crop.name} seeds left. Buy more in the Shop.`;
  if (!isInSeason(crop, seasonOf(state.day))) {
    return `${crop.name} is out of season — it would wilt. Plant it in ${crop.seasons.map((s) => ['Spring', 'Summer', 'Autumn', 'Winter'][s]).join(' or ')}.`;
  }
  state.seeds[id] -= 1;
  p.crop = id;
  p.growth = 0;
  p.dryDays = 0;
  p.pop = 1;
  return `${crop.name} planted. Water it — it needs ${crop.water} moisture to grow.`;
}

export function waterPlot(state, idx) {
  const p = state.plots[idx];
  if (!p || idx >= state.bedsOwned) return 'That bed is locked.';
  if (!p.tilled) return 'Till the soil first.';
  if (!p.crop) return 'Nothing to water here.';
  if (p.wilted) return 'Wilted. Clear it with shears.';
  if (state.canWater <= 0) return 'The can is empty. Refill at the well (right of the beds).';
  const targets = [idx];
  if (state.upgrades.brassCan) {
    const col = idx % 5;
    if (col > 0) targets.push(idx - 1);
    if (col < 4) targets.push(idx + 1);
  }
  let watered = 0;
  for (const t of targets) {
    const q = state.plots[t];
    if (q && q.tilled && q.crop && !q.wilted && q.moisture < 3) {
      q.moisture += 1;
      watered += 1;
    }
  }
  if (watered === 0) return 'Already soaked. Come back tomorrow.';
  state.canWater -= 1;
  return watered > 1 ? `Watered ${watered} plots. The soil darkens, the plants sigh.` : 'Watered. Droplets sparkle on the leaves.';
}

export function harvestPlot(state, idx) {
  const p = state.plots[idx];
  if (!p || !p.crop) return 'Nothing to harvest here.';
  const crop = cropById(p.crop);
  if (p.growth < crop.days) return `${crop.name} is not ripe yet — ${crop.days - p.growth} more day(s) of growth.`;
  state.harvest[p.crop] = (state.harvest[p.crop] || 0) + 1;
  state.journal[p.crop] = true;
  const name = crop.name;
  const price = crop.price;
  p.crop = null;
  p.growth = 0;
  p.moisture = 1;
  p.dryDays = 0;
  return `${name} harvested! Sell it for ${price} or brew it into a potion.`;
}

export function sellHarvest(state, id, qty) {
  const crop = cropById(id);
  const have = state.harvest[id] || 0;
  const n = Math.min(qty, have);
  if (n <= 0) return `No ${crop.name} to sell.`;
  state.harvest[id] -= n;
  state.coins += crop.price * n;
  return `Sold ${n} ${crop.name} for ${crop.price * n} coins.`;
}

export function sellPotion(state, id, qty) {
  const crop = cropById(id);
  const have = state.potions[id] || 0;
  const n = Math.min(qty, have);
  if (n <= 0) return `No ${crop.name} potion to sell.`;
  state.potions[id] -= n;
  const gain = Math.round(crop.price * 1.5) * n;
  state.coins += gain;
  return `Sold ${n} ${crop.name} potion for ${gain} coins.`;
}

// Queue one harvested crop in the cauldron; it becomes a potion (1.5x) tomorrow.
export function brewHarvest(state, id) {
  const crop = cropById(id);
  if ((state.harvest[id] || 0) <= 0) return `No ${crop.name} to brew.`;
  state.harvest[id] -= 1;
  state.brew.push({ crop: id, days: 1 });
  return `${crop.name} bubbles in the cauldron. Potion ready tomorrow — worth ${Math.round(crop.price * 1.5)}.`;
}

export function applyFertilizer(state, idx) {
  const p = state.plots[idx];
  if (!p || !p.crop) return 'Fertilizer needs a growing plant.';
  if (p.wilted) return 'Wilted. Clear it with shears.';
  if (state.fertilizer <= 0) return 'No fertilizer left. Buy some in the Shop.';
  const crop = cropById(p.crop);
  if (p.growth >= crop.days) return 'Already ripe — harvest it instead.';
  state.fertilizer -= 1;
  p.growth += 1;
  p.pop = 1;
  return `Fertilizer feeds the ${crop.name}. It surges a stage.`;
}

export function clearPlot(state, idx) {
  const p = state.plots[idx];
  if (!p) return '';
  if (p.wilted) {
    p.wilted = false;
    p.crop = null;
    p.growth = 0;
    p.dryDays = 0;
    return 'Wilted plant cleared. The bed is ready again.';
  }
  if (p.crop) {
    const name = cropById(p.crop).name;
    p.crop = null;
    p.growth = 0;
    p.dryDays = 0;
    return `${name} uprooted. The bed is empty.`;
  }
  return 'Nothing to clear here.';
}

export function refillCan(state) {
  state.canWater = canCap(state);
  return 'Can refilled at the well. Cold, clear water.';
}

export function buySeed(state, id) {
  const crop = cropById(id);
  if (state.coins < crop.seedPrice) return `Not enough coins for ${crop.name} seeds (${crop.seedPrice}).`;
  state.coins -= crop.seedPrice;
  state.seeds[id] = (state.seeds[id] || 0) + 1;
  return `Bought 1 ${crop.name} seed.`;
}

export function buyUpgrade(state, id) {
  if (id === 'fertilizer') {
    if (state.coins < 15) return 'Not enough coins for fertilizer (15).';
    state.coins -= 15;
    state.fertilizer += 1;
    return 'Bought 1 fertilizer.';
  }
  if (id === 'brassCan') {
    if (state.upgrades.brassCan) return 'You already own the Brass Can.';
    if (state.coins < 150) return 'Not enough coins for the Brass Can (150).';
    state.coins -= 150;
    state.upgrades.brassCan = true;
    state.canWater = 20;
    return 'Brass Can! 20 water, and it pours 3 plots in a row.';
  }
  if (id === 'sprinkler') {
    if (state.upgrades.sprinkler) return 'The Silver Sprinkler is already installed.';
    if (state.coins < 250) return 'Not enough coins for the Silver Sprinkler (250).';
    state.coins -= 250;
    state.upgrades.sprinkler = true;
    return 'Silver Sprinkler installed. Every bed is watered each morning.';
  }
  if (id === 'heater') {
    if (state.upgrades.heater) return 'The Glass Heater is already installed.';
    if (state.coins < 180) return 'Not enough coins for the Glass Heater (180).';
    state.coins -= 180;
    state.upgrades.heater = true;
    return 'Glass Heater installed. Frost can no longer kill your crops.';
  }
  return '';
}

export function buyBed(state) {
  if (state.bedsOwned >= 15) return 'All beds are already unlocked.';
  const price = bedPrice(state);
  if (state.coins < price) return `Not enough coins for 3 more beds (${price}).`;
  state.coins -= price;
  state.bedsOwned += 3;
  return `Three new beds unlocked (${state.bedsOwned}/15).`;
}

export function deliverOrder(state, i) {
  const order = state.orders[i];
  if (!order || order.done) return 'Order already delivered.';
  const crop = cropById(order.crop);
  if ((state.harvest[order.crop] || 0) < order.qty) {
    return `You need ${order.qty} ${crop.name} in your harvest to fill this order.`;
  }
  state.harvest[order.crop] -= order.qty;
  state.coins += order.reward;
  order.done = true;
  return `Order delivered! Apothecary Maren pays ${order.reward} coins for ${order.qty} ${crop.name}.`;
}

export { BED_PRICES };
