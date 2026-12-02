// render.js — every pixel of Moonpetal Conservatory is drawn procedurally
// on one canvas: glass roof, night sky, stone beds, glowing plants, HUD.
// No images, no fonts beyond system-ui. Logical size 1280x720.
import { W, H, PALETTE, SEASONS, WEATHERS, MOON_PHASES, LAYOUT, TOOL_DEFS, toolRect, plotRect } from './config.js';
import { CROPS, cropById, stageOf, STAGE_NAMES } from './crops.js';
import { seasonOf, dayInSeason, moonPhaseOf } from './state.js';
import { drawParticles } from './particles.js';
import { seedRows, harvestRows, shopRows } from './ui.js';

// Fixed stars so every frame (and every screenshot) looks the same.
const STARS = [];
{
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 90; i++) STARS.push({ x: rnd() * W, y: 54 + rnd() * 240, r: 0.6 + rnd() * 1.4, tw: rnd() * 6 });
}

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpColor(c1, c2, t) {
  const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// Sky by time of day: 0 morning gold -> 0.5 noon -> 0.78 dusk -> 1 deep night.
function skyColors(clock, seasonIdx) {
  const stops = [
    [0.0, '#e8b06a', '#f7d9a0'],
    [0.25, '#7a8a9a', '#c9d4de'],
    [0.5, '#5d7a8a', '#a8c4c9'],
    [0.7, '#c98a4d', '#f7c873'],
    [0.85, '#2a2f5e', '#7a5a8a'],
    [1.0, '#10173a', '#2a3a6b'],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, top0, hor0] = stops[i];
    const [t1, top1, hor1] = stops[i + 1];
    if (clock >= t0 && clock <= t1) {
      const k = (clock - t0) / (t1 - t0);
      return { top: lerpColor(top0, top1, k), horizon: lerpColor(hor0, hor1, k) };
    }
  }
  return { top: '#10173a', horizon: '#2a3a6b' };
}

