// Tiny WebAudio drum machine: kick on every beat, hat on off-beats.
// Exposes the time of the most recent kick so the 3D crowd can pulse in sync.

const BPM = 118;
const STEP = 60 / BPM / 2; // eighth notes
const LOOKAHEAD = 0.12;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let timer: number | null = null;
let nextStepTime = 0;
let step = 0;
const kickTimes: number[] = [];

function kick(t: number) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  gain.gain.setValueAtTime(0.9, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + 0.42);
  kickTimes.push(t);
  if (kickTimes.length > 8) kickTimes.shift();
}

function hat(t: number, open: boolean) {
  if (!ctx || !master) return;
  const len = open ? 0.18 : 0.05;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 7000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(open ? 0.18 : 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + len);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

function bass(t: number, note: number) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.value = 55 * Math.pow(2, note / 12);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(900, t);
  filter.frequency.exponentialRampToValueAtTime(160, t + STEP * 0.9);
  gain.gain.setValueAtTime(0.16, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + STEP * 0.95);
  osc.connect(filter).connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + STEP);
}

// 16-step bass line in semitones above A1; null = rest
const BASSLINE = [0, null, 0, 12, null, 0, 10, null, 0, null, 0, 12, null, 7, 10, 12];

function schedule() {
  if (!ctx) return;
  while (nextStepTime < ctx.currentTime + LOOKAHEAD) {
    const s = step % 16;
    if (s % 2 === 0) kick(nextStepTime);
    else hat(nextStepTime, s % 4 === 3);
    const n = BASSLINE[s];
    if (n !== null) bass(nextStepTime, n);
    nextStepTime += STEP;
    step++;
  }
}

export function startBeat() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  void ctx.resume();
  if (timer !== null) return;
  step = 0;
  nextStepTime = ctx.currentTime + 0.06;
  timer = window.setInterval(schedule, 25);
}

export function stopBeat() {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  kickTimes.length = 0;
  void ctx?.suspend();
}

export function isPlaying() {
  return timer !== null;
}

/** Seconds since the last kick that has actually sounded, or Infinity when silent. */
export function secondsSinceKick(): number {
  if (!ctx || timer === null) return Infinity;
  const now = ctx.currentTime;
  for (let i = kickTimes.length - 1; i >= 0; i--) {
    if (kickTimes[i] <= now) return now - kickTimes[i];
  }
  return Infinity;
}
