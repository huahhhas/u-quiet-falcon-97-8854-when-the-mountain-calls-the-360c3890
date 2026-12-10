// The pass itself: nine seeded regions in a line, one quest per seed, the true clue and its
// decoys, the gear that gates the dangers, the foes, and the pass changed on the way back.
// No drawing and no browser in here: the world is tiles, foes and numbers, and it answers
// in plain state the renderer reads. Every roll goes through a seeded random, so seed 1
// always builds the same mountain.

import { GEAR, GRID, PLAYER, QUESTS, REGION_NAMES, WEATHERS } from './config.js';
import { createRandom, int, pick } from './random.js';
import { FOES, choiceBlocked, resolveChoice } from './encounter.js';

const W = GRID.width;
const H = GRID.height;

function hash(seed, region, changed, salt) {
  return (seed ^ Math.imul(region + 1, 2654435761) ^ (changed ? 0x9e3779b9 : 0) ^ Math.imul((salt || 0) + 1, 40503)) | 0;
}

function key(x, y) {
  return `${x},${y}`;
}

/** Carve one region's corridor, rooms, gates, gear, clues and foes. Pure in its seed. */
function buildRegion(seed, index, quest, changed, salt) {
  const rng = createRandom(hash(seed, index, changed, salt));
  const grid = Array.from({ length: H }, () => Array(W).fill('#'));
  const path = [];
  const seen = new Set();
  function carve(x, y) {
    if (x < 1 || x > W - 2 || y < 1 || y > H - 2) return;
    grid[y][x] = '.';
    const k = key(x, y);
    if (!seen.has(k)) {
      seen.add(k);
      path.push({ x, y });
    }
  }
  // A winding corridor from the west entrance to the east end, through two jogs.
  const ys = [3 + int(rng, 0, 6), 2 + int(rng, 0, 12), 2 + int(rng, 0, 12), 3 + int(rng, 0, 9)];
  const jogs = [7 + int(rng, 0, 6), 19 + int(rng, 0, 6)];
  const points = [
    { x: 1, y: ys[0] },
    { x: jogs[0], y: ys[1] },
    { x: jogs[1], y: ys[2] },
    { x: W - 2, y: ys[3] },
  ];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const stepX = a.x <= b.x ? 1 : -1;
    for (let x = a.x; x !== b.x + stepX; x += stepX) carve(x, a.y);
    const stepY = a.y <= b.y ? 1 : -1;
    for (let y = a.y; y !== b.y + stepY; y += stepY) carve(b.x, y);
  }
  // Two side rooms off the corridor: gear, clues and food live here, out of the way.
  const rooms = [];
  for (const frac of [0.28, 0.62]) {
    const at = path[Math.floor(path.length * frac)];
    if (!at) continue;
    const above = at.y - 4 >= 1;
    const top = above ? at.y - 3 : at.y + 1;
    if (top < 1 || top + 2 > H - 2) continue;
    const left = Math.max(1, Math.min(W - 6, at.x - 2));
    const tiles = [];
    for (let y = top; y < top + 3; y += 1) {
      for (let x = left; x < left + 5; x += 1) {
        carve(x, y);
        tiles.push({ x, y });
      }
    }
    rooms.push(tiles);
  }

  const region = {
    index,
    name: REGION_NAMES[index],
    weather: WEATHERS[int(rng, 0, WEATHERS.length)],
    dark: index === 5,
    freezing: index === 6,
    grid,
    path,
    rooms,
    entrance: path[0],
    exit: path[path.length - 1],
    items: [],
    foes: [],
    goal: null,
    changed,
  };
  // Gear, clues and food wait in the rooms, off the corridor itself: the player must step
  // aside to take them, and a climber in a hurry can walk straight past.
  const roomTile = (n) => {
    const room = rooms[n];
    if (!room || room.length === 0) return null;
    const offPath = room.filter((t) => !seen.has(key(t.x, t.y)));
    if (offPath.length > 0) return offPath[Math.floor(offPath.length / 2)];
    return room[Math.floor(room.length / 2)];
  };

  // Gear waits in its region's room.
  for (const gear of Object.values(GEAR)) {
    if (gear.region - 1 !== index) continue;
    const tile = roomTile(0);
    if (tile) region.items.push({ id: `gear-${gear.id}`, x: tile.x, y: tile.y, kind: 'gear', gear: gear.id, glyph: gear.glyph });
  }
  // Food rations in a few rooms.
  if ([0, 2, 5].includes(index)) {
    const tile = roomTile(1) || roomTile(0);
    if (tile) region.items.push({ id: `food-${index}`, x: tile.x, y: tile.y, kind: 'food', glyph: 'f' });
  }
  // The true clue sits in region 2; decoys in regions 3, 5 and 7 name the wrong region.
  if (index === 1) {
    const tile = roomTile(1) || roomTile(0);
    if (tile) {
      region.items.push({
        id: 'clue-true', x: tile.x, y: tile.y, kind: 'clue', glyph: 'i', trueClue: true,
        text: `The ${quest.goalName} waits in REGION 9, ${REGION_NAMES[8]}.`,
      });
    }
  }
  if ([2, 4, 6].includes(index)) {
    const tile = roomTile(1) || roomTile(0);
    const wrong = [3, 5, 7][index % 3];
    if (tile) {
      region.items.push({
        id: `clue-decoy-${index}`, x: tile.x, y: tile.y, kind: 'clue', glyph: 'i', trueClue: false,
        text: `Seek the ${quest.goalName} in REGION ${wrong + 1}.`,
      });
    }
  }
  // The chasm (region 5) and the ice wall (region 8) cut the corridor itself.
  if (index === 4) {
    const at = Math.floor(path.length * 0.55);
    for (let i = 0; i < 2 && path[at + i]; i += 1) grid[path[at + i].y][path[at + i].x] = '~';
  }
  if (index === 7) {
    const at = Math.floor(path.length * 0.5);
    for (let i = 0; i < 2 && path[at + i]; i += 1) grid[path[at + i].y][path[at + i].x] = 'I';
  }
  // The quest goal stands near the east end of region 9.
  if (index === 8) {
    const at = path[Math.max(0, path.length - 4)];
    region.goal = { x: at.x, y: at.y, kind: quest.id, glyph: quest.goalGlyph, name: quest.goalName };
  }
  // Foes block the narrow corridor: one always, a second in the high regions, more when changed.
  const foeKinds = ['goat', 'crow', 'sprite'];
  const foeCount = index === 0 ? 1 : index < 4 ? 1 : changed ? 3 : 2;
  const spots = [0.45, 0.7, 0.3].slice(0, foeCount);
  for (const frac of spots) {
    const at = path[Math.floor(path.length * frac)];
    if (!at || region.foes.some((f) => f.x === at.x && f.y === at.y)) continue;
    const kind = index === 0 ? 'goat' : pick(rng, foeKinds);
    const base = FOES[kind];
    region.foes.push({
      x: at.x, y: at.y, kind, name: base.name, glyph: base.glyph,
      hp: base.hp + (changed ? 4 : 0), dmg: base.dmg + (changed ? 1 : 0), food: base.food,
    });
  }
  if (index === 8 && quest.id === 'beast') {
    const at = region.goal;
    region.foes.push({
      x: at.x, y: at.y, kind: 'beast', name: FOES.beast.name, glyph: 'B',
      hp: FOES.beast.hp, dmg: FOES.beast.dmg, food: 0, boss: true,
    });
  }
  grid[region.entrance.y][region.entrance.x] = '<';
  if (index < 8) grid[region.exit.y][region.exit.x] = '>';
  return region;
}

