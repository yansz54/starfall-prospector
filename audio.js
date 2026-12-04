// STARFALL PROSPECTOR — audio.js
// Original sounds, synthesised live with WebAudio: no audio files, nothing to load.
// A thrust hum, a scan ping, a discovery chime, a coin tick. Silent until the first
// key or click (browsers demand a gesture), and a mute toggle on M... no — M is the
// map. Mute is the U key.

export function createAudio() {
  return { ctx: null, muted: false, thrustOsc: null, thrustGain: null };
}

function ensureCtx(audio) {
  if (!audio.ctx) {
    try {
      audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audio.ctx = null;
    }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}

export function unlockAudio(audio) {
  ensureCtx(audio);
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function playScan(audio) {
  tone(audio, 880, 0.5, 'sine', 0.07, 220);
  setTimeout(() => tone(audio, 1320, 0.3, 'sine', 0.05, 440), 90);
}

export function playDiscovery(audio) {
  tone(audio, 523, 0.25, 'triangle', 0.09);
  setTimeout(() => tone(audio, 659, 0.25, 'triangle', 0.09), 110);
  setTimeout(() => tone(audio, 784, 0.4, 'triangle', 0.09), 220);
}

export function playCoin(audio) {
  tone(audio, 988, 0.12, 'square', 0.05);
  setTimeout(() => tone(audio, 1319, 0.18, 'square', 0.05), 70);
}

export function playMine(audio) {
  tone(audio, 220, 0.1, 'sawtooth', 0.04, 180);
}

export function playThud(audio) {
  tone(audio, 90, 0.25, 'sawtooth', 0.1, 50);
}

export function playClick(audio) {
  tone(audio, 660, 0.06, 'square', 0.04);
}

// A soft thrust hum while the engine burns, off when it stops.
export function setThrustHum(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (on && !audio.thrustOsc) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.025;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    audio.thrustOsc = osc; audio.thrustGain = gain;
  } else if (!on && audio.thrustOsc) {
    try { audio.thrustOsc.stop(); } catch { /* already stopped */ }
    audio.thrustOsc = null; audio.thrustGain = null;
  }
}
