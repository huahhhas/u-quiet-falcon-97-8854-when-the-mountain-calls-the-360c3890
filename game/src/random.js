// A small seeded random number generator (mulberry32): the same seed gives the same pass,
// the same quest, the same clues and the same fights, which is what makes the screenshot
// scenes repeatable. `seed` comes from ?seed=, or 1 when the page is opened plain.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Whole number in [min, max). */
export function int(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** One element of `list`, by the seeded roll. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** Fisher-Yates shuffle of a copy, driven by the seeded roll. */
export function shuffle(random, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
