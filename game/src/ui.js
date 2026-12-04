// LEXIFALL — ui.js
// Static UI content: screen ids, how-to copy, achievement display data,
// rune glyphs and mode blurbs. No DOM, no imports — safe to import anywhere.

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_VAULT = 'vault';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FLOORCLEAR = 'floorclear';
export const SCREEN_OVER = 'over';

export const MODE_BLURBS = {
  tower: 'Climb 10 floors — clear each target.',
  blitz: '90 seconds. Forge fast, score big.',
  zen: 'No timer, no lives. Just you and the letters.',
};

export const HOWTO_LINES = [
  {
    head: 'THE GOAL',
    body: 'Letters fall and stack in 7 columns. Spell words to forge them away before the pile climbs past the red DANGER LINE.',
  },
  {
    head: 'THE CHAIN RULE',
    body: 'Your first word can start with any letter. After that, every new word MUST start with the last letter of the word you just forged. CAT → TIGER → RAIN → NEST… The letter you need falls more often, so a chain never stalls.',
  },
  {
    head: 'HOW TO SPELL',
    body: 'Click tiles in order, or just type the letters. ENTER forges the word. BACKSPACE undoes one letter. Click a selected tile to deselect it.',
  },
  {
    head: 'FORGE METER',
    body: 'Forging words fills the FORGE meter. A full meter supercharges your next forge — save it for when the pile gets tall.',
  },
  {
    head: 'RUNES  (keys 1–4)',
    body: 'Earn runes by forging words, then press 1–4 or click a lit rune to use one. ★ WILD · ⇄ SHUFFLE · ❄ FREEZE · ✕ CLEAR.',
  },
  {
    head: 'DANGER LINE & LIVES',
    body: 'If tiles stack above the red DANGER LINE you lose a life. Lose all your lives and the run ends. In Blitz the 90-second clock ends the run instead.',
  },
  {
    head: 'FLOOR THEMES',
    body: 'Each Tower floor has a theme, like KITCHEN or SPACE. Theme words score DOUBLE — watch the theme banner for examples.',
  },
  {
    head: 'CONTROLS',
    body: 'Mouse / type letters · ENTER forge · BACKSPACE undo · 1–4 runes · P pause · M mute · H how to play · SPACE start.',
  },
];

// Display data for the 12 achievements. Ids MUST match world.js ACHIEVEMENTS.
export const ACHIEVEMENTS = [
  { id: 'first-word', name: 'First Forge', desc: 'Forge your first word.' },
  { id: 'chain-5', name: 'Chain Reaction', desc: 'Reach a chain of 5 words.' },
  { id: 'chain-10', name: 'Unstoppable', desc: 'Reach a chain of 10 words.' },
  { id: 'long-7', name: 'Wordsmith', desc: 'Forge a 7+ letter word.' },
  { id: 'theme-5', name: 'On Theme', desc: 'Forge 5 theme words in one run.' },
  { id: 'floor-5', name: 'Halfway Up', desc: 'Clear floor 5 in Tower.' },
  { id: 'tower-win', name: 'Tower Toppler', desc: 'Complete all 10 Tower floors.' },
  { id: 'blitz-1500', name: 'Blitz Boss', desc: 'Score 1,500+ in a Blitz run.' },
  { id: 'zen-30', name: 'Zen Master', desc: 'Forge 30 words in a Zen run.' },
  { id: 'rune-master', name: 'Rune Master', desc: 'Use 10 runes in total.' },
  { id: 'thousand', name: 'Four Figures', desc: 'Score 1,000+ in one run.' },
  { id: 'collector', name: 'Palette Collector', desc: 'Unlock every palette in the Vault.' },
];

// Rune kind -> text glyph (drawn as text, system-font safe).
export const RUNE_ICONS = {
  wild: '★',
  shuffle: '⇄',
  freeze: '❄',
  clear: '✕',
};

export const RUNE_NAMES = {
  wild: 'WILD',
  shuffle: 'SHUFFLE',
  freeze: 'FREEZE',
  clear: 'CLEAR',
};
