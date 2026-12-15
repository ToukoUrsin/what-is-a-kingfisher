// rules.js — the whole game logic, pure (no DOM). Shared by the game and tools/solver.mjs.
// Words in the valley: words dropped from the Oxford Junior Dictionary (see data.js for sources).
// Words the town asks for: words added to it.

// Who depends on whom (a simplification of real ecology; see data.js NEEDS_WHY).
// A word dies when ALL the words it needs are dead.
export const NEEDS = {
  CATKIN: ['HAZEL', 'WILLOW'],
  NECTAR: ['BLUEBELL', 'BUTTERCUP', 'COWSLIP', 'DANDELION', 'HEATHER', 'CLOVER', 'VIOLET', 'BLACKBERRY'],
  HERON: ['MINNOW', 'NEWT'],
  KINGFISHER: ['MINNOW', 'NEWT'],
  OTTER: ['MINNOW', 'NEWT'],
  ADDER: ['HEATHER', 'PASTURE'],
  LARK: ['PASTURE'],
  MISTLETOE: ['ASH', 'WILLOW', 'HAZEL', 'SYCAMORE', 'BEECH'],
  WREN: ['IVY', 'BLACKBERRY', 'FERN'],
};

export function letterCount(s) { const c = {}; for (const ch of s) if (/[A-Z]/.test(ch)) c[ch] = (c[ch] || 0) + 1; return c; }

// Given the set of dead words (by name) and the valley list, return the closure: all words that die
// because everything they need is dead.
export function starve(valley, dead) {
  const d = new Set(dead); let changed = true;
  while (changed) {
    changed = false;
    for (const w of valley) {
      if (d.has(w)) continue;
      const needs = (NEEDS[w] || []).filter(x => valley.includes(x));
      if (needs.length && needs.every(x => d.has(x))) { d.add(w); changed = true; }
    }
  }
  return d;
}

// Fresh game state.
export function newState(valley) {
  return {
    valley: [...valley],
    alive: new Set(valley),
    // spare letters lying in the valley from dead words: letter -> count
    spare: {},
    lost: [],          // words in the order they died: {word, request, cause: 'taken'|'starved', by}
    request: 0,
  };
}

// What killing one more living word would do: the words that die (the word itself + starved).
export function wouldDie(state, word) {
  if (!state.alive.has(word)) return [];
  const deadNow = new Set(state.valley.filter(w => !state.alive.has(w)));
  deadNow.add(word);
  const after = starve(state.valley, deadNow);
  return state.valley.filter(w => state.alive.has(w) && after.has(w));
}

// Take a letter from a word. If the word is alive it dies (and whatever starves);
// all its letters become spare except the one taken. If it is already dead, the letter is taken from spare.
// Returns {ok, died:[...]}
export function take(state, word, letter, reqIndex) {
  if (state.alive.has(word)) {
    const died = wouldDie(state, word);
    for (const w of died) {
      state.alive.delete(w);
      for (const [ch, n] of Object.entries(letterCount(w))) state.spare[ch] = (state.spare[ch] || 0) + n;
      state.lost.push({ word: w, request: reqIndex, cause: w === word ? 'taken' : 'starved', by: w === word ? null : word });
    }
    state.spare[letter]--;
    return { ok: true, died };
  }
  if ((state.spare[letter] || 0) > 0) { state.spare[letter]--; return { ok: true, died: [] }; }
  return { ok: false, died: [] };
}
