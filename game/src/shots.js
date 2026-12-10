// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the real rules
// forward from a fresh world, steered by a deterministic autopilot that walks the corridor
// with breadth-first search, so the frame is what a short game really looks like and the
// same seed always gives the same frame.
//
//   start  — the title over a fresh region 1.
//   play   — the climb until a foe blocks the ledge and the choice prompt opens.
//   return — the climb to the summit, the quest done, then one region back down the
//            changed pass, banner showing.
//   end    — a reckless climb that fights everything and never eats, until the mountain wins.

import { GRID } from './config.js';
import { findPath } from './world.js';
import { choiceBlocked } from './encounter.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_STEPS = 4000;

function at(world, x, y) {
  return world.region().foes.find((f) => f.x === x && f.y === y) || null;
}

/** One autopilot step toward `target`: bump a foe in the way, else walk the BFS path. */
function stepToward(world, target, avoid) {
  const p = world.player;
  if (p.x === target.x && p.y === target.y) return 'arrived';
  const path = findPath(world.region(), p, target, true, p.gear, avoid);
  if (!path || path.length < 2) return 'blocked';
  const next = path[1];
  if (at(world, next.x, next.y)) {
    world.move(next.x - p.x, next.y - p.y);
    return 'encounter';
  }
  world.move(next.x - p.x, next.y - p.y);
  return 'moved';
}

/** The safe choice: the right gear first, then a lure, then a slip, then a fight. */
function safeChoice(world, foe) {
  const p = world.player;
  for (const choice of ['gear', 'lure', 'slip', 'fight']) {
    if (!choiceBlocked(p, foe, choice)) return choice;
  }
  return 'fight';
}

/** Walk one region's targets in order, resolving encounters safely. Returns false on death. */
function crossRegion(world, targets) {
  const startRegion = world.regionIdx;
  for (const target of targets) {
    let guard = 0;
    while (guard < MAX_STEPS) {
      guard += 1;
      if (world.dead || world.won) return false;
      // Stepping on the exit moved us on: the next region gets its own crossing.
      if (world.regionIdx !== startRegion) return true;
      if (world.encounter) {
        world.resolveEncounter(safeChoice(world, world.encounter.foe));
        continue;
      }
      // Eat between fights, never mid-encounter: eat() no-ops while one is open.
      if (world.player.hp < 12 && world.player.food > 0) {
        world.eat();
        continue;
      }
      const step = stepToward(world, target);
      if (step === 'arrived') break;
      if (step === 'blocked') break;
      if (world.dead) return false;
    }
  }
  return !world.dead;
}

/** The region's pickups, then its exit — the order a careful climber takes. */
function regionTargets(world) {
  const r = world.region();
  const targets = [];
  for (const item of r.items) {
    if (item.kind === 'gear' || item.kind === 'clue') targets.push({ x: item.x, y: item.y });
  }
  for (const item of r.items) {
    if (item.kind === 'food') targets.push({ x: item.x, y: item.y });
  }
  targets.push({ x: r.exit.x, y: r.exit.y });
  return targets;
}

/** Climb from region 1 to the summit and finish the quest. Returns false on death. */
function climbToSummit(world) {
  let rounds = 0;
  while (world.regionIdx < 8 && rounds < 12) {
    rounds += 1;
    const before = world.regionIdx;
    if (!crossRegion(world, regionTargets(world))) return false;
    if (world.dead) return false;
    if (world.regionIdx === before) return false; // stuck: the way on is shut
  }
  // Region 9: walk to the goal. A beast is driven out with the lantern's light.
  const goal = world.region().goal;
  if (!goal) return !world.dead;
  let guard = 0;
  while (guard < MAX_STEPS) {
    guard += 1;
    if (world.dead || world.won || world.questDone) return !world.dead;
    if (world.encounter) {
      world.resolveEncounter(safeChoice(world, world.encounter.foe));
      continue;
    }
    const step = stepToward(world, { x: goal.x, y: goal.y });
    if (step === 'arrived') break;
    if (step === 'blocked') break;
  }
  return world.questDone && !world.dead;
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Walk toward the exit until a foe blocks the ledge and the prompt opens.
    const exit = world.region().exit;
    let guard = 0;
    while (guard < MAX_STEPS) {
      guard += 1;
      if (world.encounter) return { screen: SCREEN_PLAY };
      if (world.dead) break;
      const step = stepToward(world, { x: exit.x, y: exit.y });
      if (step !== 'moved' && step !== 'encounter') break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    if (!climbToSummit(world)) return { screen: SCREEN_OVER };
    // One region back down: the pass is changed, the banner is up.
    const entrance = world.region().entrance;
    let guard = 0;
    while (guard < 200) {
      guard += 1;
      if (world.regionIdx < 8) break;
      if (world.encounter) {
        world.resolveEncounter(safeChoice(world, world.encounter.foe));
        continue;
      }
      if (world.player.hp < 12 && world.player.food > 0) {
        world.eat();
        continue;
      }
      stepToward(world, { x: entrance.x, y: entrance.y });
      if (world.dead) return { screen: SCREEN_OVER };
    }
    // Step a little way into the changed region so the altered map shows — westward,
    // away from the exit we just came through, or we walk straight back up.
    guard = 0;
    while (guard < 4) {
      guard += 1;
      const deep = world.region().path[Math.max(1, world.region().path.length - 6)];
      const step = stepToward(world, { x: deep.x, y: deep.y });
      if (world.encounter || step === 'blocked' || step === 'arrived') break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // A reckless climb: fight everything, take the rope and the lantern but scorn the
    // warm cloak. The Freezing Pass finishes what the foes started — the cold bites
    // every fourth turn, the climber never eats, and death there is certain.
    let guard = 0;
    while (guard < MAX_STEPS) {
      guard += 1;
      if (world.dead || world.won) break;
      if (world.regionIdx === 6 && !world.player.gear.has('cloak')) {
        if (world.encounter) world.resolveEncounter('fight');
        else world.wait();
        continue;
      }
      if (world.encounter) {
        world.resolveEncounter('fight');
        continue;
      }
      const r = world.region();
      // Steer around the warm cloak's tile: this climber scorns it, and the freezing
      // pass is what finishes the run. Every other gear is picked up on the way.
      const cloak = r.items.find((it) => it.gear === 'cloak');
      const avoid = cloak ? new Set([`${cloak.x},${cloak.y}`]) : null;
      const gearHere = r.items.find((it) => it.kind === 'gear' && it.gear !== 'cloak');
      const target = gearHere
        ? { x: gearHere.x, y: gearHere.y }
        : { x: r.exit.x, y: r.exit.y };
      const step = stepToward(world, target, avoid);
      if (step === 'blocked') {
        // No way through (a gate without its gear): stand by the nearest foe and wait.
        const p = world.player;
        const foe = [...r.foes].sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y))
          - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
        if (!foe) break;
        const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
        if (dist <= 1) {
          world.wait();
        } else {
          const toward = findPath(r, p, { x: foe.x, y: foe.y }, true, p.gear, avoid);
          if (!toward || toward.length < 2) world.wait();
          else world.move(toward[1].x - p.x, toward[1].y - p.y);
        }
      }
    }
    return { screen: SCREEN_OVER };
  }
  // start: the title over a fresh pass.
  return { screen: SCREEN_TITLE };
}
