// main.js — boot, game loop, click dispatch, day/night clock.
// Loads a saved game from localStorage, or starts fresh. A ?shot=<scene>
// query loads a deterministic showcase scene for screenshots and freezes
// the clock; the page then sets window.__shotReady when the first frame
// (with particles) is on screen.
import { W, H } from './config.js';
import { newGame, loadGame, saveGame, rolloverDay, genOrders } from './state.js';
import { tillPlot, plantSeed, waterPlot, harvestPlot, sellHarvest, sellPotion, brewHarvest, applyFertilizer, clearPlot, refillCan, buySeed, buyUpgrade, buyBed, deliverOrder } from './world.js';
import { cropById } from './crops.js';
import { draw } from './render.js';
import { classifyClick, plotTooltip } from './ui.js';
import { bindPointer, bindKeys, keyAction } from './input.js';
import { newParticleStore, spawnSplash, spawnSparkle, spawnFloater, updateParticles } from './particles.js';
import { unlockAudio, playPour, playPlant, playHarvestChime, playCoin, playClick, playSleep, toggleMute } from './audio.js';
import { SCENES } from './shots.js';
import { plotRect } from './config.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

let state;
let particles = newParticleStore();
let canvas;
let ctx;
let dpr = 1;
let lastTs = 0;
let pourTimer = 0;
let shotMode = false;

function setupCanvas() {
  canvas = document.getElementById('game');
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function toast(msg) {
  state.message = msg;
}

function doSleep() {
  if (state.ended) return;
  rolloverDay(state);
  playSleep();
  toast(`Day ${state.day - 1} ends. The conservatory sleeps under the ${state.weather === 'frost' ? 'frost' : 'moon'}.`);
  saveGame(state);
}

function onClick(x, y) {
  unlockAudio();
  const hit = classifyClick(x, y, state);
  if (!hit) return;
  if (hit.kind === 'shop') {
    dispatchShop(hit);
    return;
  }
  switch (hit.kind) {
    case 'tool': {
      if (hit.id === 'fertilizer' && state.fertilizer <= 0) { toast('No fertilizer left. Buy some in the Shop.'); break; }
      state.selectedTool = hit.id;
      playClick();
      toast(`${hit.id === 'hoe' ? 'Hoe' : hit.id === 'seeds' ? 'Seeds' : hit.id === 'can' ? 'Can' : hit.id === 'shears' ? 'Shears' : 'Fertilizer'} selected.`);
      break;
    }
    case 'seed-select': {
      state.selectedSeed = hit.id;
      state.selectedTool = 'seeds';
      playClick();
      toast(`${cropById(hit.id).name} seeds selected. Click a tilled bed to plant.`);
      break;
    }
    case 'plot': {
      const idx = hit.index;
      const plot = state.plots[idx];
      if (!plot) break;
      if (state.selectedTool === 'hoe') {
        toast(tillPlot(state, idx));
        playClick();
      } else if (state.selectedTool === 'seeds') {
        const before = state.seeds[state.selectedSeed] || 0;
        toast(plantSeed(state, idx));
        if ((state.seeds[state.selectedSeed] || 0) < before) {
          playPlant();
          const p = plotRect(idx % 5, Math.floor(idx / 5));
          spawnSparkle(particles, p.x + p.w / 2, p.y + p.h / 2, '#a9f0c2');
        }
      } else if (state.selectedTool === 'can') {
        const before = state.canWater;
        toast(waterPlot(state, idx));
        if (state.canWater < before) {
          playPour();
          const p = plotRect(idx % 5, Math.floor(idx / 5));
          state.pouring = { x: p.x + p.w / 2, y: p.y + p.h / 2, until: state.time + 0.9 };
          spawnSplash(particles, p.x + p.w / 2, p.y + 20);
        }
      } else if (state.selectedTool === 'shears') {
        const wasRipe = plot.crop && plot.growth >= cropById(plot.crop).days;
        if (wasRipe) {
          const crop = cropById(plot.crop);
          toast(harvestPlot(state, idx));
          playHarvestChime();
          const p = plotRect(idx % 5, Math.floor(idx / 5));
          spawnSparkle(particles, p.x + p.w / 2, p.y + p.h / 2, crop.glow);
          spawnFloater(particles, p.x + p.w / 2, p.y + 10, `+${crop.price}`, '#ffd76a');
        } else {
          toast(clearPlot(state, idx));
          playClick();
        }
      } else if (state.selectedTool === 'fertilizer') {
        toast(applyFertilizer(state, idx));
        playPlant();
      }
      saveGame(state);
      break;
    }
    case 'well': toast(refillCan(state)); playPour(); break;
    case 'order': toast(deliverOrder(state, hit.index)); playCoin(); saveGame(state); break;
    case 'sell': {
      if (hit.potion) toast(sellPotion(state, hit.id, 1));
      else toast(sellHarvest(state, hit.id, 1));
      playCoin();
      saveGame(state);
      break;
    }
    case 'brew': toast(brewHarvest(state, hit.id)); playPlant(); saveGame(state); break;
    case 'sleep': doSleep(); break;
    case 'mute': state.muted = toggleMute(); toast(state.muted ? 'Sound muted.' : 'Sound on.'); break;
    case 'shop-open': state.shopOpen = true; state.journalOpen = false; playClick(); break;
    case 'journal': state.journalOpen = true; state.shopOpen = false; playClick(); break;
    case 'close-shop': state.shopOpen = false; playClick(); break;
    case 'close-journal': state.journalOpen = false; playClick(); break;
    case 'keep-playing': state.ended = false; state.day = 1; break;
    default: break;
  }
}

function dispatchShop(hit) {
  // classifyClick's shop rows carry {kind:'shop', rowKind:'seed'|'upgrade'|'bed', id}.
  if (hit.rowKind === 'seed') toast(buySeed(state, hit.id));
  else if (hit.rowKind === 'upgrade') toast(buyUpgrade(state, hit.id));
  else if (hit.rowKind === 'bed') toast(buyBed(state));
  else return false;
  playCoin();
  saveGame(state);
  return true;
}

function onMove(x, y) {
  const hit = classifyClick(x, y, state);
  if (hit && hit.kind === 'plot') {
    state.hover = plotTooltip(state, hit.index);
  } else {
    state.hover = '';
  }
}

function onKey(key) {
  const action = keyAction(key);
  if (!action) return;
  unlockAudio();
  if (action.kind === 'tool') {
    if (action.id === 'fertilizer' && state.fertilizer <= 0) { toast('No fertilizer left. Buy some in the Shop.'); return; }
    state.selectedTool = action.id;
    playClick();
    return;
  }
  if (action.kind === 'sleep') { doSleep(); return; }
  if (action.kind === 'mute') { state.muted = toggleMute(); return; }
  if (action.kind === 'shop-open') { state.shopOpen = !state.shopOpen; state.journalOpen = false; return; }
  if (action.kind === 'journal') { state.journalOpen = !state.journalOpen; state.shopOpen = false; return; }
  if (action.kind === 'escape') { state.shopOpen = false; state.journalOpen = false; }
}

function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  state.time += dt;
  if (!shotMode) {
    state.clock = Math.min(0.98, state.clock + dt / 240); // a slow day arc
  }
  // Decay growth-pop scale.
  for (const p of state.plots) if (p.pop > 0) p.pop = Math.max(0, p.pop - dt * 1.5);
  // Pouring droplets while the can is tilted.
  if (state.pouring) {
    pourTimer -= dt;
    if (pourTimer <= 0) {
      spawnSplash(particles, state.pouring.x, state.pouring.y - 30);
      pourTimer = 0.09;
    }
    if (!shotMode && state.pouring.until && state.time > state.pouring.until) state.pouring = null;
  }
  // In showcase mode the scene is frozen: sparkles, floaters and droplets
  // stay exactly where the scene put them for the screenshot.
  if (!shotMode) updateParticles(particles, dt, state.time, W, H);
  draw(ctx, state, particles);
  requestAnimationFrame(frame);
}

