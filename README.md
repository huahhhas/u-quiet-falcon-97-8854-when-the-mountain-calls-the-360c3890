[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/huahhhas/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/huahhhas/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls: The ASCII Roguelike

An original browser ASCII roguelike. One `@` adventurer climbs a seeded mountain pass of
nine connected regions, one keyboard turn at a time. Each seed sets exactly one quest —
recover a relic, break a curse, or drive out a beast — and the gear found in the pass opens
the way: a rope crosses the chasm, a lantern lights the dark gallery, a warm cloak survives
the freezing pass, an ice pick breaks the ice wall. A true inscription in an early region
names the goal; decoys lie. Finish the quest and the pass itself changes behind you:
rockfalls block the old trail, a shortcut opens, stronger foes move in. Death ends the run,
and the run reports its outcome.

Seed 1's quest is **BREAK THE CURSE** — the Cursed Shrine waits in region 9, the Summit
Shrine. The true clue is an inscription in region 2.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with `node serve.ts` and open
http://localhost:8080). No network, no build step.

- **Arrows / WASD** — move, one key one turn. Enemies move after you.
- **Bump a foe** — it blocks the ledge and offers a choice: `1` fight, `2` slip past
  (3 stamina, risks a fall), `3` lure it with food, `4` use gear (lantern dazzles a crow,
  rope snares a goat, pick shatters a rock sprite).
- **E** — eat a food ration (+6 HP). **`.`** — wait a turn. **R** — restart after the run ends.
- **Space** — begin the climb.
- **`?seed=N`** — a different mountain. **`?shot=start|play|return|end&seed=N`** — stage a
  screenshot scene.

## The game

- `game/src/random.js` — the seeded RNG (mulberry32).
- `game/src/world.js` — the pass: nine regions, quest, clues, gear gates, foes, the changed pass.
- `game/src/encounter.js` — the foes and the four-way tactical choice.
- `game/src/render.js` — canvas ASCII drawing, side panel, banners, screens.
- `game/src/input.js` — keyboard turns.
- `game/src/shots.js` — the screenshot staging (real rules, autopilot).
- `game/src/main.js` — boot and the game loop.

All art is original ASCII drawn in code — no external assets.
