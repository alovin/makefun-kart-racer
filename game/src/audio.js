// Tiny synthesized sound: engine hum, pickups, boosts, spins, fanfare.
// No audio files — everything is oscillators and filtered noise.
let ctx = null;
let engineOsc = null;
let engineGain = null;
export let muted = false;

export function toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; }
  }
  if (ctx.state === "suspended") ctx.resume();
  return true;
}

function blip(freq, dur, type = "sine", vol = 0.16, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  count(final) { blip(final ? 880 : 440, final ? 0.5 : 0.18, "square", 0.12); },
  pickup() { blip(660, 0.12, "triangle", 0.18, 990); blip(990, 0.16, "triangle", 0.14, 1320, 0.09); },
  boost() { blip(220, 0.45, "sawtooth", 0.10, 880); },
  spin() { blip(700, 0.5, "square", 0.12, 140); },
  bump() { blip(120, 0.12, "square", 0.16, 70); },
  lap() { blip(784, 0.14, "triangle", 0.16); blip(1047, 0.22, "triangle", 0.16, null, 0.13); },
  finish(win) {
    const notes = win ? [523, 659, 784, 1047] : [392, 330, 262];
    notes.forEach((n, i) => blip(n, 0.32, "triangle", 0.18, null, i * 0.16));
  },
};

export function engine(speedRatio, racing) {
  if (muted || !racing) { if (engineGain) engineGain.gain.value = 0; return; }
  if (!ensure()) return;
  if (!engineOsc) {
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 700;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineGain.gain.value = 0;
    engineOsc.start();
  }
  engineOsc.frequency.value = 70 + speedRatio * 190;
  engineGain.gain.value = 0.035;
}
