// Lanternfall: the game's sounds, synthesised on the spot with Web Audio (no sound files).
// The audio context starts on the first key or click, as browsers require; M mutes.
(function () {
  'use strict';
  const LF = (globalThis.LF = globalThis.LF || {});
  let ctx = null;
  let master = null;
  let muted = false;

  function unlock() {
    if (ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }

  function tone(freq, start, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function hiss(start, dur, vol) {
    if (!ctx || muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(ctx.currentTime + start);
  }

  const SOUNDS = {
    select: () => tone(880, 0, 0.07, 'triangle', 0.25),
    deselect: () => tone(620, 0, 0.06, 'triangle', 0.18),
    deal: () => hiss(0, 0.07, 0.35),
    play: () => {
      tone(180, 0, 0.18, 'triangle', 0.5, 90);
      hiss(0, 0.09, 0.3);
    },
    flip: () => hiss(0, 0.05, 0.4),
    hit: () => {
      tone(220, 0, 0.32, 'sawtooth', 0.28, 70);
      hiss(0, 0.2, 0.25);
    },
    heal: () => {
      tone(523, 0, 0.18, 'sine', 0.3);
      tone(784, 0.09, 0.24, 'sine', 0.25);
    },
    spark: () => tone(1320, 0, 0.12, 'square', 0.12, 660),
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.11, 0.5, 'triangle', 0.3)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.5, 'sine', 0.3)),
    start: () => [392, 523, 659].forEach((f, i) => tone(f, i * 0.08, 0.3, 'triangle', 0.25)),
  };

  LF.audio = {
    unlock,
    play(name) {
      if (SOUNDS[name]) SOUNDS[name]();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
  };
})();
