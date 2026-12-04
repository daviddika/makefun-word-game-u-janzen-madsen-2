// LEXIFALL dictionary: word lookup, theme lookup, letter values, weighted letters.
import { WORDS_PACKED } from './words.js';
import { PACKS } from './packs.js';
import { LETTER_VALUES, LETTER_FREQ } from './config.js';

export function buildDictionary() {
  const packed = Array.isArray(WORDS_PACKED) ? WORDS_PACKED.join(' ') : WORDS_PACKED;
  const set = new Set(packed.split(' ').filter(Boolean));

  // Theme-pack words are valid words too (they should already be in the set,
  // but adding them guarantees theme words always validate).
  const themeMap = new Map();
  for (const pack of PACKS) {
    for (const w of pack.words) {
      const word = w.toLowerCase();
      set.add(word);
      if (!themeMap.has(word)) themeMap.set(word, pack.id);
    }
  }

  function isWord(w) {
    if (!w || typeof w !== 'string') return false;
    return set.has(w.toLowerCase());
  }

  function themeOf(w) {
    if (!w || typeof w !== 'string') return null;
    return themeMap.get(w.toLowerCase()) || null;
  }

  function letterValue(ch) {
    if (ch === '★') return 0;
    return LETTER_VALUES[String(ch).toUpperCase()] ?? 1;
  }

  function randomLetter(random) {
    const idx = Math.floor(random() * LETTER_FREQ.length);
    return LETTER_FREQ[idx];
  }

  // Given a word containing one '★', try all 26 letters and return the
  // resolved real word, or null if no substitution makes a real word.
  function resolveWild(word) {
    const w = String(word).toLowerCase();
    const at = w.indexOf('★');
    if (at === -1) return isWord(w) ? w : null;
    for (let i = 0; i < 26; i++) {
      const ch = String.fromCharCode(97 + i);
      const cand = w.slice(0, at) + ch + w.slice(at + 1);
      if (!cand.includes('★') && isWord(cand)) return cand;
    }
    return null;
  }

  return { isWord, themeOf, letterValue, randomLetter, resolveWild };
}
