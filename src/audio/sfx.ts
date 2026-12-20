let muted = false;
let context: AudioContext | null = null;

export function setMuted(value: boolean) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function audio(): AudioContext | null {
  if (muted) return null;
  context ??= new AudioContext();
  return context;
}

function tone(frequency: number, duration: number, type: OscillatorType, gain = 0.04) {
  const ctx = audio();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const amp = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  amp.gain.value = gain;
  oscillator.connect(amp);
  amp.connect(ctx.destination);
  oscillator.start();
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  oscillator.stop(ctx.currentTime + duration);
}

export const sfx = {
  dice() {
    tone(180, 0.08, "square", 0.03);
    setTimeout(() => tone(240, 0.08, "square", 0.03), 70);
  },
  buy() {
    tone(520, 0.12, "triangle");
    setTimeout(() => tone(740, 0.14, "triangle"), 80);
  },
  rent() {
    tone(320, 0.16, "sawtooth", 0.025);
  },
  jail() {
    tone(140, 0.22, "square", 0.035);
  },
  win() {
    tone(440, 0.16, "triangle");
    setTimeout(() => tone(660, 0.2, "triangle"), 120);
    setTimeout(() => tone(880, 0.28, "triangle"), 240);
  },
};