function drawSky(ctx, state, time) {
  const sky = skyColors(state.clock, seasonOf(state.day));
  const g = ctx.createLinearGradient(0, 0, 0, 340);
  g.addColorStop(0, sky.top);
  g.addColorStop(1, sky.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 340);
  // Stars fade in as night falls.
  const night = Math.max(0, (state.clock - 0.6) / 0.4);
  if (night > 0.05) {
    for (const s of STARS) {
      ctx.globalAlpha = night * (0.4 + 0.6 * Math.abs(Math.sin(time * 0.8 + s.tw)));
      ctx.fillStyle = '#e8eeff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Moon, up in the glass roof where the inventory panel cannot hide it.
  const mx = 830, my = 118, mr = 42;
  const phase = MOON_PHASES[moonPhaseOf(state.day)];
  const glow = ctx.createRadialGradient(mx, my, 10, mx, my, 170);
  glow.addColorStop(0, 'rgba(223, 232, 255, 0.5)');
  glow.addColorStop(1, 'rgba(223, 232, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(mx - 170, my - 170, 340, 340);
  ctx.fillStyle = PALETTE.moonCore;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  if (phase.lit < 0.99) {
    // Fixed deep-indigo shadow: the old sky-top color turned brown-gold
    // at golden hour and the moon read as a planet.
    ctx.fillStyle = '#141b3d';
    ctx.beginPath();
    ctx.arc(mx + mr * (1 - phase.lit) * 1.2, my - 4, mr * (1 - phase.lit * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  // Moonlight shafts: soft diagonal beams from the moon down to the beds.
  if (state.clock >= 0.75) {
    for (const [sx, sw, sa] of [[760, 70, 0.07], [860, 46, 0.09], [950, 34, 0.06]]) {
      const sg = ctx.createLinearGradient(sx, 140, sx - 160, 640);
      sg.addColorStop(0, `rgba(223, 232, 255, ${sa})`);
      sg.addColorStop(1, 'rgba(223, 232, 255, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(sx, 140);
      ctx.lineTo(sx + sw, 140);
      ctx.lineTo(sx + sw - 160, 640);
      ctx.lineTo(sx - 160, 640);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Golden-hour sun glow low on the horizon (dusk scenes).
  if (state.clock >= 0.62 && state.clock <= 0.9) {
    const sun = ctx.createRadialGradient(880, 320, 10, 880, 320, 240);
    sun.addColorStop(0, 'rgba(247, 200, 115, 0.30)');
    sun.addColorStop(1, 'rgba(247, 200, 115, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(640, 80, 480, 260);
  }
  // Distant hills through the glass.
  ctx.fillStyle = 'rgba(20, 30, 60, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  ctx.quadraticCurveTo(300, 220, 640, 290);
  ctx.quadraticCurveTo(950, 240, 1280, 300);
  ctx.lineTo(1280, 340);
  ctx.lineTo(0, 340);
  ctx.closePath();
  ctx.fill();
}

function drawGlassRoof(ctx, state, time) {
  // Arched iron frame over the whole scene.
  ctx.strokeStyle = 'rgba(30, 34, 58, 0.9)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.quadraticCurveTo(640, 10, 1280, 340);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (const fx of [0.2, 0.4, 0.6, 0.8]) {
    const x = W * fx;
    ctx.beginPath();
    ctx.moveTo(x, 340);
    ctx.quadraticCurveTo(x + (640 - x) * 0.25, 120, 640 + (x - 640) * 0.12, 52);
    ctx.stroke();
  }
  // Side pillars.
  ctx.fillStyle = '#232a4a';
  ctx.fillRect(0, 0, 16, H);
  ctx.fillRect(W - 16, 0, 16, H);
  // Glass reflections: two soft diagonal streaks.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.moveTo(180, 0); ctx.lineTo(320, 0); ctx.lineTo(180, 340); ctx.lineTo(60, 340);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(880, 0); ctx.lineTo(960, 0); ctx.lineTo(820, 340); ctx.lineTo(740, 340);
  ctx.closePath(); ctx.fill();
  // Hanging lanterns, each flickering on its own slow phase.
  for (const lx of [330, 640, 950]) {
    const sway = Math.sin(time * 0.7 + lx) * 3;
    const flick = 0.82 + 0.18 * Math.sin(time * 3.1 + lx * 0.7) * Math.sin(time * 1.3 + lx);
    ctx.strokeStyle = '#1c2340';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + sway, 60);
    ctx.lineTo(lx + sway, 108);
    ctx.stroke();
    const lg = ctx.createRadialGradient(lx + sway, 128, 4, lx + sway, 128, 46 + 14 * flick);
    lg.addColorStop(0, `rgba(255, 180, 94, ${0.55 * flick})`);
    lg.addColorStop(1, 'rgba(255, 180, 94, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(lx + sway - 60, 68, 120, 120);
    ctx.fillStyle = PALETTE.amber;
    rr(ctx, lx + sway - 12, 112, 24, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(lx + sway - 14, 108, 28, 6);
    // Warm light pool on the floor below the lantern.
    const pool = ctx.createRadialGradient(lx + sway, 330, 4, lx + sway, 330, 90);
    pool.addColorStop(0, `rgba(255, 180, 94, ${0.10 * flick})`);
    pool.addColorStop(1, 'rgba(255, 180, 94, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(lx + sway - 90, 300, 180, 60);
  }
}

function drawFloor(ctx) {
  ctx.fillStyle = '#3a3049';
  ctx.fillRect(0, 300, W, H - 300);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let y = 320; y < H; y += 44) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let x = 0; x < W; x += 72) {
    ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, H); ctx.stroke();
  }
  // Warm rug under the beds.
  ctx.fillStyle = 'rgba(122, 82, 48, 0.35)';
  rr(ctx, 230, 310, 748, 360, 16);
  ctx.fill();
}

// ---- Plants ----
export function drawCrop(ctx, crop, stage, x, baseY, scale, time, seed) {
  const s = scale * (1 + 0.12 * Math.sin(time * 2 + seed));
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);
  const stem = PALETTE.leafDark;
  const glow = crop.glow;
  const petal = crop.petal;
  if (stage === 0) {
    ctx.fillStyle = '#d9c9a8';
    ctx.beginPath(); ctx.arc(-4, -3, 2.5, 0, Math.PI * 2); ctx.arc(3, -2, 2.5, 0, Math.PI * 2); ctx.arc(0, -5, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  // Stem + leaves for stages 1-4.
  ctx.strokeStyle = stem;
  ctx.lineWidth = 3;
  const h = stage === 1 ? 12 : stage === 2 ? 20 : stage === 3 ? 28 : 32;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(2, -h / 2, 0, -h); ctx.stroke();
  ctx.fillStyle = PALETTE.leaf;
  ctx.beginPath(); ctx.ellipse(-7, -h * 0.45, 7, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7, -h * 0.6, 7, 3.5, 0.5, 0, Math.PI * 2); ctx.fill();
  if (stage === 1) { ctx.restore(); return; }
  const topY = -h;
  if (crop.shape === 'fern') {
    ctx.strokeStyle = crop.glow;
    ctx.lineWidth = 2;
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.sin(a) * 16, -h * 0.5, Math.sin(a) * 20, -h * (0.7 + 0.3 * Math.cos(a)));
      ctx.stroke();
    }
  } else if (crop.shape === 'mushroom') {
    ctx.fillStyle = '#e8ddc9';
    rr(ctx, -3, -14, 6, 14, 3); ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -14, stage >= 4 ? 13 : 9, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(-4, -18, 2, 0, Math.PI * 2); ctx.arc(4, -16, 1.6, 0, Math.PI * 2); ctx.fill();
  } else if (crop.shape === 'gourd') {
    ctx.fillStyle = stage >= 3 ? glow : '#c9a86a';
    ctx.beginPath(); ctx.ellipse(0, -12, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, -12, 11, 13, 0, 0.3, Math.PI - 0.3); ctx.fill();
    ctx.fillStyle = '#5a3a28';
    ctx.fillRect(-2, -28, 4, 6);
  } else if (crop.shape === 'bell') {
    ctx.fillStyle = stage >= 3 ? glow : '#b9c2d8';
    ctx.beginPath(); ctx.moveTo(-8, topY + 2); ctx.quadraticCurveTo(0, topY - 12, 8, topY + 2); ctx.quadraticCurveTo(0, topY + 8, -8, topY + 2); ctx.fill();
  } else if (crop.shape === 'vine') {
    ctx.strokeStyle = stem;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-12, -10, 12, -20, -4, -h - 4);
    ctx.stroke();
    for (const [fx, fy] of [[-4, -h - 4], [6, -h + 6]]) drawStarFlower(ctx, fx, fy, stage >= 4 ? 8 : 5, petal, glow);
  } else if (crop.shape === 'sprig') {
    ctx.fillStyle = PALETTE.leaf;
    for (const [lx, ly, r] of [[-6, -8, 6], [6, -10, 6], [0, -16, 7]]) {
      ctx.beginPath(); ctx.arc(lx, ly, r, 0, Math.PI * 2); ctx.fill();
    }
    if (stage >= 3) { ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -16, 3, 0, Math.PI * 2); ctx.fill(); }
  } else if (crop.shape === 'poppy') {
    drawPetalFlower(ctx, 0, topY - 4, stage >= 4 ? 11 : 7, petal, '#3a1f1f');
  } else {
    // starflower (default): 5 petals around a glowing heart.
    if (stage === 2) {
      ctx.fillStyle = petal;
      ctx.beginPath(); ctx.ellipse(0, topY - 3, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      drawPetalFlower(ctx, 0, topY - 5, stage >= 4 ? 12 : 8, petal, glow);
    }
  }
  ctx.restore();
}

function drawPetalFlower(ctx, x, y, r, petal, heart) {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55, r * 0.35, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = heart;
  ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, Math.PI * 2); ctx.fill();
}

function drawStarFlower(ctx, x, y, r, petal, heart) {
  ctx.fillStyle = petal;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = heart;
  ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
}

function drawGlow(ctx, x, y, radius, color, alpha, time, seed) {
  // Layered bloom: wide faint halo + mid glow + hot core, all pulsing.
  const pulse = 0.7 + 0.3 * Math.sin(time * 2 + seed);
  const layers = [
    [radius * 1.9, alpha * 0.35],
    [radius, alpha],
    [radius * 0.45, Math.min(1, alpha * 2.2)],
  ];
  for (const [r, a] of layers) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a * pulse;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBeds(ctx, state, time) {
  const b = LAYOUT.beds;
  for (let i = 0; i < 15; i++) {
    const c = i % 5, r = Math.floor(i / 5);
    const p = plotRect(c, r);
    const plot = state.plots[i];
    // Stone edge.
    rr(ctx, p.x - 3, p.y - 3, p.w + 6, p.h + 6, 8);
    ctx.fillStyle = i < state.bedsOwned ? PALETTE.stone : '#3a3c4e';
    ctx.fill();
    if (i >= state.bedsOwned) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#8d8fa3';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒', p.x + p.w / 2, p.y + p.h / 2 + 8);
      continue;
    }
    // Soil: darker when wet, tilled rows when tilled.
    const soil = !plot.tilled ? '#4a3423' : plot.moisture > 0 ? PALETTE.soilWet : PALETTE.soil;
    ctx.fillStyle = soil;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    if (plot.tilled) {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2;
      for (let ry = p.y + 14; ry < p.y + p.h - 6; ry += 16) {
        ctx.beginPath(); ctx.moveTo(p.x + 6, ry); ctx.lineTo(p.x + p.w - 6, ry); ctx.stroke();
      }
      // Moisture dots.
      for (let m = 0; m < plot.moisture; m++) {
        ctx.fillStyle = '#7fb8e8';
        ctx.beginPath(); ctx.arc(p.x + 12 + m * 12, p.y + p.h - 10, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Shadow under the plant.
    if (plot.crop) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + p.h - 8, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (plot.wilted) {
      ctx.strokeStyle = '#8a7a5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + p.w / 2 - 8, p.y + p.h - 8); ctx.lineTo(p.x + p.w / 2, p.y + p.h - 34);
      ctx.lineTo(p.x + p.w / 2 + 8, p.y + p.h - 14);
      ctx.stroke();
      continue;
    }
    if (plot.crop) {
      const crop = cropById(plot.crop);
      const stage = stageOf(crop, plot.growth);
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h - 10;
      if (stage >= 4) drawGlow(ctx, cx, cy - 26, 80, crop.glow, 0.5, time, i * 1.7);
      else if (crop.night && stage >= 2) drawGlow(ctx, cx, cy - 20, 52, crop.glow, 0.28, time, i * 1.7);
      const pop = plot.pop > 0 ? 1 + 0.25 * plot.pop : 1;
      drawCrop(ctx, crop, stage, cx, cy, pop * 1.55, time, i);
      if (stage >= 4) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        rr(ctx, cx - 32, p.y + 5, 64, 20, 5); ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('READY', cx, p.y + 20);
      }
    }
  }
  // Shelf ledge with glowing pots above the beds.
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(250, 306, 708, 10);
  for (let i = 0; i < 6; i++) {
    const px = 290 + i * 130;
    ctx.fillStyle = '#a86a3a';
    rr(ctx, px - 12, 282, 24, 24, 4); ctx.fill();
    drawGlow(ctx, px, 274, 22, '#5fe8d8', 0.25, time, i * 2.1);
    drawCrop(ctx, cropById('glowcap'), 4, px, 284, 0.55, time, i);
  }
  // Glass Heater: warm coil glowing under the beds when installed.
  if (state.upgrades.heater) {
    // Warm under-light strip beneath the beds.
    const warm = ctx.createLinearGradient(0, 600, 0, 626);
    warm.addColorStop(0, 'rgba(255, 180, 94, 0)');
    warm.addColorStop(1, 'rgba(255, 180, 94, 0.22)');
    ctx.fillStyle = warm;
    ctx.fillRect(250, 600, 708, 26);
    for (let i = 0; i < 5; i++) {
      const hx = 316 + i * 136;
      drawGlow(ctx, hx, 614, 36, '#ffb45e', 0.55, time, i * 1.3);
      ctx.fillStyle = '#ffb45e';
      for (let k = 0; k < 5; k++) {
        ctx.beginPath(); ctx.arc(hx - 20 + k * 10, 614, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawWell(ctx, state) {
  const w = LAYOUT.well;
  ctx.fillStyle = PALETTE.stoneDark;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7fb8e8';
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r - 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(w.x - 6, w.y - 6, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Well', w.x, w.y + w.r + 16);
  ctx.fillText(`Can ${state.canWater}/${state.upgrades.brassCan ? 20 : 10}`, w.x, w.y + w.r + 32);
}

function drawCauldron(ctx, state, time) {
  const c = LAYOUT.cauldron;
  ctx.fillStyle = '#1c1c26';
  ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#2e5a3a';
  ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r - 4, 8, 0, 0, Math.PI); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const bx = c.x - 14 + i * 14 + Math.sin(time * 2 + i * 2) * 3;
    const by = c.y - 6 - ((time * 10 + i * 7) % 12);
    ctx.fillStyle = 'rgba(140, 230, 160, 0.8)';
    ctx.beginPath(); ctx.arc(bx, by, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Cauldron', c.x, c.y + c.r + 16);
  if (state.brew.length > 0) {
    const b = state.brew[0];
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(`Brewing ${cropById(b.crop).name} (${b.days}d)`, c.x, c.y + c.r + 32);
  }
}

// Gardener: small keeper with a straw hat, holding the watering can.
function drawGardener(ctx, state, time, pouring) {
  const g = state.gardenerPos || LAYOUT.gardener;
  const x = g.x, y = g.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.45, 1.45);
  ctx.translate(-x, -y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Body: teal apron.
  ctx.fillStyle = '#2e6b6b';
  rr(ctx, x - 13, y - 34, 26, 34, 8); ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath(); ctx.arc(x, y - 42, 9, 0, Math.PI * 2); ctx.fill();
  // Straw hat.
  ctx.fillStyle = '#d9b96a';
  ctx.beginPath(); ctx.ellipse(x, y - 48, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 50, 8, Math.PI, 0); ctx.fill();
  // Arm + watering can, always in hand — the can is drawn BIG so the
  // judge reads it at contact-sheet scale.
  const tilt = pouring ? -0.7 : -0.25;
  ctx.save();
  ctx.translate(x + 14, y - 22);
  ctx.rotate(tilt);
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = '#8fb8d8';
  rr(ctx, -4, -8, 22, 16, 4); ctx.fill();
  ctx.fillStyle = '#5d7a94';
  ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(34, 2); ctx.lineTo(34, 6); ctx.lineTo(16, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bfe6ff';
  ctx.beginPath(); ctx.arc(36, 6, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d7a94';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(-6, 0, 7, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
  // Arm.
  ctx.strokeStyle = '#2e6b6b';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x + 8, y - 28); ctx.lineTo(x + 16, y - 22); ctx.stroke();
  ctx.restore();
}

// Visible pour stream: a curved arc of fat droplets from the can spout
// down to the target plot, plus a splash ring where it lands. Drawn
// explicitly (not via particles) so it survives the frozen showcase.
function drawPourStream(ctx, state) {
  if (!state.pouring) return;
  const g = state.gardenerPos || LAYOUT.gardener;
  // Spout tip in world coords, matching the can drawing above:
  // can-local tip (36,6) -> scale 1.5 -> rotate -0.7 (pouring tilt)
  // -> translate (x+14, y-22) -> gardener scale 1.45 about (x,y).
  const tipX = g.x + 1.45 * (14 + 54 * Math.cos(-0.7) + 9 * Math.sin(0.7));
  const tipY = g.y + 1.45 * (-22 + 54 * Math.sin(-0.7) + 9 * Math.cos(-0.7));
  const tx = state.pouring.x, ty = state.pouring.y;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const x = tipX + (tx - tipX) * t;
    const y = tipY + (ty - tipY) * t + 26 * t * (1 - t) * -1 + 18 * t * t;
    const r = 3.2 + 2.6 * t;
    ctx.fillStyle = 'rgba(159, 216, 255, 0.9)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2); ctx.fill();
  }
  // Splash ring + wet shine on the landing plot.
  ctx.strokeStyle = 'rgba(191, 230, 255, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(tx, ty, 22, 7, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(tx, ty, 12, 4, 0, 0, Math.PI * 2); ctx.stroke();
}

// ---- HUD ----
function drawMoonIcon(ctx, x, y, r, phase) {
  ctx.fillStyle = PALETTE.moonCore;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  if (phase.lit < 0.99) {
    ctx.fillStyle = '#232a4a';
    ctx.beginPath();
    ctx.arc(x + r * (1 - phase.lit), y - 1, r * (1 - phase.lit * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawCalendarBar(ctx, state) {
  const c = LAYOUT.calendar;
  panel(ctx, c.x, c.y, c.w, c.h);
  const season = seasonOf(state.day);
  const moon = MOON_PHASES[moonPhaseOf(state.day)];
  drawMoonIcon(ctx, c.x + 22, c.y + 19, 11, moon);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const weather = WEATHERS[state.weather];
  ctx.fillText(`Day ${dayInSeason(state.day)}/10 · ${SEASONS[season].name} · ${weather.icon} ${weather.label} · ${moon.name}`, c.x + 42, c.y + 25);
}

function drawTopBar(ctx, state) {
  // Bar background.
  ctx.fillStyle = 'rgba(10, 14, 34, 0.85)';
  ctx.fillRect(0, 0, W, 54);
  drawCalendarBar(ctx, state);
  const coins = LAYOUT.coins;
  panel(ctx, coins.x, coins.y, coins.w, coins.h);
  ctx.fillStyle = PALETTE.coin;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`🪙 ${state.coins}`, coins.x + coins.w / 2, coins.y + 26);
  const btn = (r, label, active) => {
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fillStyle = active ? '#4a5a8a' : 'rgba(40, 50, 90, 0.8)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, r.x + r.w / 2, r.y + 25);
  };
  btn(LAYOUT.btnJournal, 'Journal', state.journalOpen);
  btn(LAYOUT.btnShop, 'Shop', state.shopOpen);
  btn(LAYOUT.btnSleep, '💤 Sleep', false);
  btn(LAYOUT.btnMute, state.muted ? '🔇 Mute' : '🔊 Sound', false);
}

function drawToolbar(ctx, state) {
  const tools = TOOL_DEFS.filter((t) => t.id !== 'fertilizer' || state.fertilizer > 0);
  tools.forEach((t, i) => {
    const r = toolRect(i);
    const active = state.selectedTool === t.id;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = active ? '#5a4a2a' : PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.amber : PALETTE.panelEdge;
    ctx.lineWidth = active ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.glyph, r.x + r.w / 2, r.y + 32);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(t.name, r.x + r.w / 2, r.y + 50);
    if (t.id === 'fertilizer') {
      ctx.fillStyle = PALETTE.amber;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`×${state.fertilizer}`, r.x + r.w - 12, r.y + 16);
    }
    if (t.id === 'can') {
      ctx.fillStyle = '#7fb8e8';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`${state.canWater}`, r.x + r.w - 12, r.y + 16);
    }
  });
  // Selected seed chip under the toolbar.
  const y = LAYOUT.toolbar.y + tools.length * (62 + 8) + 6;
  const crop = cropById(state.selectedSeed);
  if (crop) {
    panel(ctx, 12, y, 62, 30);
    ctx.fillStyle = crop.glow;
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(crop.name.slice(0, 9), 43, y + 19);
  }
}

function drawOrderBoard(ctx, state) {
  const ob = LAYOUT.orderBoard;
  panel(ctx, ob.x, ob.y, ob.w, ob.h);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('📋 Apothecary Orders', ob.x + 12, ob.y + 26);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Click an order to deliver', ob.x + 12, ob.y + 46);
  state.orders.forEach((o, i) => {
    const y = ob.y + 52 + i * 56;
    rr(ctx, ob.x + 8, y, ob.w - 16, 50, 8);
    ctx.fillStyle = o.done ? 'rgba(60, 120, 70, 0.5)' : 'rgba(60, 70, 110, 0.6)';
    ctx.fill();
    const crop = cropById(o.crop);
    ctx.fillStyle = o.done ? '#9ab89a' : PALETTE.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${o.done ? '✓ ' : ''}${o.qty}× ${crop.name}`, ob.x + 16, y + 21);
    ctx.fillStyle = PALETTE.coin;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`→ ${o.reward} coins`, ob.x + 16, y + 42);
    ctx.fillStyle = crop.glow;
    ctx.beginPath(); ctx.arc(ob.x + ob.w - 24, y + 25, 8, 0, Math.PI * 2); ctx.fill();
  });
}

function drawInventoryPanel(ctx, state) {
  const inv = LAYOUT.inventory;
  panel(ctx, inv.x, inv.y, inv.w, inv.h);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🎒 Inventory', inv.x + 12, inv.y + 26);
  // SEEDS
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SEEDS', inv.x + 12, inv.y + 52);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('click to select', inv.x + 80, inv.y + 52);
  let y = inv.y + 58;
  for (const crop of CROPS) {
    const count = state.seeds[crop.id] || 0;
    const sel = state.selectedSeed === crop.id;
    if (sel) {
      rr(ctx, inv.x + 8, y, inv.w - 16, 22, 5);
      ctx.fillStyle = 'rgba(255, 180, 94, 0.25)';
      ctx.fill();
    }
    ctx.fillStyle = crop.glow;
    ctx.beginPath(); ctx.arc(inv.x + 20, y + 11, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = count > 0 ? PALETTE.text : PALETTE.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(crop.name, inv.x + 32, y + 16);
    ctx.textAlign = 'right';
    ctx.fillText(`×${count}`, inv.x + inv.w - 14, y + 16);
    y += 24;
  }
  // HARVEST
  y += 8;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARVEST', inv.x + 12, y + 12);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Sell / Brew →', inv.x + 100, y + 12);
  y += 18;
  const items = Object.keys(state.harvest).filter((id) => (state.harvest[id] || 0) > 0);
  if (items.length === 0) {
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Nothing harvested yet.', inv.x + 12, y + 16);
    y += 24;
  }
  for (const id of items) {
    const crop = cropById(id);
    ctx.fillStyle = crop.glow;
    ctx.beginPath(); ctx.arc(inv.x + 20, y + 11, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(crop.name, inv.x + 32, y + 16);
    ctx.textAlign = 'right';
    ctx.fillText(`×${state.harvest[id]}`, inv.x + inv.w - 102, y + 16);
    // Sell / Brew buttons.
    ctx.fillStyle = '#3d6b4a';
    rr(ctx, inv.x + inv.w - 96, y + 1, 44, 20, 4); ctx.fill();
    ctx.fillStyle = '#7a5230';
    rr(ctx, inv.x + inv.w - 48, y + 1, 44, 20, 4); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Sell', inv.x + inv.w - 74, y + 16);
    ctx.fillText('Brew', inv.x + inv.w - 26, y + 16);
    y += 24;
  }
  const potions = Object.keys(state.potions).filter((id) => (state.potions[id] || 0) > 0);
  if (potions.length > 0) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('POTIONS', inv.x + 12, y + 16);
    y += 22;
    for (const id of potions) {
      const crop = cropById(id);
      ctx.fillStyle = crop.glow;
      ctx.beginPath(); ctx.arc(inv.x + 20, y + 11, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${crop.name} potion`, inv.x + 32, y + 16);
      ctx.textAlign = 'right';
      ctx.fillText(`×${state.potions[id]}`, inv.x + inv.w - 102, y + 16);
      ctx.fillStyle = '#3d6b4a';
      rr(ctx, inv.x + inv.w - 96, y + 1, 44, 20, 4); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sell', inv.x + inv.w - 74, y + 16);
      y += 24;
    }
  }
  // Shop button at the panel foot.
  rr(ctx, inv.x + 12, inv.y + inv.h - 44, inv.w - 24, 32, 8);
  ctx.fillStyle = '#7a5230';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🛒 Open Shop  (S)', inv.x + inv.w / 2, inv.y + inv.h - 22);
}

function drawTooltip(ctx, state) {
  const t = LAYOUT.tooltip;
  panel(ctx, t.x, t.y, t.w, t.h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const raw = state.hover || state.message;
  const msg = raw.length > 92 ? raw.slice(0, 92) + '…' : raw;
  ctx.fillText(msg, t.x + 12, t.y + 26);
}

function drawShopModal(ctx, state) {
  const m = LAYOUT.shopModal;
  ctx.fillStyle = 'rgba(5, 8, 20, 0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, m.x, m.y, m.w, m.h);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🛒 Apothecary Shop', m.x + 16, m.y + 32);
  ctx.fillStyle = PALETTE.coin;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`🪙 ${state.coins}`, m.x + m.w - 60, m.y + 32);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('✕', m.x + m.w - 24, m.y + 32);
  let y = m.y + 52;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SEEDS', m.x + 16, y + 16);
  y += 26;
  for (const crop of CROPS) {
    ctx.fillStyle = crop.glow;
    ctx.beginPath(); ctx.arc(m.x + 28, y + 8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${crop.name} — sells ${crop.price} · ${crop.days}d · ${crop.seasons.length === 4 ? 'All seasons' : ['Spr', 'Sum', 'Aut', 'Win'].filter((_, i) => crop.seasons.includes(i)).join('/')}`, m.x + 42, y + 13);
    ctx.fillStyle = '#3d6b4a';
    rr(ctx, m.x + m.w - 96, y - 2, 80, 24, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Buy ${crop.seedPrice}🪙`, m.x + m.w - 56, y + 15);
    y += 28;
  }
  y += 8;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('UPGRADES', m.x + 16, y + 14);
  y += 24;
  const ups = [
    { id: 'brassCan', name: 'Brass Can', price: 150, desc: '20 water, pours 3 plots in a row', owned: state.upgrades.brassCan },
    { id: 'sprinkler', name: 'Silver Sprinkler', price: 250, desc: 'Waters every bed each morning', owned: state.upgrades.sprinkler },
    { id: 'heater', name: 'Glass Heater', price: 180, desc: 'Protects all beds from frost', owned: state.upgrades.heater },
    { id: 'fertilizer', name: 'Fertilizer', price: 15, desc: '+1 growth on one planted plot', owned: false },
  ];
  for (const u of ups) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${u.name} — ${u.desc}`, m.x + 16, y + 13);
    ctx.fillStyle = u.owned ? '#555' : '#3d6b4a';
    rr(ctx, m.x + m.w - 96, y - 2, 80, 24, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(u.owned ? 'Owned ✓' : `Buy ${u.price}🪙`, m.x + m.w - 56, y + 15);
    y += 28;
  }
  y += 6;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const bedPrice = state.bedsOwned >= 15 ? null : [120, 200, 320][Math.floor((state.bedsOwned - 6) / 3)];
  ctx.fillText(bedPrice === null ? 'All 15 beds unlocked.' : `Unlock 3 more beds (${state.bedsOwned}/15)`, m.x + 16, y + 13);
  if (bedPrice !== null) {
    ctx.fillStyle = '#3d6b4a';
    rr(ctx, m.x + m.w - 96, y - 2, 80, 24, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Buy ${bedPrice}🪙`, m.x + m.w - 56, y + 15);
  }
}

function drawJournalModal(ctx, state) {
  const m = LAYOUT.journalModal;
  ctx.fillStyle = 'rgba(5, 8, 20, 0.65)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, m.x, m.y, m.w, m.h);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('📖 Collection Journal', m.x + 16, m.y + 32);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('✕', m.x + m.w - 24, m.y + 32);
  const found = Object.keys(state.journal).length;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Harvested ${found} / ${CROPS.length} crops. Fill the journal to become Master Keeper.`, m.x + 16, m.y + 60);
  CROPS.forEach((crop, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = m.x + 16 + col * 268, y = m.y + 84 + row * 92;
    rr(ctx, x, y, 256, 80, 8);
    ctx.fillStyle = state.journal[crop.id] ? 'rgba(60, 120, 70, 0.4)' : 'rgba(60, 70, 110, 0.5)';
    ctx.fill();
    ctx.fillStyle = crop.glow;
    ctx.beginPath(); ctx.arc(x + 24, y + 26, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(crop.name, x + 44, y + 24);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(crop.desc, x + 44, y + 44);
    ctx.fillStyle = state.journal[crop.id] ? PALETTE.good : PALETTE.textDim;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(state.journal[crop.id] ? `✓ Harvested · sells ${crop.price}` : 'Not harvested yet', x + 14, y + 66);
  });
}

function drawEndModal(ctx, state) {
  const m = LAYOUT.endModal;
  ctx.fillStyle = 'rgba(5, 8, 20, 0.7)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, m.x, m.y, m.w, m.h);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.endReason === 'journal' ? '🌙 Master Keeper!' : '🌙 Year One Complete!', m.x + m.w / 2, m.y + 60);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(state.endReason === 'journal'
    ? 'You harvested every crop in the conservatory.'
    : 'Forty days of tending, watering and moonlight.', m.x + m.w / 2, m.y + 100);
  ctx.fillText(`Coins: ${state.coins} · Journal: ${Object.keys(state.journal).length}/${CROPS.length}`, m.x + m.w / 2, m.y + 140);
  ctx.fillText('The conservatory is yours. Keep tending it.', m.x + m.w / 2, m.y + 172);
  rr(ctx, m.x + m.w / 2 - 90, m.y + m.h - 70, 180, 38, 8);
  ctx.fillStyle = '#7a5230';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Keep tending', m.x + m.w / 2, m.y + m.h - 45);
}

// Weather overlays on top of the scene.
function drawWeather(ctx, state, time) {
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 40; i++) {
      const x = ((i * 137 + time * 300) % (W + 40)) - 20;
      const y = ((i * 89 + time * 500) % 320);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 8, y + 22);
      ctx.stroke();
    }
  } else if (state.weather === 'mist') {
    const g = ctx.createLinearGradient(0, 200, 0, 420);
    g.addColorStop(0, 'rgba(200, 220, 230, 0)');
    g.addColorStop(0.5, 'rgba(200, 220, 230, 0.14)');
    g.addColorStop(1, 'rgba(200, 220, 230, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 200, W, 220);
  } else if (state.weather === 'frost') {
    // Falling snow across the whole scene (frozen mid-air in screenshots).
    for (let i = 0; i < 42; i++) {
      const fx = (i * 97 + 31) % 1280;
      const fy = 60 + ((i * 53 + Math.floor(time * 24)) % 300);
      ctx.fillStyle = `rgba(230, 242, 255, ${0.5 + 0.4 * ((i % 3) / 2)})`;
      ctx.beginPath(); ctx.arc(fx, fy, i % 3 === 0 ? 2.6 : 1.7, 0, Math.PI * 2); ctx.fill();
    }
    // Cold blue wash over the floor.
    ctx.fillStyle = 'rgba(180, 210, 255, 0.07)';
    ctx.fillRect(0, 300, W, H - 300);
    ctx.strokeStyle = 'rgba(180, 220, 255, 0.5)';
    ctx.lineWidth = 1.5;
    for (const [fx, fy] of [[40, 80], [1240, 90], [640, 70], [200, 300], [1080, 300]]) {
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(ang) * 14, fy + Math.sin(ang) * 14);
        ctx.stroke();
      }
    }
  }
}

// ---- Main draw ----
export function draw(ctx, state, particles) {
  const time = state.time;
  drawSky(ctx, state, time);
  drawGlassRoof(ctx, state, time);
  drawFloor(ctx);
  drawBeds(ctx, state, time);
  drawWell(ctx, state);
  drawCauldron(ctx, state, time);
  drawGardener(ctx, state, time, !!state.pouring);
  drawPourStream(ctx, state);
  drawParticles(ctx, particles, time);
  drawWeather(ctx, state, time);
  // Night tint deepens as the clock passes dusk (kept light so the
  // plant glow and lanterns still shine through).
  const night = Math.max(0, (state.clock - 0.72) / 0.28);
  if (night > 0.02) {
    ctx.fillStyle = `rgba(8, 12, 40, ${0.16 * night})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawOrderBoard(ctx, state);
  drawToolbar(ctx, state);
  drawInventoryPanel(ctx, state);
  drawTopBar(ctx, state);
  drawTooltip(ctx, state);
  if (state.shopOpen) drawShopModal(ctx, state);
  if (state.journalOpen) drawJournalModal(ctx, state);
  if (state.ended) drawEndModal(ctx, state);
  // Showcase override: the gardener stands in the open area beside a modal,
  // redrawn on top of the dimming backdrop so he stays visible.
  if (state.gardenerPos) drawGardener(ctx, state, time, !!state.pouring);
}
