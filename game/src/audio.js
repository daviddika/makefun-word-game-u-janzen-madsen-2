// LEXIFALL — audio.js
// WebAudio synth: no audio files, everything synthesized, volumes low.
// Every public method is guarded: if AudioContext is unavailable or the
// page is muted, calls are silent no-ops and never throw.

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let muted = false;
  let musicTimer = null;
  let nextNoteTime = 0;
  let step = 0;
  let musicMode = 'tower';

  function ensure() {
    try {
      if (!ctx) {
        const AC =
          typeof window !== 'undefined'
            ? window.AudioContext || window.webkitAudioContext
            : null;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ctx.destination);
        musicBus = ctx.createGain();
        musicBus.gain.value = 0.045;
        musicBus.connect(master);
      }
      if (ctx.state === 'suspended') {
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  // One enveloped oscillator note. `when` is an absolute ctx time.
  function tone(freq, dur, type, vol, when, slideTo, bus) {
    try {
      const c = ensure();
      if (!c) return;
      const t0 = typeof when === 'number' ? when : c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(bus || master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) {
      /* never throw from audio */
    }
  }

  const SFX = {
    select() {
      tone(660, 0.07, 'sine', 0.12);
    },
    click() {
      tone(820, 0.045, 'sine', 0.07);
    },
    forge() {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      tone(523.25, 0.12, 'triangle', 0.18, t);
      tone(659.25, 0.12, 'triangle', 0.18, t + 0.06);
      tone(783.99, 0.2, 'triangle', 0.2, t + 0.12);
    },
    invalid() {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      tone(160, 0.16, 'sawtooth', 0.1, t);
      tone(110, 0.18, 'sawtooth', 0.1, t + 0.05);
    },
    rune() {
      tone(880, 0.28, 'sine', 0.14, undefined, 1568);
    },
    level() {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        tone(f, 0.18, 'triangle', 0.18, t + i * 0.09),
      );
    },
    over() {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      [392, 329.63, 261.63, 196].forEach((f, i) =>
        tone(f, 0.26, 'triangle', 0.16, t + i * 0.14),
      );
    },
    avalanche() {
      tone(220, 0.5, 'sawtooth', 0.12, undefined, 55);
    },
    tick() {
      tone(1050, 0.035, 'sine', 0.07);
    },
    achievement() {
      const c = ensure();
      if (!c) return;
      const t = c.currentTime;
      tone(783.99, 0.16, 'sine', 0.16, t);
      tone(1174.66, 0.3, 'sine', 0.16, t + 0.1);
    },
  };

  // Quiet looping arpeggio. Roots / tempos differ per mode.
  // Scale degrees (semitones) of a bright pentatonic over the root.
  const MUSIC = {
    tower: { root: 220.0, bpm: 96, degrees: [0, 3, 5, 7, 10, 12, 15, 12] },
    blitz: { root: 246.94, bpm: 138, degrees: [0, 3, 5, 7, 10, 12, 10, 7] },
    zen: { root: 196.0, bpm: 66, degrees: [0, 5, 7, 12, 7, 5, 3, 0] },
  };

  function scheduleStep() {
    try {
      const c = ensure();
      if (!c || !musicTimer) return;
      const cfg = MUSIC[musicMode] || MUSIC.tower;
      const stepDur = 60 / cfg.bpm / 2; // 8th notes
      while (nextNoteTime < c.currentTime + 0.35) {
        const deg = cfg.degrees[step % cfg.degrees.length];
        const freq = cfg.root * Math.pow(2, deg / 12);
        // Soft pluck on the music bus; every 8th step a low root note.
        tone(freq, stepDur * 1.8, 'sine', 0.5, nextNoteTime, undefined, musicBus);
        if (step % 8 === 0) {
          tone(cfg.root / 2, stepDur * 3, 'sine', 0.35, nextNoteTime, undefined, musicBus);
        }
        nextNoteTime += stepDur;
        step += 1;
      }
    } catch (e) {
      /* never throw from audio */
    }
  }

  return {
    unlock() {
      ensure();
    },
    sfx(name) {
      try {
        if (muted) return;
        const fn = SFX[name];
        if (fn) fn();
      } catch (e) {
        /* never throw */
      }
    },
    setMuted(m) {
      muted = !!m;
      try {
        if (master && ctx) master.gain.value = muted ? 0 : 0.5;
      } catch (e) {
        /* never throw */
      }
    },
    isMuted() {
      return muted;
    },
    startMusic(mode) {
      try {
        const c = ensure();
        if (!c) return;
        this.stopMusic();
        musicMode = MUSIC[mode] ? mode : 'tower';
        step = 0;
        nextNoteTime = c.currentTime + 0.08;
        musicTimer = setInterval(scheduleStep, 110);
        scheduleStep();
      } catch (e) {
        /* never throw */
      }
    },
    stopMusic() {
      try {
        if (musicTimer !== null) {
          clearInterval(musicTimer);
          musicTimer = null;
        }
      } catch (e) {
        /* never throw */
      }
    },
  };
}
