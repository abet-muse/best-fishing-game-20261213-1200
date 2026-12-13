// A small seeded random number generator (mulberry32): the same seed gives the same lake,
// which is what makes the screenshot scenes repeatable and the day fair.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick from a weighted table: entries carry a `rarity` weight, higher is more common. */
export function pickWeighted(random, entries) {
  let total = 0;
  for (const entry of entries) total += entry.rarity;
  let roll = random() * total;
  for (const entry of entries) {
    roll -= entry.rarity;
    if (roll <= 0) return entry;
  }
  return entries[entries.length - 1];
}
