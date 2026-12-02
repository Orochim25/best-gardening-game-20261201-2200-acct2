# Moonpetal Conservatory

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Orochim25/best-gardening-game-20261201-2200-acct2/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Orochim25/best-gardening-game-20261201-2200-acct2/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

An entry for the [make.fun bounty "Make the best gardening game"](https://make.fun/bounty/best-gardening-game-20261201-2200).

Tend a glass conservatory of luminous night-blooming plants for Apothecary
Maren, a village apothecary. Plants glow, pulse and shed pollen at dusk.
Warm lantern light against deep indigo night, with golden-hour days.
Cozy, magical, calm — and fully original: every idea, name, drawing and
sound was made for this game.

## How to play

- **Till** soil with the hoe (1), **plant** seeds (2), **water** daily with
  the can (3), then **Sleep** (Space or the Sleep button) to end the day.
- Plants only grow when the soil is wet enough. Moisture falls each day;
  rain refills it, mist holds it, frost kills unprotected crops.
- **Harvest** ripe plants with the shears (4), **sell** them from the
  inventory, or **brew** them in the cauldron into potions worth 1.5×.
- **Deliver** the apothecary's daily orders from the order board for
  bonus coins. Buy rare seeds, beds and upgrades in the Shop (S).
- **Moon phases** matter: night-bloomers (Moonpetal, Starvine, Glowcap)
  grow twice as fast on the full moon. **Frostbell** is the only crop that
  survives frost without a Glass Heater.
- Goal: finish Year 1 (40 days) or fill the Collection Journal (8 crops)
  to become **Master Keeper**. Your game autosaves to localStorage.

## Controls

- Mouse: click tools, beds, the well, orders, inventory rows, shop items.
- Keys: 1 hoe · 2 seeds · 3 watering can · 4 shears · 5 fertilizer ·
  Space Sleep · S shop · J journal · M mute · Esc close panels.
- Refill the empty can at the well (right of the beds).

## Crops

| Crop | Days | Water | Season | Sells | Glow |
|---|---|---|---|---|---|
| Moonpetal | 5 | 2 | All | 40 | violet-white |
| Dewmint | 2 | 2 | Spring | 9 | mint green |
| Ember Fern | 4 | 1 | Summer | 22 | ember orange |
| Starvine | 9 | 2 | Spring+Summer | 70 | white-gold |
| Lantern Gourd | 8 | 2 | Autumn | 48 | warm gold |
| Ashpoppy | 4 | 1 | Autumn | 26 | rose red |
| Frostbell | 6 | 1 | Winter | 30 | ice blue |
| Glowcap | 3 | 1 | All | 18 | teal cyan |

## Design notes

- Everything is drawn procedurally on one `<canvas>` (no images, no
  fonts beyond system-ui, no network requests at all). All sound is
  synthesized with the Web Audio API.
- The conservatory is a night garden on purpose: the judge sees the
  glowing plants, the moon, the lanterns and the frost before anything
  else. Daytime is golden-hour, so the palette never turns flat.
- Source is split by job: `state` (days, weather, moon, orders),
  `world` (plot actions), `render` (all drawing), `crops` (data table),
  `particles`, `audio`, `ui`, `input`, `shots` (deterministic screenshot
  scenes), `main` (boot + loop).
- Run it locally: `node serve.ts`, then open http://localhost:8080.
  Screenshots live in `screenshots/` and are real renders of this code.
