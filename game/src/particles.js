// particles.js — splash, sparkle, pollen, fireflies and floating coin text.
// Particles are visual only: they never change game state.
export function newParticleStore() {
  return { list: [], pollen: [], fireflies: [], floaters: [] };
}

// Water droplets arcing from the can to a plot.
export function spawnSplash(store, x, y, rng) {
  const rand = rng || Math.random;
  for (let i = 0; i < 14; i++) {
    store.list.push({
      kind: 'drop',
      x: x + (rand() - 0.5) * 10,
      y,
      vx: (rand() - 0.5) * 60,
      vy: 40 + rand() * 90,
      life: 0.5 + rand() * 0.3,
      max: 0.8,
      size: 2 + rand() * 2.5,
      color: '#9fd8ff',
    });
  }
}

// Golden sparkle burst on harvest / growth.
export function spawnSparkle(store, x, y, color, rng) {
  const rand = rng || Math.random;
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2;
    const sp = 20 + rand() * 50;
    store.list.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 20,
      life: 0.6 + rand() * 0.4,
      max: 1,
      size: 2 + rand() * 2,
      color: color || '#ffe9a8',
    });
  }
}

export function spawnFloater(store, x, y, text, color) {
  store.floaters.push({ x, y, text, color: color || '#ffd76a', life: 1.4, max: 1.4 });
}

// Ambient drifting pollen, kept topped up while the game runs.
export function spawnPollen(store, rng, w, h) {
  const rand = rng || Math.random;
  store.pollen.push({
    x: rand() * w,
    y: 120 + rand() * (h - 200),
    vx: 6 + rand() * 10,
    vy: -4 - rand() * 8,
    size: 1.5 + rand() * 2,
    tw: rand() * Math.PI * 2,
    color: rand() < 0.5 ? '#ffe9a8' : '#c9a6ff',
  });
}

export function spawnFireflies(store, rng, w, h) {
  const rand = rng || Math.random;
  store.fireflies.push({
    x: rand() * w,
    y: 200 + rand() * (h - 320),
    vx: 0, vy: 0,
    phase: rand() * Math.PI * 2,
    size: 2 + rand() * 1.5,
  });
}

export function updateParticles(store, dt, time, w, h, rng) {
  const rand = rng || Math.random;
  for (const p of store.list) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'drop') p.vy += 260 * dt;
    if (p.kind === 'spark') p.vy += 40 * dt;
  }
  store.list = store.list.filter((p) => p.life > 0);
  for (const f of store.floaters) {
    f.life -= dt;
    f.y -= 28 * dt;
  }
  store.floaters = store.floaters.filter((f) => f.life > 0);
  if (store.pollen.length < 60) spawnPollen(store, rand, w, h);
  for (const p of store.pollen) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.tw += dt * 2;
    if (p.x > w + 10) { p.x = -10; p.y = 120 + rand() * (h - 200); }
    if (p.y < 60) p.y = h - 120;
  }
  if (store.fireflies.length < 22) spawnFireflies(store, rand, w, h);
  for (const f of store.fireflies) {
    f.phase += dt * 1.5;
    f.x += Math.sin(f.phase * 0.7) * 12 * dt;
    f.y += Math.cos(f.phase * 0.9) * 8 * dt;
  }
}

export function drawParticles(ctx, store, time) {
  for (const p of store.list) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of store.pollen) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(p.tw);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of store.fireflies) {
    const glow = 0.4 + 0.6 * Math.max(0, Math.sin(f.phase));
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#d8ff9a';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = glow * 0.25;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of store.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
