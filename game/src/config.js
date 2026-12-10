// Every tuning number, name and colour in one place. The playfield is a fixed 1280x800
// logical area; the renderer scales it to the window, so no rule below depends on the screen.
// The pass is nine regions in a line, region 1 low in the meadow, region 9 at the summit.

export const FIELD = { width: 1280, height: 800 };
export const GRID = { width: 36, height: 18 };

/** One keyboard move is one turn; foes act after the player. */
export const PLAYER = { hp: 20, stamina: 10, food: 1 };

export const REGION_NAMES = [
  'Low Meadow',
  'Goat Trail',
  'Lantern Hollow',
  'Cloakwind Shelf',
  'The Chasm',
  'The Dark Gallery',
  'The Freezing Pass',
  'The Ice Wall',
  'The Summit Shrine',
];

export const WEATHERS = ['clear', 'wind', 'snow', 'storm'];

/** Gear found in the pass. `gate` names the region it opens; `foe` names the foe it masters. */
export const GEAR = {
  rope: { id: 'rope', name: 'Rope', glyph: 'R', region: 2, gate: 'Cross the chasm (region 5)', foe: 'goat' },
  lantern: { id: 'lantern', name: 'Lantern', glyph: 'L', region: 3, gate: 'Light the dark gallery (region 6)', foe: 'crow' },
  cloak: { id: 'cloak', name: 'Warm Cloak', glyph: 'W', region: 4, gate: 'Survive the freezing pass (region 7)', foe: null },
  pick: { id: 'pick', name: 'Ice Pick', glyph: 'P', region: 7, gate: 'Break the ice wall (region 8)', foe: 'sprite' },
};

export const QUESTS = {
  relic: { id: 'relic', verb: 'RECOVER THE RELIC', goalGlyph: '\u2666', goalName: 'Sunken Relic' },
  curse: { id: 'curse', verb: 'BREAK THE CURSE', goalGlyph: '\u2620', goalName: 'Cursed Shrine' },
  beast: { id: 'beast', verb: 'DRIVE OUT THE BEAST', goalGlyph: 'B', goalName: 'The Beast of the Summit' },
};

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#171b26',
  panelLine: '#2a3040',
  text: '#e8e4d8',
  muted: '#9aa3b2',
  dim: '#5c6474',
  accent: '#f2c94c',
  danger: '#e5534b',
  good: '#7dc383',
  cold: '#7fc4e8',
  dark: '#3a2f4a',
  mapFloor: '#232936',
  mapWall: '#4a5468',
  mapChasm: '#101820',
  mapIce: '#9fd8ef',
  player: '#ffd75e',
  goat: '#d8b98a',
  crow: '#b9a7e6',
  sprite: '#8fd0c0',
  beast: '#ff7a6b',
  banner: '#ffb454',
};

export const FONT = '"Menlo", "Consolas", "DejaVu Sans Mono", monospace';
