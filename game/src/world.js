// LEXIFALL world: pure game logic. No DOM, no window access except guarded
// localStorage, no network, no node imports. ES modules only.
import { BOARD, DANGER_ROW, FLOORS, MODES, RUNES, RUNE_ORDER, META_KEY } from './config.js';
import { PACKS } from './packs.js';

export const EVENT_FORGE = 1;
export const EVENT_INVALID = 2;
export const EVENT_AVALANCHE = 4;
export const EVENT_OVER = 8;
export const EVENT_FLOOR = 16;
export const EVENT_RUNE = 32;
export const EVENT_WIN = 64;
export const EVENT_ACHIEVEMENT = 128;

export const ACHIEVEMENTS = [
  { id: 'first-word', name: 'First Forge', desc: 'Forge your first word' },
  { id: 'chain-5', name: 'Chain Reaction', desc: 'Reach a 5-word chain' },
  { id: 'chain-10', name: 'Word Master', desc: 'Reach a 10-word chain' },
  { id: 'long-7', name: 'Seven Up', desc: 'Forge a 7-letter word' },
  { id: 'theme-5', name: 'On Theme', desc: 'Forge 5 theme words in one run' },
  { id: 'floor-5', name: 'Halfway Up', desc: 'Clear floor 5 of the Tower' },
  { id: 'tower-win', name: 'Tower Top', desc: 'Clear all 10 floors of the Tower' },
  { id: 'blitz-1500', name: 'Blitz Boss', desc: 'Score 1500 points in one Blitz run' },
  { id: 'zen-30', name: 'Zen Flow', desc: 'Forge 30 words in one Zen run' },
  { id: 'rune-master', name: 'Rune Master', desc: 'Use all 4 rune types in one run' },
  { id: 'thousand', name: 'Four Figures', desc: 'Score 1000 points in a single run' },
  { id: 'collector', name: 'Collector', desc: 'Forge 100 words in total' },
];

function defaultMeta() {
  return {
    best: { tower: 0, blitz: 0, zen: 0 },
    stars: {},
    totalWords: 0,
    totalScore: 0,
    achievements: {},
    palette: 0,
    modesPlayed: {},
    muted: false,
  };
}

function storageGet() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(META_KEY);
  } catch (_e) {
    return null;
  }
}

function storageSet(value) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(META_KEY, value);
  } catch (_e) {
    // Storage unavailable (private mode, node, etc.) — meta stays in memory.
  }
}

