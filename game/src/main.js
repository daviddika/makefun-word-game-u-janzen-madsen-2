// Boot and the one loop: actions are read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between seven screens: title, howto, vault, play,
// paused, floorclear and over.
//
// ?seed=N fixes the falling pattern. ?shot=start|howto|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { META_KEY, PALETTES, STEP } from './config.js';
import { buildDictionary } from './dictionary.js';
import { createRandom } from './random.js';
import {
  EVENT_ACHIEVEMENT,
  EVENT_AVALANCHE,
  EVENT_FLOOR,
  EVENT_FORGE,
  EVENT_INVALID,
  EVENT_OVER,
  EVENT_RUNE,
  EVENT_WIN,
  createWorld,
} from './world.js';
import {
  SCREEN_FLOORCLEAR,
  SCREEN_HOWTO,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_VAULT,
  buttonsFor,
  createRenderer,
} from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const dictionary = buildDictionary();
const random = createRandom(seed);
const world = createWorld(random, dictionary);
const renderer = createRenderer(canvas);

/** Persist the world's meta (palette, mute) however the world offers: its own saver, else localStorage. */
function saveMeta() {
  if (typeof world.saveMeta === 'function') {
    world.saveMeta();
    return;
  }
  try {
    window.localStorage.setItem(META_KEY, JSON.stringify(world.state.meta ?? {}));
  } catch {
    // Storage can be off (private windows): the choice then lasts this visit only.
  }
}

/** Total stars earned, summed from meta.stars the way the renderer counts them. */
function totalStars() {
  const stars = world.state.meta?.stars;
  if (!stars || typeof stars !== 'object') return 0;
  return Object.values(stars).reduce((n, v) => n + (Number(v) || 0), 0);
}

