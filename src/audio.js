let ctx;

function context() {
  if (typeof AudioContext === 'undefined') return null;
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

export function unlockAudio() {
  const c = context();
  if (c && c.state === 'suspended') c.resume();
}

function beep(c, freq, when, dur, type, gain) {
  const osc = c.createOscillator();
  const amp = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, when);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(amp);
  amp.connect(c.destination);
  osc.start(when);
  osc.stop(when + dur);
}

const tunes = {
  plant: [[520, 0.07, 'sine', 0.04]],
  harvest: [[660, 0.08, 'sine', 0.05], [880, 0.12, 'triangle', 0.04]],
  coin: [[784, 0.07, 'sine', 0.04], [1046, 0.1, 'sine', 0.035]],
  feed: [[440, 0.09, 'triangle', 0.04], [554, 0.12, 'sine', 0.035]],
  egg: [[698, 0.08, 'sine', 0.04], [880, 0.11, 'sine', 0.035]],
  error: [[196, 0.14, 'square', 0.02]],
  open: [[587, 0.06, 'sine', 0.03]],
  level: [[523, 0.08, 'sine', 0.045], [659, 0.08, 'sine', 0.04], [784, 0.16, 'triangle', 0.04]],
  gift: [[659, 0.07, 'sine', 0.04], [784, 0.07, 'sine', 0.04], [988, 0.12, 'triangle', 0.035]],
};

export function play(kind, muted) {
  if (muted) return;
  const c = context();
  if (!c || c.state !== 'running') return;
  const notes = tunes[kind] || tunes.open;
  let when = c.currentTime + 0.01;
  for (const [freq, dur, type, gain] of notes) {
    beep(c, freq, when, dur, type, gain);
    when += dur * 0.85;
  }
}
