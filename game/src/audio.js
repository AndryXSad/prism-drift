// All sound is synthesized with WebAudio: short oscillator blips, no audio
// files, nothing fetched. The context starts on the first gesture, so the
// game stays silent until the player touches it.
let context = null;
let muted = false;

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (context === null) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

function tone(freq, seconds, type, gainValue, slideTo) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + seconds);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export const audio = {
  unlock() {
    ensureContext();
  },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  // A catch chirps higher the longer the streak runs.
  catch(streak) {
    const base = 520 + Math.min(streak, 16) * 28;
    tone(base, 0.09, 'sine', 0.16);
    tone(base * 1.5, 0.12, 'sine', 0.1);
  },
  nova() {
    tone(660, 0.1, 'triangle', 0.18);
    setTimeout(() => tone(880, 0.1, 'triangle', 0.18), 70);
    setTimeout(() => tone(1320, 0.16, 'triangle', 0.16), 140);
  },
  miss() {
    tone(220, 0.14, 'sine', 0.08, 140);
  },
  hit() {
    tone(160, 0.3, 'sawtooth', 0.22, 55);
    tone(90, 0.35, 'square', 0.12, 40);
  },
  flare() {
    tone(320, 0.28, 'sine', 0.2, 980);
    tone(160, 0.22, 'triangle', 0.12, 640);
  },
  wave() {
    tone(392, 0.12, 'triangle', 0.14);
    setTimeout(() => tone(523, 0.12, 'triangle', 0.14), 110);
    setTimeout(() => tone(659, 0.2, 'triangle', 0.14), 220);
  },
  over() {
    tone(392, 0.25, 'triangle', 0.16, 370);
    setTimeout(() => tone(311, 0.25, 'triangle', 0.16, 294), 240);
    setTimeout(() => tone(233, 0.5, 'triangle', 0.16, 175), 480);
  },
  start() {
    tone(523, 0.1, 'triangle', 0.15);
    setTimeout(() => tone(784, 0.18, 'triangle', 0.15), 100);
  },
};
