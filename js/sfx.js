// Pure WebAudio synthesized sound effects (no external files, no dependencies).

const STORAGE_KEY = 'bk-ses';
const MASTER_VOL = 0.35;

let muted = false;
try {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  if (saved === '0' || saved === 'false' || saved === 'muted') {
    muted = true;
  }
} catch {
  // Ignore storage errors (private browsing, sandboxed iframes, etc.).
}

let audioCtx = null;
let masterGain = null;
let noiseBuffer = null;

function ensureAudio() {
  if (muted) return null;
  try {
    if (!audioCtx) {
      const Ctx = typeof window !== 'undefined'
        ? (window.AudioContext || window.webkitAudioContext)
        : null;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : MASTER_VOL, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      const p = audioCtx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(ctx, {
  type = 'sine',
  freq = 440,
  endFreq = null,
  start = 0,
  dur = 0.15,
  attack = 0.008,
  gain = 0.5,
  filterFreq = null,
}) {
  const t0 = ctx.currentTime + start;
  const t1 = t0 + Math.max(0.015, dur);

  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
  }

  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.4));
  env.gain.exponentialRampToValueAtTime(0.0001, t1);

  if (filterFreq !== null) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(masterGain);
  osc.start(t0);
  osc.stop(t1 + 0.02);
}

function playNoise(ctx, {
  start = 0,
  dur = 0.025,
  bandFreq = 1800,
  q = 2.5,
  gain = 0.5,
}) {
  const t0 = ctx.currentTime + start;
  const t1 = t0 + Math.max(0.008, dur);

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(bandFreq, t0);
  filter.Q.setValueAtTime(q, t0);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, t1);

  src.connect(filter);
  filter.connect(env);
  env.connect(masterGain);
  src.start(t0);
  src.stop(t1 + 0.01);
}

function safePlay(fn) {
  try {
    const ctx = ensureAudio();
    if (!ctx) return;
    fn(ctx);
  } catch {
    // Never throw if audio is blocked or unavailable.
  }
}

export function setMuted(b) {
  muted = Boolean(b);
  dispatchEvent(new Event('bk-ses')); // çalan opening de sussun
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, muted ? '0' : '1');
    }
  } catch {
    // Ignore storage errors.
  }
  try {
    if (audioCtx && masterGain) {
      masterGain.gain.setValueAtTime(muted ? 0 : MASTER_VOL, audioCtx.currentTime);
    }
  } catch {
    // Ignore audio context state errors.
  }
}

export function isMuted() {
  return muted;
}