/** Whether palette `index` is unlocked: total stars earned vs its star cost. */
function paletteUnlocked(index) {
  const cost = (Array.isArray(PALETTES) && PALETTES[index] && PALETTES[index].stars) || 0;
  return totalStars() >= cost;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world.state, scene.screen, {});
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  audio.setMuted(Boolean(world.state.meta?.muted));
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastTickSecond = -1;
  let unlocked = false;

  // Screen readers (and anyone watching the page's text) hear screen changes and forge results.
  function announce(message) {
    status.textContent = message;
  }

  function unlockAudioOnce() {
    if (!unlocked) {
      unlocked = true;
      audio.unlock();
    }
  }

  function toggleMute() {
    world.toggleMute();
    audio.setMuted(Boolean(world.state.meta?.muted));
    announce(world.state.meta?.muted ? 'Sound off.' : 'Sound on.');
  }

  function beginRun(modeId) {
    world.startRun(modeId);
    screen = SCREEN_PLAY;
    accumulator = 0;
    lastTickSecond = -1;
    audio.startMusic(modeId);
    announce(`Playing ${modeId} mode. Forge words from the falling tiles.`);
  }

  function backToTitle() {
    world.toTitle();
    screen = SCREEN_TITLE;
    announce('LEXIFALL. Press Space or click a mode to start.');
  }

  function quitToTitle() {
    world.quitToTitle();
    screen = SCREEN_TITLE;
    audio.stopMusic();
    announce('Back at the title screen.');
  }

  function doNextFloor() {
    world.nextFloor();
    accumulator = 0;
    if (world.state.over) {
      screen = SCREEN_OVER;
      audio.stopMusic();
      announce(`Game over. Score ${world.state.score}.`);
    } else {
      screen = SCREEN_PLAY;
      announce(`Floor ${world.state.floor}.`);
    }
  }

  function submit() {
    const result = world.submitWord();
    if (result && result.ok) {
      audio.sfx('forge');
      announce(`Forged ${result.word} for ${result.points} points.`);
    } else {
      audio.sfx('invalid');
      if (result && result.reason) announce(result.reason);
    }
  }

  function useRuneSlot(slot) {
    const result = world.useRune(slot);
    if (result && result.ok) {
      audio.sfx('rune');
      if (result.kind) announce(`Rune: ${result.kind}.`);
    } else {
      audio.sfx('click');
      if (result && result.reason) announce(result.reason);
    }
  }

  function handleButton(id) {
    switch (id) {
      case 'start-tower':
        beginRun('tower');
        break;
      case 'start-blitz':
        beginRun('blitz');
        break;
      case 'start-zen':
        beginRun('zen');
        break;
      case 'howto':
        screen = SCREEN_HOWTO;
        announce('How to play.');
        break;
      case 'vault':
        screen = SCREEN_VAULT;
        announce('Palette vault.');
        break;
      case 'mute':
        toggleMute();
        break;
      case 'back':
        screen = SCREEN_TITLE;
        announce('Back at the title screen.');
        break;
      case 'pause':
        screen = SCREEN_PAUSED;
        announce('Paused.');
        break;
      case 'forge':
        submit();
        break;
      case 'clear-sel':
        world.clearSelection();
        break;
      case 'resume':
        screen = SCREEN_PLAY;
        announce('Playing.');
        break;
      case 'quit':
        quitToTitle();
        break;
      case 'next-floor':
        doNextFloor();
        break;
      case 'again':
        beginRun(world.state.mode);
        break;
      case 'title':
        backToTitle();
        break;
      default: {
        if (id.startsWith('palette-')) {
          const index = Number.parseInt(id.slice('palette-'.length), 10);
          if (Number.isInteger(index) && paletteUnlocked(index)) {
            world.state.meta.palette = index;
            saveMeta();
            announce(`Palette ${index + 1} selected.`);
          } else {
            announce('That palette is still locked.');
          }
        } else if (id.startsWith('rune-')) {
          const slot = Number.parseInt(id.slice('rune-'.length), 10);
          if (Number.isInteger(slot)) useRuneSlot(slot);
        }
        break;
      }
    }
  }

  function handleClick(x, y) {
    const buttons = buttonsFor(screen, world.state, {});
    const hit = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) {
      audio.sfx('click');
      handleButton(hit.id);
      return;
    }
    if (screen === SCREEN_PLAY && world.selectTileAt(x, y)) audio.sfx('select');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions.length > 0) unlockAudioOnce();
    for (const action of actions) {
      switch (action.kind) {
        case 'click':
          handleClick(action.x, action.y);
          break;
        case 'letter':
          if (screen === SCREEN_PLAY) {
            audio.sfx(world.selectLetter(action.ch) ? 'select' : 'invalid');
          }
          break;
        case 'enter':
          if (screen === SCREEN_PLAY) submit();
          break;
        case 'backspace':
          if (screen === SCREEN_PLAY) world.backspace();
          break;
        case 'escape':
          if (screen === SCREEN_HOWTO || screen === SCREEN_VAULT) {
            screen = SCREEN_TITLE;
            announce('Back at the title screen.');
          } else if (screen === SCREEN_PLAY) {
            screen = SCREEN_PAUSED;
            announce('Paused.');
          } else if (screen === SCREEN_PAUSED) {
            screen = SCREEN_PLAY;
            announce('Playing.');
          }
          break;
        case 'space':
          if (screen === SCREEN_TITLE) beginRun('tower');
          else if (screen === SCREEN_PAUSED) {
            screen = SCREEN_PLAY;
            announce('Playing.');
          } else if (screen === SCREEN_FLOORCLEAR) doNextFloor();
          else if (screen === SCREEN_OVER) beginRun(world.state.mode);
          break;
        case 'pause':
          if (screen === SCREEN_PLAY) {
            screen = SCREEN_PAUSED;
            announce('Paused.');
          } else if (screen === SCREEN_PAUSED) {
            screen = SCREEN_PLAY;
            announce('Playing.');
          }
          break;
        case 'mute':
          toggleMute();
          break;
        case 'howto':
          if (screen === SCREEN_TITLE) {
            screen = SCREEN_HOWTO;
            announce('How to play.');
          } else if (screen === SCREEN_HOWTO || screen === SCREEN_VAULT) {
            screen = SCREEN_TITLE;
            announce('Back at the title screen.');
          }
          break;
        case 'rune':
          if (screen === SCREEN_PLAY) useRuneSlot(action.slot);
          break;
        default:
          break;
      }
    }
  }

  function stepWorld() {
    const events = world.step(STEP) || 0;
    // The floor-clear chime is played once per step even when both the FLOOR event
    // and the floorClear flag arrive together.
    let levelPlayed = false;
    if (events & EVENT_FORGE) audio.sfx('forge');
    if (events & EVENT_INVALID) audio.sfx('invalid');
    if (events & EVENT_AVALANCHE) audio.sfx('avalanche');
    if (events & EVENT_FLOOR) {
      audio.sfx('level');
      levelPlayed = true;
    }
    if (events & EVENT_RUNE) audio.sfx('rune');
    if (events & EVENT_WIN) {
      audio.sfx('level');
      levelPlayed = true;
    }
    if (events & EVENT_ACHIEVEMENT) audio.sfx('achievement');
    if (events & EVENT_OVER) {
      audio.sfx('over');
      audio.stopMusic();
    }
    // Achievements are already messaged by the world; just clear the queue.
    if (Array.isArray(world.state.newAchievements)) world.state.newAchievements.length = 0;
    // Blitz countdown ticks in the last ten seconds, once per whole second.
    if (world.state.mode === 'blitz' && typeof world.state.timeLeft === 'number' && world.state.timeLeft <= 10) {
      const second = Math.ceil(world.state.timeLeft);
      if (second !== lastTickSecond) {
        lastTickSecond = second;
        audio.sfx('tick');
      }
    }
    if (world.state.floorClear && screen === SCREEN_PLAY) {
      screen = SCREEN_FLOORCLEAR;
      if (!levelPlayed) audio.sfx('level');
      announce(`Floor ${world.state.floor} clear.`);
    }
    if (world.state.over && screen === SCREEN_PLAY) {
      screen = SCREEN_OVER;
      announce(`Game over. Score ${world.state.score}.`);
    }
  }

  // Keep the input's letterbox mapping in step with the renderer: without this,
  // clicks land in the wrong place whenever the window is not exactly 16:9.
  function syncInputView() {
    if (typeof renderer.getView === 'function' && typeof input.setView === 'function') {
      const v = renderer.getView();
      if (v) input.setView(v.scale, v.offsetX, v.offsetY);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        stepWorld();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, {});
    syncInputView();
  }

  // Leaving the tab pauses a running game rather than letting tiles fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('LEXIFALL. Press Space or click a mode to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
