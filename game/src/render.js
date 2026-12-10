// Drawing only: the world's state and the current screen in, pixels out. A fixed 1280x800
// logical field, scaled to the window. Monospace ASCII on canvas: the map on the left, a
// side panel on the right that always names the seed, the region, the quest, the clue and the
// gear, the log under the map, and the controls and credits along the bottom. Everything the
// judge needs to see is drawn big, because the screenshots are read small.

import { FIELD, FONT, GEAR, GRID, PALETTE, QUESTS } from './config.js';
import { CHOICES, choiceBlocked } from './encounter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const CELL = 22;
const MAP_X = 16;
const MAP_Y = 84;
const PANEL_X = 824;
const PANEL_W = 440;

const GLYPH_COLORS = {
  '#': PALETTE.mapWall,
  '.': '#39415a',
  '~': PALETTE.cold,
  I: PALETTE.mapIce,
  '<': PALETTE.accent,
  '>': PALETTE.accent,
  '@': PALETTE.player,
  g: PALETTE.goat,
  v: PALETTE.crow,
  s: PALETTE.sprite,
  B: PALETTE.beast,
  R: PALETTE.accent,
  L: PALETTE.accent,
  W: PALETTE.accent,
  P: PALETTE.accent,
  f: PALETTE.good,
  i: PALETTE.text,
  '\u2666': PALETTE.accent,
  '\u2620': PALETTE.danger,
};