export const sfx = {
  // Short plastic clack like a Guess Who tile snapping down
  flip() {
    safePlay((ctx) => {
      playNoise(ctx, { start: 0, dur: 0.024, bandFreq: 1850, q: 2.2, gain: 0.65 });
      playTone(ctx, {
        type: 'triangle',
        freq: 390,
        endFreq: 125,
        start: 0,
        dur: 0.048,
        attack: 0.002,
        gain: 0.55,
      });
      // Subtle plastic hinge settle bounce
      playNoise(ctx, { start: 0.032, dur: 0.016, bandFreq: 2300, q: 3.0, gain: 0.25 });
      playTone(ctx, {
        type: 'triangle',
        freq: 480,
        endFreq: 210,
        start: 0.032,
        dur: 0.024,
        attack: 0.002,
        gain: 0.22,
      });
    });
  },

  // Lighter upward clack when flipping a tile back up
  unflip() {
    safePlay((ctx) => {
      playNoise(ctx, { start: 0, dur: 0.016, bandFreq: 2700, q: 3.2, gain: 0.42 });
      playTone(ctx, {
        type: 'triangle',
        freq: 330,
        endFreq: 540,
        start: 0,
        dur: 0.038,
        attack: 0.002,
        gain: 0.34,
      });
    });
  },

  // Friendly two-note chime
  turn() {
    safePlay((ctx) => {
      playTone(ctx, { type: 'sine', freq: 659.25, start: 0, dur: 0.24, attack: 0.008, gain: 0.45 });
      playTone(ctx, { type: 'triangle', freq: 1318.5, start: 0, dur: 0.14, attack: 0.006, gain: 0.1 });
      playTone(ctx, { type: 'sine', freq: 880, start: 0.095, dur: 0.34, attack: 0.008, gain: 0.48 });
      playTone(ctx, { type: 'triangle', freq: 1760, start: 0.095, dur: 0.18, attack: 0.006, gain: 0.1 });
    });
  },

  // Soft clock tick
  tick() {
    safePlay((ctx) => {
      playNoise(ctx, { start: 0, dur: 0.012, bandFreq: 2400, q: 5.0, gain: 0.32 });
      playTone(ctx, {
        type: 'sine',
        freq: 1180,
        endFreq: 860,
        start: 0,
        dur: 0.02,
        attack: 0.001,
        gain: 0.22,
      });
    });
  },

  // Funny descending wobble
  wrong() {
    safePlay((ctx) => {
      const t0 = ctx.currentTime;
      const dur = 0.44;
      const tMid = t0 + 0.19;
      const tEnd = t0 + dur;

      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(360, t0);
      osc.frequency.exponentialRampToValueAtTime(275, tMid);
      osc.frequency.setValueAtTime(260, tMid + 0.02);
      osc.frequency.exponentialRampToValueAtTime(155, tEnd);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(14, t0);
      lfoGain.gain.setValueAtTime(16, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1050, t0);
      filter.frequency.exponentialRampToValueAtTime(480, tEnd);

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.42, t0 + 0.015);
      env.gain.setValueAtTime(0.36, tMid);
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      osc.connect(filter);
      filter.connect(env);
      env.connect(masterGain);

      lfo.start(t0);
      osc.start(t0);
      lfo.stop(tEnd + 0.02);
      osc.stop(tEnd + 0.02);
    });
  },

  // Bright ascending arpeggio
  correct() {
    safePlay((ctx) => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const start = i * 0.065;
        const isLast = i === notes.length - 1;
        playTone(ctx, {
          type: 'triangle',
          freq,
          start,
          dur: isLast ? 0.42 : 0.2,
          attack: 0.007,
          gain: isLast ? 0.5 : 0.4,
        });
        playTone(ctx, {
          type: 'sine',
          freq: freq * 2,
          start,
          dur: isLast ? 0.24 : 0.1,
          attack: 0.005,
          gain: 0.1,
        });
      });
    });
  },

  // ~2s celebratory fanfare
  win() {
    safePlay((ctx) => {
      const brass = (freq, start, dur, gain = 0.28) => {
        playTone(ctx, {
          type: 'triangle',
          freq,
          start,
          dur,
          attack: 0.012,
          gain,
        });
        playTone(ctx, {
          type: 'sawtooth',
          freq,
          start,
          dur,
          attack: 0.015,
          gain: gain * 0.35,
          filterFreq: 2400,
        });
      };

      // Opening triumphant triplet run
      brass(523.25, 0.00, 0.12, 0.30); // C5
      brass(659.25, 0.13, 0.12, 0.30); // E5
      brass(783.99, 0.26, 0.12, 0.32); // G5

      // First peak chord
      brass(1046.50, 0.40, 0.28, 0.34); // C6
      brass(659.25, 0.40, 0.26, 0.18);  // E5
      brass(783.99, 0.40, 0.26, 0.18);  // G5

      // Rising bridge
      brass(783.99, 0.70, 0.12, 0.30); // G5
      brass(880.00, 0.84, 0.12, 0.30); // A5
      brass(987.77, 0.98, 0.13, 0.32); // B5

      // Grand final chord + sparkle
      brass(523.25, 1.14, 0.88, 0.22);  // C5
      brass(659.25, 1.14, 0.88, 0.20);  // E5
      brass(783.99, 1.14, 0.88, 0.22);  // G5
      brass(1046.50, 1.14, 0.92, 0.32); // C6
      playTone(ctx, {
        type: 'sine',
        freq: 1318.51, // E6 sparkle
        start: 1.24,
        dur: 0.75,
        attack: 0.015,
        gain: 0.16,
      });
      playTone(ctx, {
        type: 'sine',
        freq: 1567.98, // G6 sparkle
        start: 1.36,
        dur: 0.66,
        attack: 0.015,
        gain: 0.14,
      });
    });
  },

  // Welcoming player-join bubble chime
  join() {
    safePlay((ctx) => {
      playTone(ctx, { type: 'sine', freq: 392.0, start: 0, dur: 0.14, attack: 0.008, gain: 0.38 });
      playTone(ctx, { type: 'sine', freq: 587.33, start: 0.06, dur: 0.16, attack: 0.008, gain: 0.40 });
      playTone(ctx, { type: 'sine', freq: 783.99, start: 0.12, dur: 0.24, attack: 0.008, gain: 0.44 });
    });
  },

  // Cute crisp UI bubble pop
  pop() {
    safePlay((ctx) => {
      playTone(ctx, {
        type: 'sine',
        freq: 290,
        endFreq: 660,
        start: 0,
        dur: 0.055,
        attack: 0.004,
        gain: 0.42,
      });
    });
  },
};
