import type { Heard } from './define.ts';

/**
 * The sound of a part, made live in the browser from what the part says is heard at this moment. Nothing is recorded. It is
 * off until somebody presses "Sound", and whoever makes the audio context closes it (Part.tsx). The solver knows nothing
 * of it, and it never moves the physics.
 */

/** Nothing that leaves the loudspeakers is higher than this, on a scale where 1 is the most they can do. */
export const LIMIT = 0.3;
/** How loud each voice is at most. Together they can pass the limit, which the last step then cuts off. */
const [TONE, ROUND, RUMBLE, BANG] = [0.09, 0.13, 0.1, 0.34];
/** A voice that isn't told anything new fades away after this long, s. So nothing goes on when no more pictures are drawn. */
const HOLD = 0.3;
/** How fast a voice follows a new loudness or note, s. */
const [SOFT, QUICK] = [0.03, 0.015];

/** The curve of the last step: straight up to the limit, and flat beyond it. */
export function limited(points = 2049): Float32Array<ArrayBuffer> {
  return Float32Array.from({ length: points }, (_, i) => Math.min(LIMIT, Math.max(-LIMIT, (i / (points - 1)) * 2 - 1)));
}

/**
 * How strong each overtone is, from the note itself upward. The bright one is heard from small loudspeakers even when it is low. High
 * overtones are what annoys most in a sound that lasts, so the soft one has few (docs/SOURCES.md).
 */
export const OVERTONES = { bright: [1, 0.55, 0.35, 0.22, 0.14, 0.08], soft: [1, 0.3, 0.1, 0.03] } as const;

/** Tells apart the moment when the bang comes from every later one. */
export class Once {
  private launches = -1;
  private had = false;

  /** `bang` says whether it has happened by now in this run. True only when it happens before our eyes. */
  next(bang: boolean, launches: number): boolean {
    // A run that is new to us starts as it is: whatever happened before we listened is over.
    const now = launches === this.launches && bang && !this.had;
    this.launches = launches;
    this.had = bang;
    return now;
  }
}

/** Noise from a fixed start, so it is the same every time. */
function noise(length: number): Float32Array {
  let seed = 1;
  return Float32Array.from({ length }, () => {
    seed = (seed * 48271) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  });
}
/** Makes the loudest point of a sound 1. */
function full(samples: Float32Array): Float32Array<ArrayBuffer> {
  const most = samples.reduce((found, one) => Math.max(found, Math.abs(one)), 1e-9);
  return Float32Array.from(samples, (one) => one / most);
}

/** A deep roar: noise in which the slow parts are the strongest. It goes round without a click. */
function roar(context: BaseAudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * 2);
  const white = noise(length);
  const slow = new Float32Array(length);
  let level = 0;
  for (let i = 0; i < length; i++) slow[i] = level = level * 0.98 + (white[i] as number) * 0.2;
  // The end runs into the beginning.
  const join = Math.round(context.sampleRate * 0.05);
  for (let i = 0; i < join; i++) {
    const share = i / join;
    slow[i] = (slow[i] as number) * share + (slow[length - join + i] as number) * (1 - share);
  }
  const buffer = context.createBuffer(1, length - join, context.sampleRate);
  buffer.copyToChannel(full(slow.subarray(0, length - join)), 0);
  return buffer;
}

/** A sonic boom: a sharp jump of pressure and a low thump that dies away. */
function boom(context: BaseAudioContext): AudioBuffer {
  const rate = context.sampleRate;
  const white = noise(Math.round(rate * 1.1));
  let low = 0;
  const samples = Float32Array.from(white, (one, i) => {
    const t = i / rate;
    low += (one - low) * 0.12;
    const thump = Math.sin(2 * Math.PI * (70 - 20 * Math.min(1, t)) * t) * Math.exp(-t / 0.18);
    const crack = low * Math.exp(-t / 0.09) * 2.2;
    return thump + crack;
  });
  const buffer = context.createBuffer(1, samples.length, rate);
  buffer.copyToChannel(full(samples), 0);
  return buffer;
}

interface Voice {
  level: GainNode;
  note: AudioParam;
  /** Gives it the one or the other sound. */
  shape?: (soft: boolean) => void;
  /** Whether it was last told to be silent. */
  still: boolean;
}

/** Two notes, a roar and a bang, and the limit behind them all. It works in any audio context, also one that only records. */
export class Sounds {
  private readonly context: BaseAudioContext;
  private readonly tones: readonly Voice[];
  private readonly rumble: Voice;
  private readonly mix: GainNode;
  private readonly crack: AudioBuffer;
  private bangs: AudioBufferSourceNode | null = null;

