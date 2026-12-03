// sound.js — tiny WebAudio bleeps, no audio files: a pickup blip, a
// bolt-on fanfare, countdown beeps and an engine hum whose pitch
// follows speed. Silent until the player first presses a key or
// clicks (browsers block audio before a gesture).

let ctx = null;
let hum = null;
let humGain = null;

export function unlockSound() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      hum = ctx.createOscillator();
      hum.type = "sawtooth";
      hum.frequency.value = 55;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 320;
      hum.connect(filter).connect(humGain).connect(ctx.destination);
      hum.start();
    }
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    ctx = null; // no audio, no crash: the game plays silent
  }
}

function blip(freq, seconds, type, volume) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // ignore: sound is decoration
  }
}

export function playPickup() { blip(880, 0.09, "square", 0.05); }
export function playBoltOn() {
  blip(523, 0.12, "square", 0.06);
  setTimeout(() => blip(784, 0.18, "square", 0.06), 90);
}
export function playBeep(final) { blip(final ? 1046 : 659, final ? 0.35 : 0.15, "sine", 0.08); }
export function playFinish() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22, "triangle", 0.07), i * 110));
}

export function setEngine(speedKmh) {
  if (!ctx || !hum || !humGain) return;
  try {
    hum.frequency.value = 55 + speedKmh * 0.55;
    humGain.gain.value = speedKmh > 5 ? 0.018 : 0;
  } catch {
    // ignore
  }
}