function loadShowcaseScene(name) {
  const scene = SCENES[name];
  if (!scene) return false;
  state = scene(seed);
  shotMode = true;
  state.time = 3.2; // fixed animation time so every screenshot matches
  state.clock = state.clock; // frozen by the scene
  // Seed the ambient particles deterministically.
  const rng = () => 0.5;
  for (let i = 0; i < 44; i++) {
    particles.pollen.push({
      x: 60 + ((i * 137) % 1160), y: 110 + ((i * 89) % 440),
      vx: 8, vy: -5, size: 2.4, tw: i, color: i % 2 ? '#ffe9a8' : '#c9a6ff',
    });
  }
  for (let i = 0; i < 16; i++) {
    particles.fireflies.push({ x: 150 + i * 72, y: 280 + (i % 4) * 90, vx: 0, vy: 0, phase: i * 0.8, size: 3 });
  }
  if (state.harvestFlash) {
    spawnSparkle(particles, state.harvestFlash.x, state.harvestFlash.y, '#c9a6ff');
    spawnSparkle(particles, state.harvestFlash.x + 46, state.harvestFlash.y + 8, '#ffd76a');
    spawnFloater(particles, state.harvestFlash.x, state.harvestFlash.y - 20, state.harvestFlash.text, state.harvestFlash.color);
  }
  if (state.pouring) {
    // Splash texture at the landing plot; the visible pour stream itself
    // is drawn explicitly by drawPourStream in render.js.
    // Deterministic LCG so every capture of the scene matches.
    let rs = 7;
    const rng = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
    for (const [px, py] of [[618, 576], [604, 574]]) {
      spawnSplash(particles, px, py, rng);
    }
  }
  return true;
}

export function bootGame() {
  setupCanvas();
  const saved = loadGame();
  state = saved || newGame();
  if (!state.orders || state.orders.length === 0) state.orders = genOrders(Math.random, state.day);
  if (shotName && loadShowcaseScene(shotName)) {
    // Showcase mode: no autosave, no clock drift.
  }
  bindPointer(canvas, (x, y) => onClick(x, y), onMove);
  bindKeys(onKey);
  // Debug hook for the automated sanity check (read-only state access).
  window.__moonpetal = { getState: () => state };
  requestAnimationFrame((ts) => {
    lastTs = ts;
    frame(ts);
    // Signal readiness for screenshots after the first frames settle.
    setTimeout(() => { window.__shotReady = true; }, 600);
  });
}

document.addEventListener('DOMContentLoaded', bootGame);
