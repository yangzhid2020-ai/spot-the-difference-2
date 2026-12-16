// All effects are cooked up live with WebAudio, so the game ships zero
// sound files: paper rustles, a find chime that climbs with your streak,
// a sour buzz for a bad guess, a rubber-stamp thud, a closing arpeggio.

let sharedContext = null;
let silenced = false;

export function setMuted(value) {
  silenced = value;
}

export function isMuted() {
  return silenced;
}

// Lazily build (and wake) the one AudioContext everything shares.
function ensureContext() {
  if (!sharedContext) {
    const Constructor = window.AudioContext || window.webkitAudioContext;
    if (!Constructor) return null;
    sharedContext = new Constructor();
  }
  if (sharedContext.state === 'suspended') sharedContext.resume();
  return sharedContext;
}

// One enveloped oscillator blip; optionally glides to another pitch.
function playTone(freq, seconds, wave = 'sine', peak = 0.16, glideTo = null, wait = 0) {
  if (silenced) return;
  const ac = ensureContext();
  if (!ac) return;
  const startAt = ac.currentTime + wait;
  const voice = ac.createOscillator();
  const envelope = ac.createGain();
  voice.type = wave;
  voice.frequency.setValueAtTime(freq, startAt);
  if (glideTo) voice.frequency.exponentialRampToValueAtTime(glideTo, startAt + seconds);
  envelope.gain.setValueAtTime(0, startAt);
  envelope.gain.linearRampToValueAtTime(peak, startAt + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + seconds);
  voice.connect(envelope).connect(ac.destination);
  voice.start(startAt);
  voice.stop(startAt + seconds + 0.05);
}

// Filtered white-noise puff with a decaying tail, for paper and stamps.
function playNoise(seconds, peak = 0.08, wait = 0, cutoff = 1200) {
  if (silenced) return;
  const ac = ensureContext();
  if (!ac) return;
  const startAt = ac.currentTime + wait;
  const frames = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const clip = ac.createBuffer(1, frames, ac.sampleRate);
  const samples = clip.getChannelData(0);
  for (let i = 0; i < frames; i++) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  }
  const source = ac.createBufferSource();
  source.buffer = clip;
  const muffle = ac.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = cutoff;
  const level = ac.createGain();
  level.gain.value = peak;
  source.connect(muffle).connect(level).connect(ac.destination);
  source.start(startAt);
}

export const sfx = {
  click() {
    playNoise(0.05, 0.05, 0, 2400);
    playTone(620, 0.06, 'triangle', 0.06);
  },
  paper() {
    playNoise(0.22, 0.07, 0, 900);
  },
  find(combo = 0) {
    // Each streak step nudges the ding up a semitone, capped at eight.
    const root = 880 * Math.pow(2, Math.min(combo, 8) / 12);
    playTone(root, 0.28, 'sine', 0.18);
    playTone(root * 1.5, 0.34, 'sine', 0.12, null, 0.05);
    playNoise(0.06, 0.04, 0, 4000);
  },
  miss() {
    playTone(160, 0.22, 'sawtooth', 0.07, 110);
  },
  hint() {
    playTone(523, 0.16, 'triangle', 0.12);
    playTone(784, 0.22, 'triangle', 0.12, null, 0.12);
  },
  stamp() {
    playNoise(0.12, 0.22, 0, 500);
    playTone(90, 0.18, 'sine', 0.22, 55);
  },
  win() {
    [523, 659, 784, 1047].forEach((note, i) => {
      playTone(note, 0.4, 'triangle', 0.14, null, i * 0.11);
    });
    sfx.stamp();
  },
  lose() {
    [392, 330, 262].forEach((note, i) => {
      playTone(note, 0.34, 'triangle', 0.12, null, i * 0.16);
    });
  },
  tick() {
    playTone(1150, 0.05, 'square', 0.035);
  },
};