/**
 * Build a region, retrying with another salt until its gate truly gates: a side room must
 * never offer a way around the chasm (region 5, rope) or the ice wall (region 8, pick),
 * and the exit must always be reachable with the gear. Other regions just need a way through.
 */
function genRegion(seed, index, quest, changed) {
  for (let salt = 0; salt < 20; salt += 1) {
    const region = buildRegion(seed, index, quest, changed, salt);
    const through = (gear) => findPath(region, region.entrance, region.exit, true, gear);
    if (index === 4) {
      if (through(new Set()) === null && through(new Set(['rope'])) !== null) return region;
    } else if (index === 7) {
      if (through(new Set()) === null && through(new Set(['pick'])) !== null) return region;
    } else if (through(new Set()) !== null) {
      return region;
    }
  }
  return buildRegion(seed, index, quest, changed, 0);
}

/** Breadth-first path over walkable tiles; foe tiles count as walkable when `throughFoes`. */
export function findPath(region, from, to, throughFoes, gear, avoid) {
  const pass = (x, y) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return false;
    if (x === to.x && y === to.y) return true;
    if (avoid && avoid.has(key(x, y))) return false;
    const c = region.grid[y][x];
    if (c === '#') return false;
    // Ice yields to the pick and the chasm to the rope: the path goes through them,
    // and the move that steps on one breaks or crosses it.
    if (c === 'I' && !(gear && gear.has('pick'))) return false;
    if (c === '~' && !(gear && gear.has('rope'))) return false;
    return true;
  };
  const prev = new Map();
  const queue = [from];
  prev.set(key(from.x, from.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const out = [];
      let node = cur;
      while (node) {
        out.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return out;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = key(nx, ny);
      if (prev.has(k) || !pass(nx, ny)) continue;
      if (!throughFoes && region.foes.some((f) => f.x === nx && f.y === ny) && !(nx === to.x && ny === to.y)) continue;
      prev.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const quest = QUESTS[pick(rng, ['relic', 'curse', 'beast'])];
  const world = {
    seed,
    quest,
    regions: [],
    regionIdx: 0,
    player: {
      x: 0, y: 0, hp: PLAYER.hp, maxHp: PLAYER.hp,
      stamina: PLAYER.stamina, maxStamina: PLAYER.stamina,
      food: PLAYER.food, gear: new Set(),
    },
    turns: 0,
    log: [],
    encounter: null,
    banner: '',
    bannerTurns: 0,
    changed: false,
    questDone: false,
    dead: false,
    won: false,
    cause: '',
    visited: new Set([0]),
    clue: null,
    coldCounter: 0,
    collected: new Set(),
  };
  for (let i = 0; i < 9; i += 1) world.regions.push(genRegion(seed, i, quest, false));
  const first = world.regions[0];
  world.player.x = first.path[1].x;
  world.player.y = first.path[1].y;
  function region() {
    return world.regions[world.regionIdx];
  }
  function say(text) {
    world.log.push(text);
    if (world.log.length > 40) world.log.shift();
  }
  function tile(x, y) {
    return region().grid[y][x];
  }
  function foeAt(x, y) {
    return region().foes.find((f) => f.x === x && f.y === y) || null;
  }
  function itemAt(x, y) {
    return region().items.find((it) => it.x === x && it.y === y) || null;
  }
  function harm(amount, cause) {
    world.player.hp -= amount;
    world.cause = cause;
    if (world.player.hp <= 0) {
      world.player.hp = 0;
      world.dead = true;
    }
  }
  function setBanner(text) {
    world.banner = text;
    world.bannerTurns = 12;
  }

  /** Enter a region from the west (fromBelow false) or the east; regenerates it changed on the way back. */
  function enterRegion(index, fromEast) {
    world.regionIdx = index;
    const next = world.regions[index];
    if (world.changed && !next.changed && index < 8) {
      const fresh = genRegion(seed, index, quest, true);
      fresh.visited = next.visited;
      fresh.items = fresh.items.filter((it) => !world.collected.has(it.id));
      world.regions[index] = fresh;
      setBanner('THE PASS HAS CHANGED — rockfalls block the old trail; a new shortcut opened.');
      say('The pass has changed behind you: rockfalls, stronger foes, new weather.');
    }
    world.visited.add(index);
    const r = world.regions[index];
    r.visited = true;
    const spot = fromEast ? r.path[r.path.length - 2] : r.path[1];
    world.player.x = spot.x;
    world.player.y = spot.y;
    world.coldCounter = 0;
    say(`Region ${index + 1}/9 — ${r.name}. Weather: ${r.weather}.`);
  }

  /** The foes' turn: adjacent foes strike, near ones close in, far ones wander. */
  function foePhase() {
    if (world.dead || world.won) return;
    const r = region();
    for (const foe of [...r.foes]) {
      if (world.dead) break;
      const dist = Math.abs(foe.x - world.player.x) + Math.abs(foe.y - world.player.y);
      if (dist === 1) {
        // A foe that just traded blows in the encounter does not strike twice.
        if (foe.grace) {
          foe.grace = false;
          continue;
        }
        let dmg = foe.dmg;
        let cause = `slain by a ${foe.name}`;
        if (r.dark && !world.player.gear.has('lantern')) {
          dmg += 2;
          cause = `struck down in the dark by a ${foe.name}`;
        }
        harm(dmg, cause);
        say(`The ${foe.name} strikes you for ${dmg}.`);
        continue;
      }
      if (dist <= 8) {
        const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
          .filter((t) => {
            const c = r.grid[t.y] && r.grid[t.y][t.x];
            return (c === '.' || c === '<' || c === '>') && !foeAt(t.x, t.y)
              && !(t.x === world.player.x && t.y === world.player.y);
          })
          .sort((a, b) => (Math.abs(a.x - world.player.x) + Math.abs(a.y - world.player.y))
            - (Math.abs(b.x - world.player.x) + Math.abs(b.y - world.player.y)));
        if (options.length > 0) {
          foe.x = options[0].x;
          foe.y = options[0].y;
        }
      } else {
        const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
          .filter((t) => {
            const c = r.grid[t.y] && r.grid[t.y][t.x];
            return (c === '.' || c === '<' || c === '>') && !foeAt(t.x, t.y)
              && !(t.x === world.player.x && t.y === world.player.y);
          });
        if (options.length > 0) {
          const step = options[Math.floor(rng() * options.length)];
          foe.x = step.x;
          foe.y = step.y;
        }
      }
    }
    // The freezing pass bites every fourth turn without the warm cloak.
    const cur = region();
    if (cur.freezing && !world.player.gear.has('cloak')) {
      world.coldCounter += 1;
      if (world.coldCounter >= 4) {
        world.coldCounter = 0;
        harm(1, 'froze in the Freezing Pass');
        say('The cold bites. (-1 HP)');
      }
    }
    if (world.player.stamina < world.player.maxStamina) world.player.stamina += 1;
    if (world.bannerTurns > 0) world.bannerTurns -= 1;
  }

  function endTurn() {
    world.turns += 1;
    foePhase();
  }

  function completeQuest() {
    world.questDone = true;
    world.changed = true;
    setBanner('THE PASS HAS CHANGED — the way back is not the way up.');
    say(`QUEST DONE: ${quest.verb}. Now climb back down to the trailhead.`);
  }

  /** Step onto a tile's contents after moving: gear, food, clues, the goal, the exits. */
  function arrive() {
    const p = world.player;
    const r = region();
    const item = itemAt(p.x, p.y);
    if (item) {
      if (item.kind === 'gear') {
        world.player.gear.add(item.gear);
        world.collected.add(item.id);
        r.items = r.items.filter((it) => it !== item);
        say(`Found the ${GEAR[item.gear].name}! ${GEAR[item.gear].gate}.`);
      } else if (item.kind === 'food') {
        world.player.food += 1;
        world.collected.add(item.id);
        r.items = r.items.filter((it) => it !== item);
        say('Found a food ration. (+1 food)');
      } else if (item.kind === 'clue') {
        world.collected.add(item.id);
        r.items = r.items.filter((it) => it !== item);
        if (item.trueClue) {
          world.clue = { true: true, text: item.text };
          say(`TRUE CLUE: ${item.text}`);
        } else if (!world.clue || !world.clue.true) {
          world.clue = { true: false, text: item.text };
          say(`Inscription: "${item.text}" (untrusted — it may lie)`);
        } else {
          say('Another inscription — it contradicts the true one. You ignore it.');
        }
      }
    }
    if (r.goal && p.x === r.goal.x && p.y === r.goal.y && r.goal.kind !== 'beast') {
      if (r.goal.kind === 'relic') say('You lift the Sunken Relic from the snow. It hums, warm as a coal.');
      else say('You speak the old words. The Cursed Shrine cracks, and the curse lifts like fog.');
      r.goal = null;
      completeQuest();
      return;
    }
    const c = tile(p.x, p.y);
    if (c === '>') {
      if (world.regionIdx < 8) enterRegion(world.regionIdx + 1, false);
    } else if (c === '<') {
      if (world.regionIdx === 0) {
        if (world.questDone) {
          world.won = true;
          say('You reach the trailhead, quest done. The mountain lets you go.');
        } else {
          say('The trailhead. The mountain still calls — the quest lies ahead.');
        }
      } else {
        enterRegion(world.regionIdx - 1, true);
      }
    }
  }

  /** One keyboard move. Opens an encounter on a foe, blocks on gates, moves otherwise. */
  function move(dx, dy) {
    if (world.dead || world.won || world.encounter) return;
    const p = world.player;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (nx < 0 || nx >= W || ny < 0 || ny >= H) return;
    const foe = foeAt(nx, ny);
    if (foe) {
      world.encounter = { foe };
      say(`A ${foe.name} blocks the ledge! Choose: 1 fight, 2 slip past, 3 lure, 4 use gear.`);
      return;
    }
    const c = tile(nx, ny);
    if (c === '#') {
      say('Solid rock.');
      return;
    }
    if (c === '~' && !p.gear.has('rope')) {
      say('A chasm yawns below. You need the Rope to cross.');
      return;
    }
    if (c === 'I') {
      if (!p.gear.has('pick')) {
        say('An ice wall blocks the way. You need the Ice Pick.');
        return;
      }
      region().grid[ny][nx] = '.';
      say('Your pick shatters the ice wall.');
      endTurn();
      return;
    }
    p.x = nx;
    p.y = ny;
    endTurn();
    if (!world.dead) arrive();
  }

  /** Resolve the open encounter with choice 'fight' | 'slip' | 'lure' | 'gear'. */
  function resolveEncounter(choice) {
    const enc = world.encounter;
    if (!enc) return;
    const foe = enc.foe;
    const blocked = choiceBlocked(world.player, foe, choice);
    if (blocked) {
      say(`Cannot: ${blocked}.`);
      return;
    }
    const out = resolveChoice(rng, world.player, foe, choice);
    for (const line of out.lines) say(line);
    foe.grace = true;
    const r = region();
    if (out.foeDead) {
      r.foes = r.foes.filter((f) => f !== foe);
      if (foe.boss) completeQuest();
    } else if (out.foeFled) {
      const far = r.path.filter((t) => Math.abs(t.x - world.player.x) + Math.abs(t.y - world.player.y) >= 6);
      const spot = far.length > 0 ? far[Math.floor(rng() * far.length)] : null;
      if (spot) {
        foe.x = spot.x;
        foe.y = spot.y;
      } else {
        r.foes = r.foes.filter((f) => f !== foe);
      }
      if (foe.boss) completeQuest();
    } else if (out.slipped) {
      const px = world.player.x;
      const py = world.player.y;
      world.player.x = foe.x;
      world.player.y = foe.y;
      foe.x = px;
      foe.y = py;
    }
    world.encounter = null;
    endTurn();
    if (!world.dead && out.slipped) arrive();
  }

  /** Stand still for one turn: the foes still act. */
  function wait() {
    if (world.dead || world.won || world.encounter) return;
    say('You wait, listening to the mountain.');
    endTurn();
  }

  /** Eat one food ration: +6 HP, for a turn. */
  function eat() {
    if (world.dead || world.won || world.encounter) return;
    const p = world.player;
    if (p.food < 1) {
      say('No food left.');
      return;
    }
    if (p.hp >= p.maxHp) {
      say('Already at full health.');
      return;
    }
    p.food -= 1;
    p.hp = Math.min(p.maxHp, p.hp + 6);
    say('You eat a ration. (+6 HP)');
    endTurn();
  }

  /** A fresh run on the same seed: rebuild every region and every number in place. */
  function reset() {
    world.regions = [];
    for (let i = 0; i < 9; i += 1) world.regions.push(genRegion(seed, i, quest, false));
    world.regionIdx = 0;
    world.player = {
      x: 0, y: 0, hp: PLAYER.hp, maxHp: PLAYER.hp,
      stamina: PLAYER.stamina, maxStamina: PLAYER.stamina,
      food: PLAYER.food, gear: new Set(),
    };
    const start = world.regions[0];
    world.player.x = start.path[1].x;
    world.player.y = start.path[1].y;
    world.turns = 0;
    world.log = [];
    world.encounter = null;
    world.banner = '';
    world.bannerTurns = 0;
    world.changed = false;
    world.questDone = false;
    world.dead = false;
    world.won = false;
    world.cause = '';
    world.visited = new Set([0]);
    world.clue = null;
    world.coldCounter = 0;
    world.collected = new Set();
    say(`Seed ${seed}. Quest: ${quest.verb}. Nine regions stand between you and the summit.`);
    say('Find gear in the pass: rope, lantern, cloak, pick. An inscription in region 2 tells the truth.');
  }

  world.region = region;
  world.tile = tile;
  world.foeAt = foeAt;
  world.itemAt = itemAt;
  world.move = move;
  world.resolveEncounter = resolveEncounter;
  world.wait = wait;
  world.eat = eat;
  world.reset = reset;
  world.say = say;
  reset();
  return world;
}
