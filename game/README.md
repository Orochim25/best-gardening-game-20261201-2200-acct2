# Moonpetal Conservatory

Tend a glass conservatory of luminous night-blooming plants for Apothecary
Maren. Till soil, plant seeds, water daily, sleep to end the day, harvest
ripe plants, sell them or brew them into potions worth 1.5×, and deliver
the apothecary's daily orders. Finish Year 1 (40 days) or fill the
Collection Journal (8 crops) to become Master Keeper.

- 8 original crops, 5 growth stages each, 4 seasons × 10 days
- Moon phases (8-day cycle): night-bloomers grow 2× on the full moon
- Weather: clear, rain (auto-waters), mist, frost (kills unprotected crops)
- Glass Heater protects all beds from frost; Frostbell is frost-proof
- Shop: seeds, beds, Brass Can, Silver Sprinkler, Fertilizer, Glass Heater

## Controls

Mouse: click tools, beds, the well, orders, inventory rows, shop items.
Keys: 1 hoe · 2 seeds · 3 watering can · 4 shears · 5 fertilizer ·
Space Sleep · S shop · J journal · M mute · Esc close panels.
Refill the empty can at the well.

## Files

- `index.html` — boots the game (canvas 1280×720, system fonts only)
- `src/main.js` — boot, game loop, click/key dispatch, showcase scenes
- `src/config.js` — palette, layout, tools, shop, seasons, weather, moon
- `src/crops.js` — the 8-crop data table (data-driven)
- `src/state.js` — days, weather, moon, orders, save/load (localStorage)
- `src/world.js` — plot actions (till/plant/water/harvest/sell/brew/shop)
- `src/render.js` — all procedural canvas drawing
- `src/particles.js` — splash, sparkle, floaters, pollen, fireflies
- `src/input.js` — pointer + keyboard
- `src/audio.js` — Web Audio synth (pour, plant, harvest, coins, pad) + mute
- `src/ui.js` — hit-testing (toolbar, inventory, shop, orders, well)
- `src/shots.js` — the 4 deterministic showcase scenes (`?shot=<scene>&seed=7`)
- `src/random.js` — seeded RNG (mulberry32)

No network requests, no external assets, no eval/fetch/Worker/cookie.
Run locally: `node ../serve.ts`, then open http://localhost:8080.
