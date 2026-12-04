// LEXIFALL — render.js
// Canvas 2D renderer for the 1280x720 logical field. Scales (letterboxed,
// devicePixelRatio aware) to fit the window. All button rects live in one
// place (L + layout()) so draw() and buttonsFor() can never drift apart.
//
// Screens: 'title' | 'howto' | 'vault' | 'play' | 'paused' |
//            'floorclear' | 'over'
// draw(state, screen, ui) — ui is a pass-through object ({howtoTab?, vaultTab?}).

import { FIELD, BOARD, DANGER_ROW, PALETTES, FONT, FLOORS, MODES } from './config.js';
import {
  SCREEN_TITLE,
  SCREEN_HOWTO,
  SCREEN_VAULT,
  SCREEN_PLAY,
  SCREEN_PAUSED,
  SCREEN_FLOORCLEAR,
  SCREEN_OVER,
  ACHIEVEMENTS,
  RUNE_ICONS,
  RUNE_NAMES,
  MODE_BLURBS,
  HOWTO_LINES,
} from './ui.js';

export {
  SCREEN_TITLE,
  SCREEN_HOWTO,
  SCREEN_VAULT,
  SCREEN_PLAY,
  SCREEN_PAUSED,
  SCREEN_FLOORCLEAR,
  SCREEN_OVER,
};

const W = FIELD.width;
const H = FIELD.height;
const TILE_P = BOARD.tile + BOARD.gap;
const BOARD_W = BOARD.cols * BOARD.tile + (BOARD.cols - 1) * BOARD.gap;
const BOARD_H = BOARD.rows * BOARD.tile + (BOARD.rows - 1) * BOARD.gap;
const BOARD_BOTTOM = BOARD.y + BOARD_H;

const FAMILY =
  typeof FONT === 'string'
    ? FONT
    : (FONT && FONT.family) || 'system-ui, "Segoe UI", Arial, sans-serif';

const DEFAULT_PALETTE = {
  name: 'Classic',
  stars: 0,
  bg: '#14102a',
  board: '#1e1840',
  boardLine: '#3a2f6b',
  tile: '#f4ead8',
  tileText: '#241a12',
  gold: '#ffc93c',
  accent: '#38e1c6',
  danger: '#ff4d5e',
  panel: '#221c48',
  text: '#f5f1e6',
  muted: '#9a93b8',
};

// ---------------------------------------------------------------------------
// Single source of truth for every clickable rect (draw uses these too).
// ---------------------------------------------------------------------------
const L = {
  spellBar: { x: BOARD.x, y: 6, w: BOARD_W, h: 46 },
  forge: { x: 570, y: 11, w: 98, h: 36 },
  clearSel: { x: 676, y: 11, w: 92, h: 36 },
  pause: { x: 1150, y: 8, w: 60, h: 36 },
  mute: { x: 1218, y: 8, w: 52, h: 36 },
  runeSlots: [
    { x: 22, y: 424, w: 62, h: 62 },
    { x: 92, y: 424, w: 62, h: 62 },
    { x: 162, y: 424, w: 62, h: 62 },
    { x: 232, y: 424, w: 62, h: 62 },
  ],
  title: {
    tower: { x: 440, y: 236, w: 400, h: 64 },
    blitz: { x: 440, y: 312, w: 400, h: 64 },
    zen: { x: 440, y: 388, w: 400, h: 64 },
    howto: { x: 440, y: 476, w: 190, h: 56 },
    vault: { x: 650, y: 476, w: 190, h: 56 },
    mute: { x: 1216, y: 12, w: 52, h: 36 },
  },
  back: { x: 560, y: 664, w: 160, h: 44 },
  vaultAch: { x0: 130, y0: 104, w: 250, h: 84, gapX: 14, gapY: 14 },
  vaultPal: { x0: 130, y: 438, w: 250, h: 48, gapX: 14 },
  paused: {
    resume: { x: 540, y: 318, w: 200, h: 56 },
    quit: { x: 540, y: 394, w: 200, h: 56 },
  },
  floorclear: { next: { x: 520, y: 428, w: 240, h: 56 } },
  over: {
    again: { x: 470, y: 458, w: 180, h: 56 },
    title: { x: 660, y: 458, w: 180, h: 56 },
  },
};

function layout(screen) {
  switch (screen) {
    case SCREEN_TITLE:
      return {
        buttons: [
          { id: 'start-tower', ...L.title.tower },
          { id: 'start-blitz', ...L.title.blitz },
          { id: 'start-zen', ...L.title.zen },
          { id: 'howto', ...L.title.howto },
          { id: 'vault', ...L.title.vault },
          { id: 'mute', ...L.title.mute },
        ],
      };
    case SCREEN_HOWTO:
      return { buttons: [{ id: 'back', ...L.back }] };
    case SCREEN_VAULT: {
      const buttons = [{ id: 'back', ...L.back }];
      for (let i = 0; i < 4; i++) {
        buttons.push({
          id: 'palette-' + i,
          x: L.vaultPal.x0 + i * (L.vaultPal.w + L.vaultPal.gapX),
          y: L.vaultPal.y,
          w: L.vaultPal.w,
          h: L.vaultPal.h,
        });
      }
      return { buttons };
    }
    case SCREEN_PLAY:
      return {
        buttons: [
          { id: 'pause', ...L.pause },
          { id: 'forge', ...L.forge },
          { id: 'clear-sel', ...L.clearSel },
          ...L.runeSlots.map((r, i) => ({ id: 'rune-' + i, ...r })),
          { id: 'mute', ...L.mute },
        ],
      };
    case SCREEN_PAUSED:
      return {
        buttons: [
          { id: 'resume', ...L.paused.resume },
          { id: 'quit', ...L.paused.quit },
        ],
      };
    case SCREEN_FLOORCLEAR:
      return { buttons: [{ id: 'next-floor', ...L.floorclear.next }] };
    case SCREEN_OVER:
      return {
        buttons: [
          { id: 'again', ...L.over.again },
          { id: 'title', ...L.over.title },
        ],
      };
    default:
      return { buttons: [] };
  }
}

