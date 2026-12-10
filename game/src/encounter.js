// The foes of the pass and the four-way tactical choice an ordinary encounter offers.
// Bumping a foe does not fight it at once: the game stops and asks what to do, and each answer
// costs something different, so the same goat can end four different ways.
//
//   1 FIGHT      — you trade blows; the foe may drop food. Costs HP.
//   2 SLIP PAST  — costs 3 stamina, risks a fall (HP) if the ledge betrays you.
//   3 LURE       — needs 1 food ration; the foe wanders off hungry. Costs the ration.
//   4 USE GEAR   — the right gear masters the foe at once (lantern dazzles a crow, rope
//                  snares a goat, pick shatters a rock sprite). Needs that gear in hand.
//
// Nothing here touches the grid: resolveChoice answers with what happened, and world.js
// moves the pieces. Every roll goes through the seeded random, so a shot replays the same.

export const FOES = {
  goat: { kind: 'goat', name: 'Mountain Goat', glyph: 'g', hp: 8, dmg: 2, food: 1 },
  crow: { kind: 'crow', name: 'Cliff Crow', glyph: 'v', hp: 6, dmg: 2, food: 1 },
  sprite: { kind: 'sprite', name: 'Rock Sprite', glyph: 's', hp: 10, dmg: 3, food: 0 },
  beast: { kind: 'beast', name: 'The Beast of the Summit', glyph: 'B', hp: 18, dmg: 5, food: 0 },
};

/** The gear that masters each foe, where one exists. */
export const GEAR_USE = { goat: 'rope', crow: 'lantern', sprite: 'pick', beast: 'lantern' };

export const CHOICES = [
  { key: '1', id: 'fight', label: 'FIGHT it' },
  { key: '2', id: 'slip', label: 'SLIP PAST (3 stamina)' },
  { key: '3', id: 'lure', label: 'LURE it with food' },
  { key: '4', id: 'gear', label: 'USE GEAR on it' },
];

/** Why a choice is unavailable right now, or null when it can be taken. */
export function choiceBlocked(player, foe, choice) {
  if (choice === 'slip' && player.stamina < 3) return 'needs 3 stamina';
  if (choice === 'lure' && player.food < 1) return 'needs 1 food ration';
  if (choice === 'gear') {
    const gear = GEAR_USE[foe.kind];
    if (!gear) return 'no gear masters it';
    if (!player.gear.has(gear)) return `needs the ${gear}`;
  }
  return null;
}

/**
 * Resolve one choice against `foe`. Returns what happened: lines for the log, whether the
 * foe is dead or fled, whether a slip got the player past, and the HP the player lost.
 * `player` carries hp, stamina, food and gear; it is changed in place.
 */
export function resolveChoice(random, player, foe, choice) {
  const lines = [];
  const out = { lines, foeDead: false, foeFled: false, slipped: false, fell: false };
  if (choice === 'fight') {
    const hit = 4 + Math.floor(random() * 3);
    foe.hp -= hit;
    lines.push(`You strike the ${foe.name} for ${hit}.`);
    if (foe.hp <= 0) {
      out.foeDead = true;
      lines.push(`The ${foe.name} falls.`);
      if (foe.food > 0) {
        player.food += foe.food;
        lines.push(`It drops ${foe.food} food ration${foe.food > 1 ? 's' : ''}.`);
      }
      return out;
    }
    const hurt = foe.dmg + Math.floor(random() * 2);
    player.hp -= hurt;
    lines.push(`It hits back for ${hurt}.`);
    return out;
  }
  if (choice === 'slip') {
    player.stamina -= 3;
    const odds = foe.kind === 'beast' ? 0.5 : 0.75;
    if (random() < odds) {
      out.slipped = true;
      lines.push(`You slip past the ${foe.name}, quiet as snowfall.`);
    } else {
      const hurt = 2 + Math.floor(random() * 3);
      player.hp -= hurt;
      out.fell = true;
      lines.push(`Your foot slips! You fall and take ${hurt} damage.`);
    }
    return out;
  }
  if (choice === 'lure') {
    player.food -= 1;
    out.foeFled = true;
    lines.push(`You toss a ration aside. The ${foe.name} wanders off after it.`);
    return out;
  }
  // gear
  const gear = GEAR_USE[foe.kind];
  if (gear === 'lantern') {
    out.foeFled = true;
    lines.push(`Your lantern flares. The ${foe.name} shrieks and flees the light.`);
  } else if (gear === 'rope') {
    out.foeDead = true;
    lines.push(`Your rope snares the ${foe.name}. It struggles, then stills.`);
    if (foe.food > 0) {
      player.food += foe.food;
      lines.push(`It drops ${foe.food} food ration${foe.food > 1 ? 's' : ''}.`);
    }
  } else if (gear === 'pick') {
    out.foeDead = true;
    lines.push(`Your pick strikes true. The ${foe.name} shatters into pebbles.`);
  }
  return out;
}