export function createWorld(random, dictionary) {
  const state = {
    mode: 'tower',
    runActive: false,
    tiles: [],
    nextTileId: 1,
    selected: [],
    spell: '',
    lastWord: '',
    chain: 0,
    bestChain: 0,
    score: 0,
    floorScore: 0,
    floor: 1,
    floorTarget: 0,
    theme: null,
    lives: 3,
    timeLeft: 90,
    elapsed: 0,
    forge: 0,
    runes: [null, null, null, null],
    freezeT: 0,
    wordsForged: [],
    totalForged: 0,
    message: '',
    messageT: 0,
    messageKind: 'info',
    shake: 0,
    particles: [],
    floats: [],
    avalancheT: 0,
    meta: defaultMeta(),
    floorClear: null,
    over: null,
    stats: { runesUsed: {}, themeWords: 0, runWords: 0 },
    newAchievements: [],
  };

  // Run-local counters not part of the persisted state shape.
  let spawnTimer = 0;
  let runeCycleIdx = 0;
  let longestForged = 0;
  let pendingEvents = 0;

  function loadMeta() {
    const meta = defaultMeta();
    try {
      const raw = storageGet();
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && typeof saved === 'object') {
          if (saved.best && typeof saved.best === 'object') {
            meta.best = { ...meta.best, ...saved.best };
          }
          if (saved.stars && typeof saved.stars === 'object') meta.stars = saved.stars;
          if (typeof saved.totalWords === 'number') meta.totalWords = saved.totalWords;
          if (typeof saved.totalScore === 'number') meta.totalScore = saved.totalScore;
          if (saved.achievements && typeof saved.achievements === 'object') {
            meta.achievements = saved.achievements;
          }
          if (typeof saved.palette === 'number') meta.palette = saved.palette;
          if (saved.modesPlayed && typeof saved.modesPlayed === 'object') {
            meta.modesPlayed = saved.modesPlayed;
          }
          if (typeof saved.muted === 'boolean') meta.muted = saved.muted;
        }
      }
    } catch (_e) {
      // Corrupt save — fall back to defaults.
    }
    state.meta = meta;
    return state.meta;
  }

  function saveMeta() {
    try {
      storageSet(JSON.stringify(state.meta));
    } catch (_e) {
      // Ignore storage failures.
    }
  }

  loadMeta();

  // ---- geometry helpers ----
  function tileCenterX(tile) {
    return BOARD.x + tile.col * (BOARD.tile + BOARD.gap) + BOARD.tile / 2;
  }
  function tileCenterY(tile) {
    return BOARD.y + tile.row * (BOARD.tile + BOARD.gap) + BOARD.tile / 2;
  }

  function burst(x, y, color, n) {
    const count = n || 8;
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const sp = 40 + random() * 120;
      state.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.5 + random() * 0.3,
        maxLife: 0.8,
        color,
        size: 3 + random() * 4,
      });
    }
  }

  function floatText(x, y, text, color) {
    state.floats.push({ x, y, text, life: 1.0, color: color || '#ffffff' });
  }

  function tileById(id) {
    for (const t of state.tiles) if (t.id === id) return t;
    return null;
  }

  function updateSpell() {
    let s = '';
    for (const id of state.selected) {
      const t = tileById(id);
      if (t) s += t.letter;
    }
    state.spell = s;
  }

  // Lowest free target row in a column (0 = top). -1 when the column is full.
  function columnTargetRow(col) {
    const occupied = new Set();
    for (const t of state.tiles) {
      if (t.col === col && t.state !== 'dying') occupied.add(t.targetRow);
    }
    for (let r = BOARD.rows - 1; r >= 0; r--) {
      if (!occupied.has(r)) return r;
    }
    return -1;
  }

  function spawnTile(col, targetRow, opts) {
    const o = opts || {};
    const letter = o.wild ? '★' : o.letter || dictionary.randomLetter(random);
    const tile = {
      id: state.nextTileId++,
      letter,
      value: o.wild ? 0 : dictionary.letterValue(letter),
      col,
      row: -1,
      targetRow,
      gold: o.wild ? false : (o.gold !== undefined ? o.gold : random() < 0.08),
      wild: !!o.wild,
      state: 'falling',
      dieT: 0,
    };
    state.tiles.push(tile);
    return tile;
  }

  function spawnRandomTile() {
    const start = Math.floor(random() * BOARD.cols);
    for (let i = 0; i < BOARD.cols; i++) {
      const col = (start + i) % BOARD.cols;
      const targetRow = columnTargetRow(col);
      if (targetRow >= 0) {
        // Chain drip: while a chain is running, new tiles are more likely to be
        // the letter the next word must start with — but only while fewer than
        // three of them are already on the board, so the board never floods
        // with one letter and the chain can never deadlock waiting on it.
        let opts;
        if (state.lastWord && state.chain > 0 && random() < 0.3) {
          const need = state.lastWord[state.lastWord.length - 1].toUpperCase();
          let have = 0;
          for (const t of state.tiles) if (t.letter === need) have += 1;
          if (have < 3) opts = { letter: need };
        }
        spawnTile(col, targetRow, opts);
        return true;
      }
    }
    return false;
  }

  // Recompute targetRow per column, packing settled/falling tiles to the bottom.
  function collapseColumns() {
    for (let col = 0; col < BOARD.cols; col++) {
      const colTiles = state.tiles
        .filter((t) => t.col === col && t.state !== 'dying')
        .sort((a, b) => b.targetRow - a.targetRow);
      let r = BOARD.rows - 1;
      for (const t of colTiles) {
        t.targetRow = r--;
        if (t.row !== t.targetRow) t.state = 'falling';
      }
    }
  }

  function fallSpeedFor() {
    if (state.mode === 'tower') return FLOORS[state.floor - 1].fallSpeed;
    if (state.mode === 'blitz') return 2.2;
    return 1.4; // zen
  }

  function spawnIntervalFor() {
    if (state.mode === 'tower') return FLOORS[state.floor - 1].spawnInterval;
    if (state.mode === 'blitz') return 0.9;
    return 1.3; // zen
  }

  function checkAchievements() {
    let earned = false;
    const earn = (id) => {
      if (!state.meta.achievements[id]) {
        state.meta.achievements[id] = true;
        state.newAchievements.push(id);
        const a = ACHIEVEMENTS.find((x) => x.id === id);
        if (a) {
          state.message = 'Achievement: ' + a.name + '!';
          state.messageKind = 'good';
          state.messageT = 2.5;
        }
        earned = true;
      }
    };
    if (state.totalForged >= 1) earn('first-word');
    if (state.chain >= 5) earn('chain-5');
    if (state.chain >= 10) earn('chain-10');
    if (longestForged >= 7) earn('long-7');
    if (state.stats.themeWords >= 5) earn('theme-5');
    if (state.meta.stars['5']) earn('floor-5');
    if (state.over && state.over.reason === 'win') earn('tower-win');
    if (state.mode === 'blitz' && state.score >= 1500) earn('blitz-1500');
    if (state.mode === 'zen' && state.stats.runWords >= 30) earn('zen-30');
    if (['wild', 'shuffle', 'freeze', 'clear'].every((k) => state.stats.runesUsed[k])) {
      earn('rune-master');
    }
    if (state.score >= 1000) earn('thousand');
    if (state.meta.totalWords >= 100) earn('collector');
    if (earned) {
      saveMeta();
      pendingEvents |= EVENT_ACHIEVEMENT;
    }
    return earned;
  }

  function endRun(reason) {
    if (state.over) return;
    state.runActive = false;
    const best = state.meta.best[state.mode] || 0;
    const newBest = state.score > best;
    if (newBest) state.meta.best[state.mode] = state.score;
    state.meta.totalScore += state.score;
    state.over = { reason, score: state.score, best: state.meta.best[state.mode], newBest };
    saveMeta();
    checkAchievements();
  }

  // Tower floor clear. Returns EVENT_FLOOR when a floor is cleared, else 0.
  function checkFloorClear() {
    if (state.mode !== 'tower' || !state.runActive || state.floorClear) return 0;
    if (state.floorScore < state.floorTarget) return 0;
    const stars = Math.max(1, Math.min(3, state.lives));
    const bonus = 100 * state.floor;
    state.floorClear = { floor: state.floor, stars, bonus };
    state.score += bonus;
    const key = String(state.floor);
    state.meta.stars[key] = Math.max(state.meta.stars[key] || 0, stars);
    saveMeta();
    state.runActive = false;
    state.message = 'Floor ' + state.floor + ' clear! +' + bonus;
    state.messageKind = 'good';
    state.messageT = 2.5;
    checkAchievements();
    return EVENT_FLOOR;
  }

  function doAvalanche(col) {
    let events = EVENT_AVALANCHE;
    for (const t of state.tiles) {
      if (t.col === col && t.state !== 'dying') {
        burst(tileCenterX(t), tileCenterY(t), '#ff5a5a', 6);
        t.state = 'dying';
        t.dieT = 0.3;
      }
    }
    if (state.mode !== 'zen') state.lives -= 1;
    state.avalancheT = 0.6;
    state.shake = 0.4;
    state.message = 'Avalanche! Column cleared';
    state.messageKind = 'bad';
    state.messageT = 2;
    state.selected = [];
    state.spell = '';
    if (state.lives <= 0) {
      endRun('lives');
      events |= EVENT_OVER;
    }
    return events;
  }

  // ---- public API ----

  // Pre-fill the bottom two rows at the start of a run, so the player can spell
  // immediately instead of waiting for tiles to fall in one by one.
  function prefillBoard() {
    for (let col = 0; col < BOARD.cols; col++) {
      for (let r = BOARD.rows - 1; r >= BOARD.rows - 2; r--) {
        const tile = spawnTile(col, r);
        tile.row = r;
        tile.state = 'settled';
      }
    }
  }

  function startRun(modeId) {
    const mode = MODES.some((m) => m.id === modeId) ? modeId : 'tower';
    state.mode = mode;
    state.runActive = true;
    state.tiles = [];
    state.nextTileId = 1;
    state.selected = [];
    state.spell = '';
    state.lastWord = '';
    state.chain = 0;
    state.bestChain = 0;
    state.score = 0;
    state.floorScore = 0;
    state.floor = 1;
    state.floorTarget = FLOORS[0].target;
    state.theme = mode === 'tower' ? PACKS[0] : PACKS[Math.floor(random() * PACKS.length)];
    state.lives = mode === 'zen' ? 99 : 3;
    state.timeLeft = mode === 'blitz' ? 90 : 0;
    state.elapsed = 0;
    state.forge = 0;
    state.runes = [null, null, null, null];
    state.freezeT = 0;
    state.wordsForged = [];
    state.totalForged = 0;
    state.message = '';
    state.messageT = 0;
    state.messageKind = 'info';
    state.shake = 0;
    state.particles = [];
    state.floats = [];
    state.avalancheT = 0;
    state.floorClear = null;
    state.over = null;
    state.stats = { runesUsed: {}, themeWords: 0, runWords: 0 };
    state.newAchievements = [];
    spawnTimer = 0;
    runeCycleIdx = 0;
    longestForged = 0;
    pendingEvents = 0;
    state.meta.modesPlayed[mode] = (state.meta.modesPlayed[mode] || 0) + 1;
    prefillBoard();
    saveMeta();
  }

  function toTitle() {
    state.runActive = false;
    state.tiles = [];
    state.selected = [];
    state.spell = '';
    state.floorClear = null;
    state.over = null;
    state.message = '';
    state.messageT = 0;
  }

  function step(dt) {
    if (!state.runActive) return 0;
    let events = pendingEvents;
    pendingEvents = 0;

    state.elapsed += dt;

    if (state.freezeT > 0) state.freezeT = Math.max(0, state.freezeT - dt);

    // Spawning (paused while frozen).
    if (state.freezeT <= 0) {
      spawnTimer += dt;
      const interval = spawnIntervalFor();
      let guard = 0;
      while (spawnTimer >= interval && guard < 8) {
        spawnTimer -= interval;
        spawnRandomTile();
        guard++;
      }
      if (spawnTimer >= interval) spawnTimer = 0;
    }

    // Falling / dying.
    const speed = fallSpeedFor();
    for (const t of state.tiles) {
      if (t.state === 'falling') {
        t.row += speed * dt;
        if (t.row >= t.targetRow) {
          t.row = t.targetRow;
          t.state = 'settled';
          if (t.targetRow <= DANGER_ROW) {
            events |= doAvalanche(t.col);
            if (!state.runActive) break;
          }
        }
      } else if (t.state === 'dying') {
        t.dieT -= dt;
      }
    }
    if (state.tiles.some((t) => t.state === 'dying' && t.dieT <= 0)) {
      state.tiles = state.tiles.filter((t) => !(t.state === 'dying' && t.dieT <= 0));
    }

    // Blitz timer.
    if (state.runActive && state.mode === 'blitz') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        endRun('time');
        events |= EVENT_OVER;
      }
    }

    // Particles / floats.
    for (const p of state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floats) {
      f.life -= dt;
      f.y -= 30 * dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);

    // Decays.
    if (state.messageT > 0) state.messageT -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.avalancheT > 0) state.avalancheT -= dt;

    if (state.runActive) events |= checkFloorClear();

    return events;
  }

  function selectTile(id) {
    const t = tileById(id);
    if (!t || t.state === 'dying') return false;
    const i = state.selected.indexOf(id);
    if (i >= 0) {
      state.selected.splice(i, 1);
    } else {
      if (state.selected.length >= 7) return false;
      state.selected.push(id);
    }
    updateSpell();
    return true;
  }

  function selectTileAt(x, y) {
    for (const t of state.tiles) {
      if (t.state === 'dying') continue;
      const px = BOARD.x + t.col * (BOARD.tile + BOARD.gap);
      const py = BOARD.y + t.row * (BOARD.tile + BOARD.gap);
      if (x >= px && x < px + BOARD.tile && y >= py && y < py + BOARD.tile) {
        return selectTile(t.id);
      }
    }
    return false;
  }

  function selectLetter(ch) {
    const c = String(ch).toLowerCase();
    for (const t of state.tiles) {
      if (t.state !== 'dying' && !state.selected.includes(t.id) && t.letter.toLowerCase() === c) {
        return selectTile(t.id);
      }
    }
    return false;
  }

  function deselectTile(id) {
    const i = state.selected.indexOf(id);
    if (i < 0) return false;
    state.selected.splice(i, 1);
    updateSpell();
    return true;
  }

  function clearSelection() {
    state.selected = [];
    state.spell = '';
  }

  function backspace() {
    state.selected.pop();
    updateSpell();
  }

  function failSubmit(reason) {
    state.shake = 0.3;
    state.message = reason;
    state.messageKind = 'bad';
    state.messageT = 2;
    return { ok: false, reason, events: EVENT_INVALID };
  }

  function submitWord() {
    if (!state.runActive) return { ok: false, reason: 'Run not active', events: 0 };
    const spell = state.spell;
    if (!spell || spell.length < 3) {
      return failSubmit('Too short — words need 3+ letters');
    }
    let word = spell.toLowerCase();
    if (word.includes('★')) {
      const resolved = dictionary.resolveWild(word);
      if (!resolved) return failSubmit('Not a word');
      word = resolved;
    }
    if (!dictionary.isWord(word)) return failSubmit('Not a word');
    if (state.lastWord && word[0] !== state.lastWord[state.lastWord.length - 1]) {
      return failSubmit(
        "Chain: next word must start with '" +
          state.lastWord[state.lastWord.length - 1].toUpperCase() +
          "'",
      );
    }

    // Success: score the forged word.
    const tiles = state.selected.map(tileById).filter(Boolean);
    let base = 0;
    for (const t of tiles) base += t.value * (t.gold ? 3 : 1);
    const len = word.length;
    const theme = !!(state.theme && dictionary.themeOf(word) === state.theme.id);
    let points = Math.round(
      base *
        (1 + 0.25 * (len - 3)) *
        (1 + Math.min(state.chain, 20) * 0.1) *
        (theme ? 2 : 1),
    );

    const fx = tiles.length ? tileCenterX(tiles[0]) : BOARD.x;
    const fy = tiles.length ? tileCenterY(tiles[0]) : BOARD.y;
    for (const t of tiles) {
      burst(tileCenterX(t), tileCenterY(t), t.gold ? '#f5b942' : '#6ec6ff', 8);
      t.state = 'dying';
      t.dieT = 0.25;
    }
    collapseColumns();

    state.chain += 1;
    state.bestChain = Math.max(state.bestChain, state.chain);
    state.lastWord = word;
    state.score += points;
    if (state.mode === 'tower') state.floorScore += points;
    state.forge = Math.min(100, state.forge + len * 10);

    let events = EVENT_FORGE;
    if (state.forge >= 100) {
      state.forge -= 100;
      const slot = state.runes.findIndex((r) => r === null);
      if (slot >= 0) {
        state.runes[slot] = RUNE_ORDER[runeCycleIdx % RUNE_ORDER.length];
        runeCycleIdx += 1;
        events |= EVENT_RUNE;
      } else {
        state.score += 50;
        points += 50;
      }
    }

    if (theme) state.stats.themeWords += 1;
    if (len >= 7) longestForged = Math.max(longestForged, len);
    state.wordsForged.unshift({ word, points, theme });
    state.totalForged += 1;
    state.stats.runWords += 1;
    state.meta.totalWords += 1;

    if (state.mode === 'zen' && state.totalForged % 10 === 0) {
      let next = PACKS[Math.floor(random() * PACKS.length)];
      let guard = 0;
      while (PACKS.length > 1 && state.theme && next.id === state.theme.id && guard < 10) {
        next = PACKS[Math.floor(random() * PACKS.length)];
        guard++;
      }
      state.theme = next;
    }

    floatText(fx, fy, '+' + points, theme ? '#f5b942' : '#ffffff');
    state.message = '+' + points + ' ' + word.toUpperCase();
    state.messageKind = 'good';
    state.messageT = 1.5;
    clearSelection();

    if (checkAchievements()) events |= EVENT_ACHIEVEMENT;
    events |= checkFloorClear();
    saveMeta();
    return { ok: true, word, points, theme, events };
  }

  function useRune(slot) {
    if (!state.runActive) return { ok: false, reason: 'Run not active' };
    const rune = state.runes[slot];
    if (!rune) return { ok: false, reason: 'Empty rune slot' };

    if (rune === 'wild') {
      const start = Math.floor(random() * BOARD.cols);
      let placed = false;
      for (let i = 0; i < BOARD.cols; i++) {
        const col = (start + i) % BOARD.cols;
        const targetRow = columnTargetRow(col);
        if (targetRow >= 0) {
          spawnTile(col, targetRow, { wild: true });
          placed = true;
          break;
        }
      }
      if (!placed) return { ok: false, reason: 'Board is full' };
    } else if (rune === 'shuffle') {
      for (const t of state.tiles) {
        if (t.state === 'dying' || t.wild) continue;
        t.letter = dictionary.randomLetter(random);
        t.value = dictionary.letterValue(t.letter);
        t.gold = random() < 0.08;
      }
    } else if (rune === 'freeze') {
      state.freezeT = 8;
    } else if (rune === 'clear') {
      let tallest = -1;
      let tallestCount = 0;
      for (let col = 0; col < BOARD.cols; col++) {
        const count = state.tiles.filter((t) => t.col === col && t.state !== 'dying').length;
        if (count > tallestCount) {
          tallestCount = count;
          tallest = col;
        }
      }
      if (tallest < 0) return { ok: false, reason: 'Board is empty' };
      for (const t of state.tiles) {
        if (t.col === tallest && t.state !== 'dying') {
          burst(tileCenterX(t), tileCenterY(t), '#9d8cff', 6);
          t.state = 'dying';
          t.dieT = 0.25;
        }
      }
      collapseColumns();
    }

    state.runes[slot] = null;
    state.stats.runesUsed[rune] = (state.stats.runesUsed[rune] || 0) + 1;
    checkAchievements();
    return { ok: true, kind: rune };
  }

  function toggleMute() {
    state.meta.muted = !state.meta.muted;
    saveMeta();
    return state.meta.muted;
  }

  function quitToTitle() {
    saveMeta();
    toTitle();
  }

  function nextFloor() {
    if (state.mode !== 'tower') return 0;
    if (state.floor >= 10) {
      state.floorClear = null;
      endRun('win');
      return EVENT_WIN | EVENT_OVER;
    }
    state.floor += 1;
    const f = FLOORS[state.floor - 1];
    state.floorTarget = f.target;
    state.theme = PACKS[(state.floor - 1) % PACKS.length];
    state.floorScore = 0;
    state.floorClear = null;
    // Clear the bottom 2 rows to make room for the next floor.
    for (const t of state.tiles) {
      if (t.targetRow >= BOARD.rows - 2 && t.state !== 'dying') {
        burst(tileCenterX(t), tileCenterY(t), '#6ec6ff', 5);
        t.state = 'dying';
        t.dieT = 0.25;
      }
    }
    collapseColumns();
    state.runActive = true;
    return 0;
  }

  return {
    state,
    startRun,
    toTitle,
    step,
    selectTile,
    selectTileAt,
    selectLetter,
    deselectTile,
    clearSelection,
    backspace,
    submitWord,
    useRune,
    toggleMute,
    quitToTitle,
    nextFloor,
    loadMeta,
    saveMeta,
  };
}