export function buttonsFor(screen, state, ui) {
  return layout(screen).buttons;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function font(size, weight) {
  return (weight || 700) + ' ' + size + 'px ' + FAMILY;
}

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

// Deterministic pseudo-random in [0,1) from an integer seed.
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function darken(hex, f) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return hex || '#000000';
  const n = parseInt(m[1], 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const words = String(text == null ? '' : text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const t = cur ? cur + ' ' + word : word;
    if (!cur || ctx.measureText(t).width <= maxW) cur = t;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function paletteFor(state) {
  const list = Array.isArray(PALETTES) && PALETTES.length ? PALETTES : [DEFAULT_PALETTE];
  const idx =
    state && state.meta && Number.isInteger(state.meta.palette)
      ? state.meta.palette
      : 0;
  const p = list[clamp(idx, 0, list.length - 1)] || list[0];
  // Palettes nest their colours under `colors:` (see config.js); fall back to flat keys.
  const src = (p && p.colors) || p || {};
  const out = {};
  for (const k of Object.keys(DEFAULT_PALETTE)) out[k] = src[k] || DEFAULT_PALETTE[k];
  return out;
}

function modeName(mode) {
  const found = Array.isArray(MODES) ? MODES.find((m) => m && m.id === mode) : null;
  if (found && found.name) return String(found.name).toUpperCase();
  const m = MODES && MODES[mode];
  if (m && typeof m === 'object' && m.name) return String(m.name).toUpperCase();
  if (typeof m === 'string') return m.toUpperCase();
  return String(mode || 'tower').toUpperCase();
}

function modeBlurb(mode) {
  return MODE_BLURBS[mode] || '';
}

function spellText(state) {
  if (typeof state.spell === 'string') return state.spell;
  if (Array.isArray(state.selected) && Array.isArray(state.tiles)) {
    return state.selected
      .map((id) => {
        const t = state.tiles.find((t2) => t2.id === id);
        return t ? t.letter || '' : '';
      })
      .join('');
  }
  return '';
}

function chainLetter(state) {
  if (state.lastWord) return String(state.lastWord).slice(-1).toUpperCase();
  return null;
}

function totalStars(state) {
  const stars = (state.meta && state.meta.stars) || {};
  let n = 0;
  for (const k of Object.keys(stars)) n += Number(stars[k]) || 0;
  return n;
}

function floorInfo(state) {
  if (Array.isArray(FLOORS) && state.floor >= 1 && state.floor <= FLOORS.length) {
    return FLOORS[state.floor - 1] || {};
  }
  return {};
}

function themeExamples(state) {
  // state.theme is a full pack object {id, name, color, words} (world.js).
  const tw = state.theme && Array.isArray(state.theme.words) ? state.theme.words : null;
  if (tw && tw.length) return tw.slice(0, 3).map(String);
  const fi = floorInfo(state);
  const ex = fi.themeWords || fi.examples || fi.words || null;
  if (Array.isArray(ex) && ex.length) return ex.slice(0, 3).map(String);
  return [];
}

function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec == null ? 0 : sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawButton(ctx, r, label, opts) {
  const o = opts || {};
  ctx.save();
  rr(ctx, r.x, r.y, r.w, r.h, o.radius != null ? o.radius : 10);
  ctx.fillStyle = o.fill || '#ffffff';
  ctx.fill();
  if (o.border) {
    ctx.lineWidth = o.borderWidth || 2;
    ctx.strokeStyle = o.border;
    ctx.stroke();
  }
  ctx.fillStyle = o.textColor || '#14102a';
  ctx.font = font(o.fontSize || 18, o.fontWeight || 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h, pal, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.boardLine;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, offsetX: 0, offsetY: 0 };

  function fit() {
    const dpr =
      (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const cw = canvas.clientWidth || W;
    const ch = canvas.clientHeight || H;
    const bw = Math.round(cw * dpr);
    const bh = Math.round(ch * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const scale = Math.min(cw / W, ch / H);
    const ox = (cw - W * scale) / 2;
    const oy = (ch - H * scale) / 2;
    view = { scale, offsetX: ox, offsetY: oy };
    // Paint letterbox bars in device pixels, then switch to logical coords.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0817';
    ctx.fillRect(0, 0, bw, bh);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    return view;
  }

  function draw(state, screen, ui) {
    const s = state || {};
    const pal = paletteFor(s);
    const t = typeof performance !== 'undefined' ? performance.now() : 0;
    fit();
    // Field background: vertical gradient.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.bg);
    g.addColorStop(1, darken(pal.bg, 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    switch (screen) {
      case SCREEN_TITLE:
        drawTitle(ctx, s, pal, t);
        break;
      case SCREEN_HOWTO:
        drawHowto(ctx, s, pal);
        break;
      case SCREEN_VAULT:
        drawVault(ctx, s, pal);
        break;
      case SCREEN_PLAY:
        drawPlay(ctx, s, pal, t);
        break;
      case SCREEN_PAUSED:
        drawPlay(ctx, s, pal, t);
        drawPaused(ctx, s, pal);
        break;
      case SCREEN_FLOORCLEAR:
        drawPlay(ctx, s, pal, t);
        drawFloorClear(ctx, s, pal);
        break;
      case SCREEN_OVER:
        drawPlay(ctx, s, pal, t);
        drawOver(ctx, s, pal);
        break;
      default:
        drawPlay(ctx, s, pal, t);
    }
  }

  return {
    draw,
    getView() {
      return { scale: view.scale, offsetX: view.offsetX, offsetY: view.offsetY };
    },
    canvas,
  };
}

// ---------------------------------------------------------------------------
// Background decoration: faint falling letters (title screen only)
// ---------------------------------------------------------------------------
const RAIN_LETTERS = 'LEXIFALLWORDCHAINFORGE';
function drawRain(ctx, pal, t) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 30; i++) {
    const x = hash(i * 3 + 1) * W;
    const speed = 14 + hash(i * 5 + 2) * 26; // px per second
    const y = ((hash(i * 7 + 3) * (H + 80) + t * speed / 1000) % (H + 80)) - 40;
    const size = 22 + hash(i * 11 + 4) * 22;
    ctx.globalAlpha = 0.05 + hash(i * 13 + 5) * 0.07;
    ctx.fillStyle = pal.text;
    ctx.font = font(size, 800);
    ctx.fillText(RAIN_LETTERS[Math.floor(hash(i * 17 + 6) * RAIN_LETTERS.length)], x, y);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Board + tiles
// ---------------------------------------------------------------------------
function tileXY(col, row) {
  return {
    x: BOARD.x + col * TILE_P,
    y: BOARD.y + row * TILE_P,
  };
}

function drawTile(ctx, tile, pal, selectedIdx, ox, oy) {
  const row = tile.row != null ? tile.row : tile.targetRow != null ? tile.targetRow : 0;
  const p = tileXY(tile.col || 0, row);
  let x = p.x + (ox || 0);
  let y = p.y + (oy || 0);
  let size = BOARD.tile;
  let alpha = 1;
  if (tile.state === 'dying') {
    const d = clamp(tile.dieT == null ? 0 : tile.dieT, 0, 1);
    size = BOARD.tile * (1 - d * 0.6);
    alpha = 1 - d;
    x += (BOARD.tile - size) / 2;
    y += (BOARD.tile - size) / 2;
  }
  const selected = selectedIdx >= 0;
  if (selected) y -= 8;

  ctx.save();
  ctx.globalAlpha = alpha;
  rr(ctx, x, y, size, size, 10);
  if (tile.gold) {
    ctx.fillStyle = pal.gold;
  } else if (tile.wild) {
    ctx.fillStyle = pal.accent;
  } else {
    ctx.fillStyle = pal.tile;
  }
  ctx.fill();
  ctx.lineWidth = selected ? 4 : 2;
  ctx.strokeStyle = selected ? pal.accent : pal.boardLine;
  ctx.stroke();

  const cx = x + size / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (tile.wild) {
    ctx.fillStyle = '#14102a';
    ctx.font = font(Math.round(size * 0.55), 800);
    ctx.fillText('★', cx, y + size / 2 + 1);
  } else {
    ctx.fillStyle = tile.gold ? '#4a3200' : pal.tileText;
    ctx.font = font(Math.round(size * 0.58), 800);
    ctx.fillText(String(tile.letter || '?').toUpperCase(), cx, y + size / 2 + 1);
  }
  // Small value in the corner (13px — the allowed tiny exception).
  if (tile.value != null) {
    ctx.fillStyle = tile.gold ? '#4a3200' : pal.muted;
    ctx.font = font(13, 700);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(tile.value), x + size - 6, y + size - 5);
  }
  // Selection order number.
  if (selected) {
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(x + size - 11, y + 11, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14102a';
    ctx.font = font(13, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(selectedIdx + 1), x + size - 11, y + 12);
  }
  // Gold sparkle.
  if (tile.gold) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = font(16, 800);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('✦', x + 5, y + 19);
  }
  ctx.restore();
}

function drawBoard(ctx, state, pal, t) {
  const shake = state.shake || 0;
  const ox = shake > 0 ? Math.round(Math.sin(t / 26) * Math.min(6, shake)) : 0;
  const oy = shake > 0 ? Math.round(Math.cos(t / 31) * Math.min(4, shake)) : 0;

  ctx.save();
  // Board panel.
  rr(ctx, BOARD.x - 10 + ox, BOARD.y - 10 + oy, BOARD_W + 20, BOARD_H + 20, 14);
  ctx.fillStyle = pal.board;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.boardLine;
  ctx.stroke();

  // Grid cells.
  ctx.strokeStyle = pal.boardLine;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  for (let c = 0; c <= BOARD.cols; c++) {
    const x = BOARD.x + c * TILE_P - (c > 0 && c < BOARD.cols ? BOARD.gap / 2 : 0) + ox;
    ctx.beginPath();
    ctx.moveTo(x, BOARD.y + oy);
    ctx.lineTo(x, BOARD.y + BOARD_H + oy);
    ctx.stroke();
  }
  for (let r = 0; r <= BOARD.rows; r++) {
    const y = BOARD.y + r * TILE_P - (r > 0 && r < BOARD.rows ? BOARD.gap / 2 : 0) + oy;
    ctx.beginPath();
    ctx.moveTo(BOARD.x + ox, y);
    ctx.lineTo(BOARD.x + BOARD_W + ox, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Danger zone: translucent red over rows above the line + the line itself.
  const lineY = BOARD.y + DANGER_ROW * TILE_P + oy;
  ctx.fillStyle = pal.danger;
  ctx.globalAlpha = 0.07;
  ctx.fillRect(BOARD.x + ox, BOARD.y + oy, BOARD_W, DANGER_ROW * TILE_P);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = pal.danger;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(BOARD.x + ox, lineY);
  ctx.lineTo(BOARD.x + BOARD_W + ox, lineY);
  ctx.stroke();
  ctx.setLineDash([]);
  // Label pill just above the line, right side.
  const label = 'DANGER LINE';
  ctx.font = font(14, 800);
  const lw = ctx.measureText(label).width + 18;
  rr(ctx, BOARD.x + BOARD_W - lw + ox, lineY - 26, lw, 20, 10);
  ctx.fillStyle = pal.danger;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, BOARD.x + BOARD_W - lw / 2 + ox, lineY - 15);

  // Tiles.
  const selected = Array.isArray(state.selected) ? state.selected : [];
  const tiles = Array.isArray(state.tiles) ? state.tiles : [];
  for (const tile of tiles) {
    const idx = selected.indexOf(tile.id);
    drawTile(ctx, tile, pal, idx, ox, oy);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Play screen
// ---------------------------------------------------------------------------
function drawLeftPanel(ctx, state, pal) {
  drawPanel(ctx, 10, 6, 308, 706, pal);
  const meta = state.meta || {};
  const best = (meta.best && meta.best[state.mode]) || 0;
  const lives = state.lives == null ? 3 : state.lives;
  const cl = chainLetter(state);
  const chain = state.chain || 0;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Mode name.
  ctx.fillStyle = pal.accent;
  ctx.font = font(34, 800);
  ctx.fillText(modeName(state.mode), 26, 52);

  // Score.
  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('SCORE', 26, 84);
  ctx.fillStyle = pal.text;
  ctx.font = font(46, 800);
  ctx.fillText(String(state.score || 0), 26, 128);
  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('BEST  ' + String(best), 26, 154);

  // Chain.
  ctx.fillStyle = pal.gold;
  ctx.font = font(28, 800);
  ctx.fillText('CHAIN  x' + chain, 26, 196);
  ctx.fillStyle = chain > 0 ? pal.text : pal.muted;
  ctx.font = font(16, 700);
  const hint =
    chain > 0 && cl
      ? "Next word must start with '" + cl + "'"
      : 'Forge any word to start a chain.';
  for (const [i, line] of wrap(ctx, hint, 276).entries()) {
    ctx.fillText(line, 26, 222 + i * 21);
  }

  // Forge meter.
  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('FORGE', 26, 292);
  const forge = clamp(state.forge || 0, 0, 100);
  rr(ctx, 26, 300, 276, 18, 9);
  ctx.fillStyle = darken(pal.board, 0.7);
  ctx.fill();
  if (forge > 0) {
    rr(ctx, 26, 300, Math.max(18, (276 * forge) / 100), 18, 9);
    ctx.fillStyle = forge >= 100 ? pal.gold : pal.accent;
    ctx.fill();
  }
  ctx.fillStyle = pal.text;
  ctx.font = font(16, 700);
  ctx.textAlign = 'right';
  ctx.fillText(forge >= 100 ? 'READY!' : Math.round(forge) + '%', 302, 292);
  ctx.textAlign = 'left';

  // Lives.
  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('LIVES', 26, 348);
  const maxHearts = Math.max(3, lives);
  for (let i = 0; i < maxHearts; i++) {
    ctx.fillStyle = i < lives ? pal.danger : pal.boardLine;
    ctx.font = font(30, 800);
    ctx.fillText('♥', 26 + i * 36, 378);
  }

  // Rune slots.
  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('RUNES  (keys 1–4)', 26, 356 + 58);
  const runes = Array.isArray(state.runes) ? state.runes : [null, null, null, null];
  for (let i = 0; i < 4; i++) {
    const r = L.runeSlots[i];
    const rune = runes[i];
    // world.js stores runes as plain id strings ('wild'); accept an object too.
    const runeKind = typeof rune === 'string' ? rune : rune && rune.kind;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    if (rune) {
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.accent;
      ctx.stroke();
      ctx.fillStyle = pal.text;
      ctx.font = font(30, 800);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(RUNE_ICONS[runeKind] || '?', r.x + r.w / 2, r.y + r.h / 2 + 1);
      ctx.fillStyle = pal.muted;
      ctx.font = font(13, 700);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText((RUNE_NAMES[runeKind] || '').slice(0, 6), r.x + r.w / 2, r.y + r.h - 5);
    } else {
      ctx.fillStyle = darken(pal.board, 0.7);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = pal.boardLine;
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.font = font(22, 800);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('·', r.x + r.w / 2, r.y + r.h / 2);
    }
    // Key number, top-left corner (13px tiny exception).
    ctx.fillStyle = pal.muted;
    ctx.font = font(13, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(i + 1), r.x + 6, r.y + 16);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // Theme banner.
  const theme = state.theme;
  const themeName = theme && theme.name ? String(theme.name).toUpperCase() : null;
  const examples = themeExamples(state);
  rr(ctx, 22, 500, 284, 118, 12);
  ctx.fillStyle = darken(pal.board, 0.7);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme && theme.color ? theme.color : pal.boardLine;
  ctx.stroke();
  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('FLOOR THEME', 36, 526);
  ctx.fillStyle = theme && theme.color ? theme.color : pal.text;
  ctx.font = font(24, 800);
  ctx.fillText(themeName || '—', 36, 556);
  ctx.fillStyle = pal.text;
  ctx.font = font(16, 700);
  ctx.fillText('Theme words score x2', 36, 582);
  if (examples.length) {
    ctx.fillStyle = pal.muted;
    ctx.fillText('e.g. ' + examples.join(' · '), 36, 606);
  }

  // Mute indicator.
  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('SOUND: ' + (meta.muted ? 'OFF  (M)' : 'ON  (M)'), 26, 700);
}

function drawSpellBar(ctx, state, pal) {
  const bar = L.spellBar;
  rr(ctx, bar.x, bar.y, bar.w, bar.h, 12);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.boardLine;
  ctx.stroke();

  const spell = spellText(state);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (spell) {
    ctx.fillStyle = pal.text;
    ctx.font = font(30, 800);
    ctx.fillText(spell, bar.x + 14, bar.y + bar.h / 2 + 1);
  } else {
    ctx.fillStyle = pal.muted;
    ctx.font = font(17, 700);
    ctx.fillText('Click tiles or type', bar.x + 14, bar.y + bar.h / 2 + 1);
  }

  const spellLen = spell.length;
  const canForge = spellLen >= 3;
  drawButton(ctx, L.forge, 'FORGE', {
    fill: canForge ? pal.accent : pal.boardLine,
    textColor: canForge ? '#14102a' : pal.muted,
    fontSize: 17,
  });
  drawButton(ctx, L.clearSel, 'CLEAR', {
    fill: pal.board,
    border: pal.boardLine,
    textColor: pal.text,
    fontSize: 17,
  });
}

function drawObjective(ctx, state, pal) {
  // Top-right strip: objective + pause/mute.
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  if (state.mode === 'blitz') {
    const tl = state.timeLeft == null ? 90 : state.timeLeft;
    ctx.fillStyle = tl <= 10 ? pal.danger : pal.text;
    ctx.font = font(30, 800);
    ctx.fillText(fmtTime(tl), 1140, 26);
  } else if (state.mode === 'tower') {
    ctx.fillStyle = pal.text;
    ctx.font = font(26, 800);
    ctx.fillText('FLOOR ' + (state.floor || 1) + '/10', 1140, 26);
  } else {
    ctx.fillStyle = pal.text;
    ctx.font = font(26, 800);
    ctx.fillText('ZEN', 1140, 26);
  }
  drawButton(ctx, L.pause, 'II', {
    fill: pal.panel,
    border: pal.boardLine,
    textColor: pal.text,
    fontSize: 17,
  });
  const muted = !!(state.meta && state.meta.muted);
  drawButton(ctx, L.mute, '♪', {
    fill: muted ? pal.board : pal.panel,
    border: pal.boardLine,
    textColor: muted ? pal.muted : pal.text,
    fontSize: 18,
  });
  if (muted) {
    ctx.strokeStyle = pal.danger;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L.mute.x + 10, L.mute.y + 28);
    ctx.lineTo(L.mute.x + L.mute.w - 10, L.mute.y + 8);
    ctx.stroke();
  }
}

function drawRightPanel(ctx, state, pal) {
  drawPanel(ctx, 824, 56, 446, 656, pal);
  const meta = state.meta || {};
  const best = (meta.best && meta.best[state.mode]) || 0;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.text;
  ctx.font = font(22, 800);
  ctx.fillText('FORGED WORDS', 846, 92);

  const log = Array.isArray(state.wordsForged) ? state.wordsForged : [];
  const recent = log.slice(-8).reverse();
  ctx.font = font(19, 700);
  if (!recent.length) {
    ctx.fillStyle = pal.muted;
    ctx.font = font(16, 700);
    ctx.fillText('No words forged yet —', 846, 128);
    ctx.fillText('spell your first word!', 846, 150);
  }
  recent.forEach((entry, i) => {
    const y = 128 + i * 33;
    const isTheme = !!entry.theme;
    ctx.fillStyle = isTheme ? pal.gold : pal.text;
    ctx.font = font(19, 700);
    ctx.fillText(
      String(entry.word || '').toUpperCase() + (isTheme ? ' ★' : ''),
      846,
      y,
    );
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.fillText('+' + String(entry.points || 0), 1248, y);
    ctx.textAlign = 'left';
  });

  // Divider.
  ctx.strokeStyle = pal.boardLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(846, 400);
  ctx.lineTo(1248, 400);
  ctx.stroke();

  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('BEST  ' + String(best) + '  ·  WORDS  ' + String(state.totalForged || 0), 846, 432);

  // Mode-specific objective block.
  ctx.fillStyle = pal.text;
  ctx.font = font(20, 800);
  if (state.mode === 'tower') {
    const target = state.floorTarget || 0;
    const fs = state.floorScore || 0;
    ctx.fillText('FLOOR ' + (state.floor || 1) + ' TARGET', 846, 472);
    ctx.fillStyle = pal.gold;
    ctx.font = font(30, 800);
    ctx.fillText(String(fs) + ' / ' + String(target), 846, 508);
    const frac = target > 0 ? clamp(fs / target, 0, 1) : 0;
    rr(ctx, 846, 522, 402, 16, 8);
    ctx.fillStyle = darken(pal.board, 0.7);
    ctx.fill();
    if (frac > 0) {
      rr(ctx, 846, 522, Math.max(16, 402 * frac), 16, 8);
      ctx.fillStyle = pal.gold;
      ctx.fill();
    }
  } else if (state.mode === 'blitz') {
    ctx.fillText('WORDS FORGED', 846, 472);
    ctx.fillStyle = pal.gold;
    ctx.font = font(30, 800);
    ctx.fillText(String(state.totalForged || 0), 846, 508);
    ctx.fillStyle = pal.muted;
    ctx.font = font(16, 700);
    ctx.fillText('Best chain  x' + String(state.bestChain || 0), 846, 540);
  } else {
    ctx.fillText('WORDS FORGED', 846, 472);
    ctx.fillStyle = pal.gold;
    ctx.font = font(30, 800);
    ctx.fillText(String(state.totalForged || 0), 846, 508);
    ctx.fillStyle = pal.muted;
    ctx.font = font(16, 700);
    ctx.fillText('Best chain  x' + String(state.bestChain || 0), 846, 540);
  }

  ctx.fillStyle = pal.muted;
  ctx.font = font(16, 700);
  ctx.fillText('ENTER forge · BACKSPACE undo', 846, 690);
  ctx.fillText('P pause · M mute · H help', 846, 712 - 6);
}

function drawBottomBar(ctx, state, pal) {
  const x = BOARD.x;
  const y = BOARD_BOTTOM + 8;
  const w = BOARD_W;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (state.mode === 'tower') {
    const target = state.floorTarget || 0;
    const fs = state.floorScore || 0;
    const frac = target > 0 ? clamp(fs / target, 0, 1) : 0;
    rr(ctx, x, y, w, 12, 6);
    ctx.fillStyle = darken(pal.board, 0.7);
    ctx.fill();
    if (frac > 0) {
      rr(ctx, x, y, Math.max(12, w * frac), 12, 6);
      ctx.fillStyle = pal.gold;
      ctx.fill();
    }
    ctx.fillStyle = pal.muted;
    ctx.font = font(16, 700);
    ctx.fillText(
      'Floor ' + (state.floor || 1) + ' progress: ' + fs + ' / ' + target + ' pts',
      x,
      y + 30,
    );
  } else if (state.mode === 'blitz') {
    const tl = state.timeLeft == null ? 90 : state.timeLeft;
    const frac = clamp(tl / 90, 0, 1);
    rr(ctx, x, y, w, 12, 6);
    ctx.fillStyle = darken(pal.board, 0.7);
    ctx.fill();
    if (frac > 0) {
      rr(ctx, x, y, Math.max(12, w * frac), 12, 6);
      ctx.fillStyle = tl <= 10 ? pal.danger : pal.accent;
      ctx.fill();
    }
    ctx.fillStyle = pal.muted;
    ctx.font = font(16, 700);
    ctx.fillText(fmtTime(tl) + ' left — forge fast!', x, y + 30);
  } else {
    ctx.fillStyle = pal.muted;
    ctx.font = font(16, 700);
    ctx.fillText(
      'Zen — no timer, no lives. ' + String(state.totalForged || 0) + ' words forged.',
      x,
      y + 30,
    );
  }
}

function drawToast(ctx, state, pal) {
  if (!state.message || !(state.messageT > 0)) return;
  const alpha = clamp(state.messageT, 0, 1);
  const kind = state.messageKind || 'info';
  const bg =
    kind === 'good' ? pal.gold : kind === 'bad' ? pal.danger : pal.accent;
  const fg = kind === 'good' ? '#4a3200' : '#14102a';
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font(21, 800);
  const tw = ctx.measureText(state.message).width + 36;
  const x = BOARD.x + BOARD_W / 2 - tw / 2;
  const y = 64;
  rr(ctx, x, y, tw, 38, 19);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, x + tw / 2, y + 20);
  ctx.restore();
}

function drawParticles(ctx, state) {
  const parts = Array.isArray(state.particles) ? state.particles : [];
  for (const p of parts) {
    const a = clamp(p.life == null ? 1 : p.life, 0, 1);
    if (a <= 0) continue;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color || '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, p.size || 4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const floats = Array.isArray(state.floats) ? state.floats : [];
  for (const f of floats) {
    const a = clamp(f.life == null ? 1 : f.life, 0, 1);
    if (a <= 0) continue;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color || '#ffffff';
    ctx.font = font(22, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(f.text || ''), f.x, f.y - (1 - a) * 40);
    ctx.restore();
  }
}

function drawPlay(ctx, state, pal, t) {
  drawLeftPanel(ctx, state, pal);
  drawSpellBar(ctx, state, pal);
  drawObjective(ctx, state, pal);
  drawBoard(ctx, state, pal, t);
  drawRightPanel(ctx, state, pal);
  drawBottomBar(ctx, state, pal);
  drawToast(ctx, state, pal);
  drawParticles(ctx, state);
}

// ---------------------------------------------------------------------------
// Title screen
// ---------------------------------------------------------------------------
function drawDemoGrid(ctx, pal, x0, y0, cols, rows, letters, selectedWord) {
  const ts = 56;
  const gp = 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * (ts + gp);
      const y = y0 + r * (ts + gp);
      const isSel =
        selectedWord && r === 2 && c < selectedWord.length;
      ctx.save();
      ctx.globalAlpha = isSel ? 0.95 : 0.5;
      rr(ctx, x, y, ts, ts, 9);
      ctx.fillStyle = isSel ? pal.gold : pal.tile;
      ctx.fill();
      if (isSel) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = pal.accent;
        ctx.stroke();
      }
      ctx.fillStyle = '#241a12';
      ctx.font = font(30, 800);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const ch = isSel
        ? selectedWord[c]
        : letters[(r * cols + c) % letters.length];
      ctx.fillText(ch, x + ts / 2, y + ts / 2 + 1);
      ctx.restore();
    }
  }
}

function drawTitle(ctx, state, pal, t) {
  drawRain(ctx, pal, t);
  // Flanking demo boards.
  drawDemoGrid(ctx, pal, 24, 130, 4, 6, 'LEXIFALLWORD', 'LEXI');
  drawDemoGrid(ctx, pal, 984, 130, 4, 6, 'CHAINFORGE', null);
  // Gold sparkle tile accent on the right grid.
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = pal.gold;
  ctx.font = font(22, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', 984 + 3 * 64 + 28, 130 + 5 * 64 + 28);
  ctx.restore();

  // Title.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = pal.gold;
  ctx.font = font(96, 800);
  ctx.fillText('LEXIFALL', W / 2, 128);
  ctx.restore();
  ctx.fillStyle = pal.text;
  ctx.font = font(24, 700);
  ctx.fillText('Forge words. Chain letters. Beat the avalanche.', W / 2, 176);

  // Mode buttons.
  const modes = [
    ['tower', 'TOWER', L.title.tower],
    ['blitz', 'BLITZ  ·  90s', L.title.blitz],
    ['zen', 'ZEN', L.title.zen],
  ];
  for (const [mode, label, r] of modes) {
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = pal.panel;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pal.accent;
    ctx.stroke();
    ctx.fillStyle = pal.text;
    ctx.font = font(24, 800);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, r.x + 22, r.y + r.h / 2 - 8);
    ctx.fillStyle = pal.muted;
    ctx.font = font(16, 700);
    ctx.fillText(modeBlurb(mode), r.x + 22, r.y + r.h / 2 + 18);
    ctx.fillStyle = pal.accent;
    ctx.font = font(26, 800);
    ctx.textAlign = 'right';
    ctx.fillText('▶', r.x + r.w - 22, r.y + r.h / 2 + 1);
    ctx.textAlign = 'center';
  }

  drawButton(ctx, L.title.howto, 'HOW TO PLAY', {
    fill: pal.board,
    border: pal.boardLine,
    textColor: pal.text,
    fontSize: 18,
  });
  drawButton(ctx, L.title.vault, 'VAULT', {
    fill: pal.board,
    border: pal.boardLine,
    textColor: pal.text,
    fontSize: 18,
  });
  drawButton(ctx, L.title.mute, '♪', {
    fill: pal.panel,
    border: pal.boardLine,
    textColor: (state.meta && state.meta.muted) ? pal.muted : pal.text,
    fontSize: 18,
  });

  // Best scores line.
  const meta = state.meta || {};
  const best = meta.best || {};
  const bestLine =
    'BEST   Tower ' +
    (best.tower || 0) +
    '   ·   Blitz ' +
    (best.blitz || 0) +
    '   ·   Zen ' +
    (best.zen || 0);
  ctx.fillStyle = pal.muted;
  ctx.font = font(18, 700);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(bestLine, W / 2, 580);
  ctx.fillStyle = pal.gold;
  ctx.font = font(20, 800);
  ctx.fillText('Press SPACE to start Tower', W / 2, 616);
}

// ---------------------------------------------------------------------------
// How-to screen
// ---------------------------------------------------------------------------
function drawHowto(ctx, state, pal) {
  drawPanel(ctx, 140, 28, 1000, 624, pal);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.gold;
  ctx.font = font(34, 800);
  ctx.fillText('HOW TO PLAY', 170, 76);

  let y = 108;
  for (const line of HOWTO_LINES) {
    ctx.fillStyle = pal.accent;
    ctx.font = font(19, 800);
    ctx.fillText(line.head, 170, y);
    ctx.fillStyle = pal.text;
    ctx.font = font(16, 400);
    const wrapped = wrap(ctx, line.body, 920);
    for (const [i, wl] of wrapped.entries()) {
      ctx.fillText(wl, 170, y + 22 + i * 20);
    }
    y += 22 + wrapped.length * 20 + 9;
  }

  drawButton(ctx, L.back, 'BACK', {
    fill: pal.accent,
    textColor: '#14102a',
    fontSize: 18,
  });
}

// ---------------------------------------------------------------------------
// Vault screen
// ---------------------------------------------------------------------------
function drawVault(ctx, state, pal) {
  const meta = state.meta || {};
  const earned = meta.achievements || {};
  const best = meta.best || {};
  const stars = totalStars(state);
  const palettes = Array.isArray(PALETTES) && PALETTES.length ? PALETTES : [DEFAULT_PALETTE];
  const selPal = Number.isInteger(meta.palette) ? meta.palette : 0;

  drawPanel(ctx, 100, 28, 1080, 624, pal);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.gold;
  ctx.font = font(34, 800);
  ctx.fillText('VAULT', 130, 76);
  ctx.fillStyle = pal.muted;
  ctx.font = font(18, 700);
  ctx.textAlign = 'right';
  ctx.fillText('★ ' + stars + ' stars earned', 1150, 74);
  ctx.textAlign = 'left';

  // Achievements grid: 4 cols x 3 rows.
  const g = L.vaultAch;
  ACHIEVEMENTS.forEach((a, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = g.x0 + col * (g.w + g.gapX);
    const y = g.y0 + row * (g.h + g.gapY);
    const isEarned = !!earned[a.id];
    rr(ctx, x, y, g.w, g.h, 10);
    ctx.fillStyle = isEarned ? pal.gold : darken(pal.board, 0.7);
    ctx.globalAlpha = isEarned ? 0.22 : 1;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.strokeStyle = isEarned ? pal.gold : pal.boardLine;
    ctx.stroke();
    ctx.fillStyle = isEarned ? pal.gold : pal.muted;
    ctx.font = font(17, 800);
    ctx.fillText((isEarned ? '★ ' : '') + a.name, x + 12, y + 28);
    ctx.fillStyle = isEarned ? pal.text : pal.muted;
    ctx.font = font(16, 400);
    const desc = wrap(ctx, a.desc, g.w - 24);
    ctx.fillText(desc[0] || '', x + 12, y + 52);
    if (desc[1]) ctx.fillText(desc[1], x + 12, y + 72);
    if (!isEarned) {
      ctx.fillStyle = pal.muted;
      ctx.font = font(14, 700);
      ctx.textAlign = 'right';
      ctx.fillText('LOCKED', x + g.w - 12, y + 28);
      ctx.textAlign = 'left';
    }
  });

  // Palettes row.
  ctx.fillStyle = pal.text;
  ctx.font = font(20, 800);
  ctx.fillText('PALETTES', 130, 428);
  const p = L.vaultPal;
  palettes.forEach((pl, i) => {
    const x = p.x0 + i * (p.w + p.gapX);
    const cost = pl.stars || 0;
    const unlocked = stars >= cost;
    const isSel = i === selPal;
    rr(ctx, x, p.y, p.w, p.h, 10);
    ctx.fillStyle = ((pl.colors || pl).bg) || pal.board;
    ctx.fill();
    ctx.lineWidth = isSel ? 3 : 2;
    ctx.strokeStyle = isSel ? pal.gold : pal.boardLine;
    ctx.stroke();
    if (!unlocked) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#000000';
      rr(ctx, x, p.y, p.w, p.h, 10);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = font(17, 800);
    ctx.fillText(pl.name || ('Palette ' + (i + 1)), x + 12, p.y + 29);
    ctx.fillStyle = isSel ? pal.gold : pal.muted;
    ctx.font = font(14, 700);
    ctx.textAlign = 'right';
    ctx.fillText(
      !unlocked ? '★ ' + cost + ' to unlock' : isSel ? 'SELECTED' : '★ ' + cost,
      x + p.w - 12,
      p.y + 29,
    );
    ctx.textAlign = 'left';
  });

  // Lifetime stats.
  ctx.fillStyle = pal.muted;
  ctx.font = font(18, 700);
  ctx.fillText(
    'Lifetime:  ' +
      (meta.totalWords || 0) +
      ' words forged   ·   ' +
      (meta.totalScore || 0) +
      ' total score',
    130,
    532,
  );
  ctx.fillText(
    'Best:  Tower ' +
      (best.tower || 0) +
      '   ·   Blitz ' +
      (best.blitz || 0) +
      '   ·   Zen ' +
      (best.zen || 0),
    130,
    560,
  );
  ctx.fillText(
    'Modes played:  ' +
      ['tower', 'blitz', 'zen']
        .map((m) => modeName(m) + ' ' + ((meta.modesPlayed && meta.modesPlayed[m]) || 0))
        .join('   ·   '),
    130,
    588,
  );

  drawButton(ctx, L.back, 'BACK', {
    fill: pal.accent,
    textColor: '#14102a',
    fontSize: 18,
  });
}

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------
function dim(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,20,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawPaused(ctx, state, pal) {
  dim(ctx);
  drawPanel(ctx, 440, 200, 400, 320, pal);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.text;
  ctx.font = font(44, 800);
  ctx.fillText('PAUSED', W / 2, 272);
  ctx.fillStyle = pal.muted;
  ctx.font = font(18, 700);
  ctx.fillText('Take a breath. The letters wait.', W / 2, 304);
  drawButton(ctx, L.paused.resume, 'RESUME', {
    fill: pal.accent,
    textColor: '#14102a',
    fontSize: 19,
  });
  drawButton(ctx, L.paused.quit, 'QUIT TO TITLE', {
    fill: pal.board,
    border: pal.boardLine,
    textColor: pal.text,
    fontSize: 19,
  });
}

function drawFloorClear(ctx, state, pal) {
  const fc = state.floorClear || {};
  const floor = fc.floor || state.floor || 1;
  const stars = clamp(fc.stars || 0, 0, 3);
  dim(ctx);
  drawPanel(ctx, 390, 180, 500, 360, pal);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.gold;
  ctx.font = font(40, 800);
  ctx.fillText('FLOOR ' + floor + ' CLEAR!', W / 2, 252);
  ctx.font = font(52, 800);
  let starStr = '';
  for (let i = 0; i < 3; i++) starStr += i < stars ? '★' : '☆';
  ctx.fillText(starStr, W / 2, 322);
  ctx.fillStyle = pal.text;
  ctx.font = font(22, 800);
  ctx.fillText('Floor bonus  +' + (fc.bonus || 0) + ' pts', W / 2, 372);
  ctx.fillStyle = pal.muted;
  ctx.font = font(17, 700);
  ctx.fillText(
    floor >= 10 ? 'That was the last floor!' : 'Next floor: harder, faster, richer.',
    W / 2,
    402,
  );
  drawButton(ctx, L.floorclear.next, floor >= 10 ? 'SEE RESULTS' : 'NEXT FLOOR', {
    fill: pal.accent,
    textColor: '#14102a',
    fontSize: 19,
  });
}

function drawOver(ctx, state, pal) {
  const over = state.over || {};
  const reason = String(over.reason || '');
  const title =
    reason === 'win' || reason === 'complete' || reason === 'tower-complete'
      ? 'TOWER COMPLETE!'
      : reason === 'time'
        ? "TIME'S UP!"
        : reason === 'lives' || reason === 'out-of-lives'
          ? 'OUT OF LIVES!'
          : reason
            ? reason.toUpperCase()
            : 'GAME OVER';
  dim(ctx);
  drawPanel(ctx, 390, 150, 500, 420, pal);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle =
    reason === 'win' || reason === 'complete' || reason === 'tower-complete'
      ? pal.gold
      : pal.danger;
  ctx.font = font(38, 800);
  ctx.fillText(title, W / 2, 222);
  ctx.fillStyle = pal.muted;
  ctx.font = font(18, 700);
  ctx.fillText('FINAL SCORE', W / 2, 268);
  ctx.fillStyle = pal.text;
  ctx.font = font(56, 800);
  ctx.fillText(String(over.score != null ? over.score : state.score || 0), W / 2, 330);
  if (over.newBest) {
    ctx.fillStyle = pal.gold;
    ctx.font = font(22, 800);
    ctx.fillText('★ NEW BEST! ★', W / 2, 366);
  }
  ctx.fillStyle = pal.muted;
  ctx.font = font(18, 700);
  ctx.fillText(
    'Best ' + modeName(state.mode) + ': ' + String(over.best != null ? over.best : 0) +
      '   ·   ' + String(state.totalForged || 0) + ' words forged',
    W / 2,
    402,
  );
  drawButton(ctx, L.over.again, 'PLAY AGAIN', {
    fill: pal.accent,
    textColor: '#14102a',
    fontSize: 19,
  });
  drawButton(ctx, L.over.title, 'TITLE', {
    fill: pal.board,
    border: pal.boardLine,
    textColor: pal.text,
    fontSize: 19,
  });
}