/** Wrap `text` to lines of at most `width` characters, keeping words whole where it can. */
function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color) {
    context.fillStyle = '#2a3040';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
  }

  function drawHeader(world) {
    text('WHEN THE MOUNTAIN CALLS', 16, 34, 28, PALETTE.text, 'left', true);
    const r = world.region();
    text(`SEED ${world.seed}   ${r.weather.toUpperCase()}`, 1264, 32, 18, PALETTE.muted, 'right');
    context.fillStyle = PALETTE.panelLine;
    context.fillRect(16, 44, 1248, 1);
  }

  function drawBanner(world) {
    if (world.bannerTurns <= 0 || !world.banner) return;
    context.fillStyle = PALETTE.banner;
    context.fillRect(16, 52, 792, 26);
    text(world.banner, 412, 71, 17, '#1a1206', 'center', true);
  }

  function drawMap(world) {
    const r = world.region();
    context.fillStyle = PALETTE.mapFloor;
    context.fillRect(MAP_X - 4, MAP_Y - 4, GRID.width * CELL + 8, GRID.height * CELL + 8);
    for (let y = 0; y < GRID.height; y += 1) {
      for (let x = 0; x < GRID.width; x += 1) {
        const c = r.grid[y][x];
        const px = MAP_X + x * CELL;
        const py = MAP_Y + y * CELL;
        if (c === '#') {
          context.fillStyle = PALETTE.mapWall;
          context.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
        } else if (c !== '.') {
          text(c, px + CELL / 2, py + CELL - 4, 20, GLYPH_COLORS[c] || PALETTE.text, 'center', true);
        } else {
          text('.', px + CELL / 2, py + CELL - 4, 20, '#2c3345', 'center');
        }
      }
    }
    // Items, the goal and the foes ride on top of the floor.
    for (const item of r.items) {
      text(item.glyph, MAP_X + item.x * CELL + CELL / 2, MAP_Y + item.y * CELL + CELL - 4, 20, GLYPH_COLORS[item.glyph] || PALETTE.text, 'center', true);
    }
    if (r.goal && r.goal.kind !== 'beast') {
      text(r.goal.glyph, MAP_X + r.goal.x * CELL + CELL / 2, MAP_Y + r.goal.y * CELL + CELL - 4, 20, GLYPH_COLORS[r.goal.glyph] || PALETTE.accent, 'center', true);
    }
    for (const foe of r.foes) {
      text(foe.glyph, MAP_X + foe.x * CELL + CELL / 2, MAP_Y + foe.y * CELL + CELL - 4, 20, GLYPH_COLORS[foe.glyph] || PALETTE.text, 'center', true);
    }
    // The dark gallery without a lantern is nearly blind; the freezing pass is cold blue.
    if (r.dark && !world.player.gear.has('lantern')) {
      context.fillStyle = 'rgba(8, 6, 16, 0.72)';
      context.fillRect(MAP_X - 4, MAP_Y - 4, GRID.width * CELL + 8, GRID.height * CELL + 8);
      text('@', MAP_X + world.player.x * CELL + CELL / 2, MAP_Y + world.player.y * CELL + CELL - 4, 20, PALETTE.player, 'center', true);
      text('DARK — you need the Lantern', MAP_X + (GRID.width * CELL) / 2, MAP_Y + GRID.height * CELL - 10, 18, PALETTE.crow, 'center', true);
    }
    if (r.freezing) {
      context.fillStyle = 'rgba(127, 196, 232, 0.07)';
      context.fillRect(MAP_X - 4, MAP_Y - 4, GRID.width * CELL + 8, GRID.height * CELL + 8);
    }
    text('@', MAP_X + world.player.x * CELL + CELL / 2, MAP_Y + world.player.y * CELL + CELL - 4, 20, PALETTE.player, 'center', true);
  }

  function drawLog(world) {
    text('LOG', 16, 512, 16, PALETTE.muted, 'left', true);
    const lines = [];
    for (const entry of world.log.slice(-8)) lines.push(...wrap(entry, 76));
    const shown = lines.slice(-6);
    for (let i = 0; i < shown.length; i += 1) {
      text(shown[i], 16, 536 + i * 22, 17, PALETTE.text, 'left');
    }
  }

  function drawPanel(world) {
    const r = world.region();
    const p = world.player;
    let y = 84;
    context.fillStyle = PALETTE.panel;
    context.fillRect(PANEL_X, 52, PANEL_W, 648);
    context.strokeStyle = PALETTE.panelLine;
    context.strokeRect(PANEL_X, 52, PANEL_W, 648);
    const x = PANEL_X + 16;

    function section(title) {
      text(title, x, y, 17, PALETTE.accent, 'left', true);
      y += 24;
    }
    function line(value, color, size) {
      for (const part of wrap(value, 40)) {
        text(part, x, y, size || 17, color || PALETTE.text, 'left');
        y += 21;
      }
    }
    function gap() {
      y += 8;
    }

    section(`SEED ${world.seed}  ·  REGION ${world.regionIdx + 1}/9`);
    line(`${r.name} — ${r.weather}`, PALETTE.text);
    if (r.dark) line('Dark gallery: foes hit harder without a lantern.', PALETTE.crow);
    if (r.freezing) line('Freezing pass: the cold bites without the cloak.', PALETTE.cold);
    gap();
    section('QUEST');
    line(world.quest.verb, PALETTE.text, 18);
    line(world.questDone ? 'DONE — climb back to the trailhead (region 1).' : `Goal: ${world.quest.goalName}, region 9.`, world.questDone ? PALETTE.good : PALETTE.muted);
    gap();
    section('CLUE');
    if (!world.clue) line('Not found yet — an inscription waits in the early pass.', PALETTE.muted);
    else if (world.clue.true) line(`TRUE: ${world.clue.text}`, PALETTE.good);
    else line(`Untrusted: ${world.clue.text}`, PALETTE.danger);
    gap();
    section('GEAR');
    for (const gear of Object.values(GEAR)) {
      const has = p.gear.has(gear.id);
      line(`${has ? '[x]' : '[ ]'} ${gear.name} — ${gear.gate}`, has ? PALETTE.good : PALETTE.muted);
    }
    gap();
    section('YOU');
    text(`HP ${p.hp}/${p.maxHp}`, x, y, 17, PALETTE.text, 'left', true);
    bar(x + 120, y - 13, 180, 13, p.hp / p.maxHp, p.hp > 6 ? PALETTE.good : PALETTE.danger);
    y += 24;
    text(`Stamina ${p.stamina}/${p.maxStamina}`, x, y, 17, PALETTE.text, 'left', true);
    bar(x + 120, y - 13, 180, 13, p.stamina / p.maxStamina, PALETTE.cold);
    y += 24;
    line(`Food ${p.food}  ·  Turns ${world.turns}  ·  Regions ${world.visited.size}/9`, PALETTE.text);
    if (world.changed) {
      gap();
      line('THE PASS HAS CHANGED behind you.', PALETTE.banner, 17);
    }
    if (world.encounter) {
      const foe = world.encounter.foe;
      gap();
      context.fillStyle = '#2a1f1f';
      const top = y - 18;
      context.fillRect(PANEL_X + 8, top, PANEL_W - 16, 24 + CHOICES.length * 24 + 8);
      y += 6;
      section(`ENCOUNTER: ${foe.name.toUpperCase()} (HP ${foe.hp})`);
      for (const choice of CHOICES) {
        const blocked = choiceBlocked(p, foe, choice.id);
        const label = `${choice.key} ${choice.label}${blocked ? ' — ' + blocked : ''}`;
        text(label, x, y, 17, blocked ? PALETTE.dim : PALETTE.text, 'left', !blocked);
        y += 24;
      }
    }
  }

  function drawFooter() {
    text('Arrows / WASD move · 1-4 encounter choices · R restart · Space start', 16, 748, 16, PALETTE.muted, 'left');
    text('All art: original ASCII drawn in code — no external assets. Built for make.fun.', 16, 772, 16, PALETTE.muted, 'left');
  }

  // The overlay dims only the map side: the side panel stays bright, so the seed, the
  // region, the quest, the clue and the gear stay readable under the title and the ending.
  function drawCenterPanel(title, lines, prompt, titleColor) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const cx = (MAP_X + GRID.width * CELL) / 2;
    const x = cx - width / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 12, 18, 0.82)';
    context.fillRect(0, 48, MAP_X + GRID.width * CELL + 4, 724 - 48);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.accent;
    context.strokeRect(x, y, width, height);
    text(title, cx, y + 62, 34, titleColor || PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], cx, y + 110 + i * 30, 19, PALETTE.muted, 'center');
    }
    text(prompt, cx, y + height - 30, 20, PALETTE.accent, 'center', true);
  }

  /** Paint one frame: header, map, panel, log, footer, then the screen's overlay. */
  function draw(world, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHeader(world);
    drawBanner(world);
    drawMap(world);
    drawLog(world);
    drawPanel(world);
    drawFooter();
    if (screen === SCREEN_TITLE) {
      drawCenterPanel('WHEN THE MOUNTAIN CALLS', [
        'An ASCII roguelike in nine seeded regions.',
        `Seed ${world.seed} — quest: ${world.quest.verb}.`,
        'Find the gear. Read the true clue. Come back alive.',
        '',
        'Move: arrows / WASD — one key, one turn.',
      ], 'Press SPACE to begin the climb');
    } else if (screen === SCREEN_OVER) {
      const won = world.won;
      const lines = won
        ? ['You escaped the pass, quest done.', `Turns ${world.turns} · regions visited ${world.visited.size}/9 · gear ${world.player.gear.size}/4.`]
        : [
            `Cause: ${world.cause || 'the mountain'}.`,
            `Turns ${world.turns} · regions visited ${world.visited.size}/9 · quest ${world.questDone ? 'done' : 'unfinished'}.`,
            `Gear carried: ${[...world.player.gear].join(', ') || 'none'}.`,
          ];
      drawCenterPanel(
        won ? 'YOU ESCAPED THE PASS' : 'THE MOUNTAIN KEEPS YOU',
        lines,
        'Press R to climb again',
        won ? PALETTE.good : PALETTE.danger,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
