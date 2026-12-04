// LEXIFALL — input.js
// Keyboard + pointer input, drained as action objects by main.js.
// Pointer coords are converted to logical 1280x720 field coords.
// main.js should call setView(scale, offsetX, offsetY) (CSS pixels, from
// the renderer's getView()) after resize so letterboxed clicks map exactly;
// without setView we assume the canvas element maps 1:1 onto the field.

import { FIELD } from './config.js';

export function createInput(canvas) {
  const queue = [];
  let view = null; // { scale, offsetX, offsetY } in CSS pixels, or null

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (view && view.scale > 0) {
      return {
        x: (clientX - rect.left - view.offsetX) / view.scale,
        y: (clientY - rect.top - view.offsetY) / view.scale,
      };
    }
    const w = rect.width || FIELD.width;
    const h = rect.height || FIELD.height;
    return {
      x: ((clientX - rect.left) * FIELD.width) / w,
      y: ((clientY - rect.top) * FIELD.height) / h,
    };
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.code;
    if (k === 'Space') {
      e.preventDefault();
      if (!e.repeat) queue.push({ kind: 'space' });
      return;
    }
    if (k === 'Enter') {
      if (!e.repeat) queue.push({ kind: 'enter' });
      return;
    }
    if (k === 'Backspace') {
      e.preventDefault();
      if (!e.repeat) queue.push({ kind: 'backspace' });
      return;
    }
    if (k === 'Escape') {
      if (!e.repeat) queue.push({ kind: 'escape' });
      return;
    }
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
      return;
    }
    if (k === 'KeyP') {
      if (!e.repeat) queue.push({ kind: 'pause' });
      return;
    }
    if (k === 'KeyM') {
      if (!e.repeat) queue.push({ kind: 'mute' });
      return;
    }
    if (k === 'KeyH') {
      if (!e.repeat) queue.push({ kind: 'howto' });
      return;
    }
    if (k.length === 6 && k.slice(0, 5) === 'Digit') {
      const n = Number(k.slice(5));
      if (n >= 1 && n <= 4 && !e.repeat) queue.push({ kind: 'rune', slot: n - 1 });
      return;
    }
    if (/^Key[A-Z]$/.test(k)) {
      if (!e.repeat) queue.push({ kind: 'letter', ch: k.slice(3) });
    }
  }

  function onPointer(e) {
    const p = toLogical(e.clientX, e.clientY);
    queue.push({ kind: 'click', x: p.x, y: p.y });
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', onKey);
  }
  if (canvas && canvas.addEventListener) {
    canvas.addEventListener('pointerdown', onPointer);
  }

  return {
    // Drain and return all queued actions (empties the queue).
    takeActions() {
      return queue.splice(0, queue.length);
    },
    // Renderer view in CSS pixels: scale + letterbox offsets.
    setView(scale, offsetX, offsetY) {
      view = { scale, offsetX, offsetY };
    },
    clearView() {
      view = null;
    },
  };
}
