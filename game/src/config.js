// LEXIFALL — static configuration. No DOM, no network, pure data.
export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const BOARD = { x: 330, y: 56, cols: 7, rows: 9, tile: 62, gap: 8 };
// Board bottom = 56 + 9*62 + 8*8 = 678. Tile px = BOARD.x + col*(tile+gap),
// row y = BOARD.y + row*(tile+gap).

export const DANGER_ROW = 2;

export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

// English letter frequency, weighted for tile spawning.
export const LETTER_FREQ =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

export const MODES = [
  { id: 'tower', name: 'Tower', desc: 'Climb 10 floors. Clear each floor target before the tiles reach the top.' },
  { id: 'blitz', name: 'Blitz', desc: '90 seconds on the clock. Forge as many words as you can.' },
  { id: 'zen', name: 'Zen', desc: 'Endless and calm. No lives lost, theme rotates every 10 words.' },
];

export const FLOORS = [
  { target: 300, themeId: 'kitchen', fallSpeed: 1.2, spawnInterval: 1.6 },
  { target: 450, themeId: 'animals', fallSpeed: 1.4, spawnInterval: 1.5 },
  { target: 650, themeId: 'ocean', fallSpeed: 1.6, spawnInterval: 1.4 },
  { target: 850, themeId: 'space', fallSpeed: 1.9, spawnInterval: 1.3 },
  { target: 1100, themeId: 'music', fallSpeed: 2.1, spawnInterval: 1.2 },
  { target: 1350, themeId: 'sports', fallSpeed: 2.3, spawnInterval: 1.1 },
  { target: 1600, themeId: 'garden', fallSpeed: 2.6, spawnInterval: 1.0 },
  { target: 1900, themeId: 'weather', fallSpeed: 2.8, spawnInterval: 0.9 },
  { target: 2200, themeId: 'school', fallSpeed: 3.0, spawnInterval: 0.8 },
  { target: 2500, themeId: 'travel', fallSpeed: 3.2, spawnInterval: 0.7 },
];

export const RUNES = [
  { id: 'wild', name: 'Wild Tile', desc: 'Drops a ★ tile that counts as any letter' },
  { id: 'shuffle', name: 'Shuffle', desc: 'Reassigns the letter on every tile' },
  { id: 'freeze', name: 'Freeze', desc: 'Pauses new tile spawns for 8 seconds' },
  { id: 'clear', name: 'Clear Column', desc: 'Removes every tile in the tallest column' },
];

export const RUNE_ORDER = ['wild', 'shuffle', 'freeze', 'clear'];

export const PALETTES = [
  {
    name: 'Classic', stars: 0,
    colors: {
      bg: '#1b1f2a', board: '#262c3d', boardLine: '#3a435e', tile: '#e8e4d8',
      tileText: '#232838', gold: '#f5b942', accent: '#6ec6ff', danger: '#ff5a5a',
      panel: '#222839', text: '#f2f0e9', muted: '#9aa3b5',
    },
  },
  {
    name: 'Forest', stars: 5,
    colors: {
      bg: '#16241a', board: '#1f3325', boardLine: '#3c5a44', tile: '#e9f0df',
      tileText: '#1d2b1f', gold: '#f5b942', accent: '#7fd08a', danger: '#ff6b5e',
      panel: '#1b2d20', text: '#eef4e8', muted: '#93a894',
    },
  },
  {
    name: 'Sunset', stars: 12,
    colors: {
      bg: '#2a1a24', board: '#3a2432', boardLine: '#5e3a4e', tile: '#ffeedd',
      tileText: '#33202a', gold: '#ffc53d', accent: '#ff9e6b', danger: '#ff4d6d',
      panel: '#33202e', text: '#fff1e6', muted: '#b99aa8',
    },
  },
  {
    name: 'Midnight', stars: 20,
    colors: {
      bg: '#0d1026', board: '#171b38', boardLine: '#2c3468', tile: '#dfe6ff',
      tileText: '#14173a', gold: '#ffd94d', accent: '#9d8cff', danger: '#ff5a7a',
      panel: '#12152e', text: '#e8ebff', muted: '#8d94c4',
    },
  },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const META_KEY = 'lexifall.meta.v1';
