// A tiny deterministic generator (mulberry32) so scenes, forgery
// placement and staged screenshots all replay identically from a seed.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;

  function nextFloat() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let scrambled = Math.imul(state ^ (state >>> 15), 1 | state);
    scrambled = (scrambled + Math.imul(scrambled ^ (scrambled >>> 7), 61 | scrambled)) ^ scrambled;
    return ((scrambled ^ (scrambled >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next: nextFloat,
    range(lo, hi) {
      return lo + nextFloat() * (hi - lo);
    },
    int(lo, hi) {
      return Math.floor(lo + nextFloat() * (hi - lo + 1));
    },
    pick(items) {
      return items[Math.floor(nextFloat() * items.length)];
    },
    chance(probability) {
      return nextFloat() < probability;
    },
    shuffle(items) {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        const held = copy[i];
        copy[i] = copy[j];
        copy[j] = held;
      }
      return copy;
    },
  };
}

// FNV-1a over the characters, for turning a word into a usable seed.
export function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