  constructor(context: BaseAudioContext) {
    this.context = context;
    const limit = context.createWaveShaper();
    limit.curve = limited();
    limit.connect(context.destination);
    this.mix = context.createGain();
    this.mix.connect(limit);
    const wave = (overtones: readonly number[]) =>
      context.createPeriodicWave(new Float32Array([0, ...overtones]), new Float32Array(overtones.length + 1));
    const [bright, round] = [wave(OVERTONES.bright), wave(OVERTONES.soft)];
    this.tones = [0, 1].map(() => {
      const source = context.createOscillator();
      source.setPeriodicWave(bright);
      let now = false;
      const shape = (soft: boolean) => {
        if (soft !== now) source.setPeriodicWave(soft ? round : bright);
        now = soft;
      };
      const level = this.voice();
      source.connect(level);
      source.start();
      return { level, note: source.frequency, shape, still: true };
    });
    const source = context.createBufferSource();
    source.buffer = roar(context);
    source.loop = true;
    const dull = context.createBiquadFilter();
    dull.type = 'lowpass';
    const level = this.voice();
    source.connect(dull).connect(level);
    source.start();
    this.rumble = { level, note: dull.frequency, still: true };
    this.crack = boom(context);
  }

  private voice(): GainNode {
    const level = this.context.createGain();
    level.gain.value = 0;
    level.connect(this.mix);
    return level;
  }

  /** What is heard from the moment `at`, in the context's own seconds. */
  hear({ tones = [], rumble }: Heard, at = this.context.currentTime): void {
    for (const [i, voice] of this.tones.entries()) {
      const tone = tones[i];
      if (tone) voice.shape?.(Boolean(tone.soft));
      this.tell(voice, (tone?.loud ?? 0) * (tone?.soft ? ROUND : TONE), tone?.hz, at);
    }
    this.tell(this.rumble, (rumble?.loud ?? 0) * RUMBLE, rumble && 260 * rumble.pitch, at);
  }

  /** One bang, now. */
  bang(at = this.context.currentTime): void {
    this.bangs?.stop();
    const source = this.context.createBufferSource();
    source.buffer = this.crack;
    const level = this.context.createGain();
    level.gain.value = BANG;
    source.connect(level).connect(this.mix);
    source.start(at);
    this.bangs = source;
  }

  /** Everything stops, as for a pause. */
  quiet(at = this.context.currentTime): void {
    for (const voice of [...this.tones, this.rumble]) {
      voice.level.gain.cancelScheduledValues(at);
      voice.level.gain.setTargetAtTime(0, at, QUICK);
      voice.still = true;
    }
    this.bangs?.stop(at + 0.02);
    this.bangs = null;
  }

  private tell(voice: Voice, loud: number, hz: number | undefined, at: number): void {
    const { gain } = voice.level;
    if (hz !== undefined) {
      // A voice that comes in starts at its own note, instead of sliding to it from the last one.
      voice.note.cancelScheduledValues(at);
      if (voice.still) voice.note.setValueAtTime(hz, at);
      else voice.note.setTargetAtTime(hz, at, QUICK);
    }
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(Math.min(1, Math.max(0, loud)), at, SOFT);
    // Unless it is told again, it fades.
    gain.setTargetAtTime(0, at + HOLD, SOFT);
    voice.still = loud <= 0;
  }
}

/** The sound of one part while it is switched on. It opens the audio and closes it again. */
export class SoundPlayer {
  private readonly context: AudioContext;
  private readonly sounds: Sounds;
  private readonly once = new Once();

  /** Make it in answer to a press, or the browser stays silent. */
  constructor() {
    this.context = new AudioContext();
    this.sounds = new Sounds(this.context);
    void this.context.resume();
    document.addEventListener('visibilitychange', this.hidden);
    addEventListener('pagehide', this.hidden);
  }

  /**
   * One picture was drawn. `running` is whether time passes, and `moved` whether it did since the last picture: only then is
   * anything new to be heard. So what waits for a slider, or stands still, fades away.
   */
  draw(heard: Heard, launches: number, running: boolean, moved: boolean): void {
    const bang = this.once.next(heard.bang, launches);
    if (!running) this.sounds.quiet();
    else if (moved && !document.hidden) {
      // A page that was away has put the audio to sleep.
      if (this.context.state === 'suspended') void this.context.resume();
      this.sounds.hear(heard);
      if (bang) this.sounds.bang();
    }
  }

  /** Time stands still: a pause, or the end of a run. */
  quiet(): void {
    this.sounds.quiet();
  }

  close(): void {
    document.removeEventListener('visibilitychange', this.hidden);
    removeEventListener('pagehide', this.hidden);
    void this.context.close();
  }

  private readonly hidden = (event: Event): void => {
    if (event.type === 'pagehide' || document.hidden) {
      this.sounds.quiet();
      void this.context.suspend();
    }
  };
}
