import { StateSolver } from '../state.ts';

/** Speed of sound in air at 20 °C, m/s. */
export const SOUND = 343;

export type SourceParams = {
  /** Speed of the source along x, m/s. */
  speed: number;
  /** Crests that it sends out in a second. */
  rate: number;
};
export type SourceState = {
  x: number;
  time: number;
  /** For each crest, where it started and when: x, seconds. The newest replaces the oldest. */
  crests: Float64Array;
  sent: number;
  /** For each listener: crests that arrived, when the last one did, and how many arrive in a second. */
  arrived: number[];
  last: number[];
  heard: number[];
};
/** So many crests are remembered. */
export const CRESTS = 60;

/** Something that sends out waves while it moves. Each crest spreads evenly from where it started. */
export class SourceSolver extends StateSolver<SourceParams, SourceState> {
  readonly dt = 1 / 24000;
  private readonly from: number;
  private readonly ears: readonly (readonly [x: number, y: number])[];

  /** It starts this far from the middle, at the end where it comes from. The listeners stand at `ears`, in metres. */
  constructor(from: number, ears: readonly (readonly [number, number])[]) {
    super();
    this.from = from;
    this.ears = ears;
  }

  protected begin(p: SourceParams): SourceState {
    const none = this.ears.map(() => 0);
    return {
      x: -Math.sign(p.speed) * this.from,
      time: 0,
      crests: new Float64Array(CRESTS * 2).fill(-1),
      sent: 0,
      arrived: [...none],
      last: [...none],
      heard: [...none],
    };
  }

  step(): void {
    const { s, p, dt, ears } = this;
    const before = s.time;
    s.time += dt;
    s.x += p.speed * dt;
    while (s.sent / p.rate <= s.time) {
      const at = s.sent / p.rate;
      const slot = (s.sent % CRESTS) * 2;
      s.crests[slot] = s.x - p.speed * (s.time - at);
      s.crests[slot + 1] = at;
      s.sent++;
    }
    for (const [n, [x, y]] of ears.entries())
      for (let i = Math.max(0, s.sent - CRESTS); i < s.sent; i++) {
        const [from, at] = [s.crests[(i % CRESTS) * 2] as number, s.crests[(i % CRESTS) * 2 + 1] as number];
        const when = at + Math.hypot(x - from, y) / SOUND;
        if (when > s.time || when <= before) continue;
        if ((s.arrived[n] as number) > 0) s.heard[n] = 1 / Math.max(1e-9, when - (s.last[n] as number));
        s.arrived[n] = (s.arrived[n] as number) + 1;
        s.last[n] = when;
      }
  }
}

export type PassParams = {
  /** Speed of the ambulance, m/s, and how far from its way you stand, m. */
  speed: number;
  away: number;
};
export type PassState = {
  /** Where the ambulance is, m. You stand at 0. */
  x: number;
  time: number;
  /** The note that reaches you now, Hz, and the highest and lowest one so far. */
  heard: number;
  high: number;
  low: number;
  /** When the note had come down by a tenth of its fall, and how long it took until nine tenths, s. */
  from: number;
  fell: number;
};
/** The note of the siren, Hz, and where the ambulance starts, m. */
export const SIREN = 700;
export const PASS_FROM = -45;

/** The sound that arrives now left the ambulance a little earlier: how long ago, for an ambulance at x, s. */
export function soundAge(x: number, away: number, speed: number): number {
  const spare = SOUND ** 2 - speed ** 2;
  return (-x * speed + Math.sqrt((x * speed) ** 2 + spare * (x * x + away * away))) / spare;
}
/** An ambulance drives past you. Its siren always sounds the same note. */
export class PassSolver extends StateSolver<PassParams, PassState> {
  readonly dt = 1 / 960;

  protected begin(): PassState {
    return { x: PASS_FROM, time: 0, heard: 0, high: 0, low: 0, from: -1, fell: 0 };
  }
  protected override changed(): void {
    this.s.heard = this.note();
    this.s.high = Math.max(this.s.high, this.s.heard);
    this.s.low = this.s.low || this.s.heard;
  }
  private note(): number {
    const { s, p } = this;
    const age = soundAge(s.x, p.away, p.speed);
    const x = s.x - p.speed * age;
    return SIREN / (1 + ((p.speed / SOUND) * x) / (SOUND * age));
  }

  step(): void {
    const { s, p, dt } = this;
    s.x += p.speed * dt;
    s.time += dt;
    s.heard = this.note();
    s.high = Math.max(s.high, s.heard);
    s.low = Math.min(s.low, s.heard);
    // Between the two notes that it would have from far away.
    const [top, bottom] = [SIREN / (1 - p.speed / SOUND), SIREN / (1 + p.speed / SOUND)];
    const share = (top - s.heard) / (top - bottom);
    if (s.from < 0 && share > 0.1) s.from = s.time;
    if (!s.fell && share > 0.9) s.fell = s.time - s.from;
  }
}

/** Speed of sound in the cold air high up, m/s, taken as the same all the way down. */
export const HIGH_SOUND = 300;
export type JetParams = {
  /** Speed, in speeds of sound, and height, m. */
  mach: number;
  high: number;
};
export type JetState = {
  /** Where the jet is, m. The village lies at 0. */
  x: number;
  time: number;
  /** Seconds since the boom reached the village, or −1, and how long after the jet passed overhead that was. */
  boom: number;
  delay: number;
};
export const JET_FROM = -24000;
/** How far behind the jet the edge of its cone touches the ground right under its way, m. */
export const coneBehind = ({ mach, high }: Readonly<JetParams>): number =>
  mach > 1 ? high * Math.sqrt(mach ** 2 - 1) : Infinity;

/** A jet flies over a village. Faster than sound, it drags a cone of pressed air behind it. */
export class JetSolver extends StateSolver<JetParams, JetState> {
  readonly dt = 1 / 30;
  protected begin(): JetState {
    return { x: JET_FROM, time: 0, boom: -1, delay: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    const speed = p.mach * HIGH_SOUND;
    s.x += speed * dt;
    s.time += dt;
    const past = s.x - coneBehind(p);
    if (past >= 0) {
      s.boom = past / speed;
      s.delay = coneBehind(p) / speed;
    }
  }
}
/** When a sound that left the jet at x arrives at the village, s, if the jet passes overhead at 0 s. */
export const arrivesAt = (x: number, { mach, high }: Readonly<JetParams>): number =>
  x / (mach * HIGH_SOUND) + Math.hypot(x, high) / HIGH_SOUND;

/** A swing: its length, m, and how fast it comes to rest, as a share of its own turning rate. */
export const SWING = 2.5;
const G = 9.81;
const REST = 0.03;
const OWN = Math.sqrt(G / SWING);
/** The time of one small swing, s. */
export const SWING_TIME = (2 * Math.PI) / OWN;
/** A push of 1 pushes this hard, rad/s². */
const PUSH = 0.185;

export type SwingParams = {
  /** Pushes for each of its own swings, and how hard they are. */
  beat: number;
  push: number;
};
export type SwingState = {
  angle: number;
  turning: number;
  /** Where the pushing is in its own rhythm, in radians. */
  phase: number;
  /** The largest angle of the latest swing. */
  most: number;
  /** The largest angle since the last turning point. */
  now: number;
};
/** A swing that gets regular pushes: strongest forward, then backward, as a hand that moves to and fro. */
export class SwingSolver extends StateSolver<SwingParams, SwingState> {
  readonly dt = 1 / 240;
  protected begin(): SwingState {
    return { angle: 0, turning: 0, phase: 0, most: 0, now: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    s.phase += p.beat * OWN * dt;
    const pull = -(OWN ** 2) * Math.sin(s.angle) + PUSH * p.push * Math.cos(s.phase);
    const before = s.turning;
    s.turning = (s.turning + pull * dt) * Math.exp(-2 * REST * OWN * dt);
    s.angle += s.turning * dt;
    s.now = Math.max(s.now, Math.abs(s.angle));
    if (before * s.turning < 0) {
      s.most = s.now;
      s.now = 0;
    }
  }
}
/** The angle of a small steady swing: the exact answer for a push that goes on for ever. */
export const steadySwing = ({ beat, push }: Readonly<SwingParams>): number =>
  (PUSH * push) / OWN ** 2 / Math.hypot(1 - beat ** 2, 2 * REST * beat);

/** A thin wine glass. Its note, Hz, how long it rings (swings until it is almost still), and its sizes, m and kg. */
export const GLASS = { note: 712, rings: 1200, radius: 0.035, thick: 0.001, mass: 0.04, area: 0.015 };
/** Stiffness of glass, Pa, and what a scratched one stands for a while, Pa. */
const STIFF = 63e9;
const STANDS = 15e6;
/** The rim can move this far, m, before the glass breaks: a ring that is bent into an oval. */
export const BREAKS = (STANDS / STIFF) * (GLASS.radius ** 2 / (1.5 * GLASS.thick));
/** The push of sound this loud, Pa. */
export const pressure = (decibels: number): number => Math.SQRT2 * 2e-5 * 10 ** (decibels / 20);

export type GlassParams = {
  /** The note that is sung, Hz, how loud it is at the glass, dB, and how often the glass was tapped. */
  note: number;
  loud: number;
  tap: number;
};
export type GlassState = {
  /** The swing of the rim, m, as it looks to somebody who turns along with the sung note: its part in step, and a quarter behind. */
  step: number;
  behind: number;
  /** Size of the swing, m. */
  moves: number;
  /** Taps so far, and seconds since the glass broke, or −1. */
  taps: number;
  broken: number;
  /** The pieces: where they are and how fast they fly, m and m/s. */
  at: Float64Array;
  going: Float64Array;
};
export const PIECES = 90;
/** The glass: the height of its foot's end and of its rim, m. */
export const BOWL = { from: 0.1, to: 0.2 };
/** How wide the bowl is at a height, m. */
export const bowl = (y: number): number => GLASS.radius * Math.sqrt(Math.max(0, 1 - ((BOWL.to - y) / 0.112) ** 4));

/** A glass and a singer. The rim swings only if the note is right, and it breaks if it swings too far. */
export class GlassSolver extends StateSolver<GlassParams, GlassState> {
  readonly dt = 1 / 1920;

  protected begin(p: GlassParams): GlassState {
    const at = new Float64Array(PIECES * 3);
    const going = new Float64Array(PIECES * 3);
    for (let i = 0; i < PIECES; i++) {
      const y = this.dice.between(BOWL.from, BOWL.to);
      const turn = this.dice.between(0, 2 * Math.PI);
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      at.set([bowl(y) * cos, y, bowl(y) * sin], i * 3);
      const fast = this.dice.between(0.15, 1);
      going.set([fast * cos, this.dice.between(-0.2, 0.9), fast * sin], i * 3);
    }
    return { step: 0, behind: 0, moves: 0, taps: p.tap, broken: -1, at, going };
  }
  protected override changed(): void {
    const { s, p } = this;
    if (p.tap > s.taps && s.broken < 0) s.step += BREAKS * 0.12;
    s.taps = p.tap;
  }

  step(): void {
    const { s, p, dt } = this;
    if (s.broken >= 0) {
      this.fall();
      return;
    }
    // Its own swing turns ahead of the note, or falls behind it. It loses a little, and gets the push of the sound.
    const [own, sung] = [2 * Math.PI * GLASS.note, 2 * Math.PI * p.note];
    const turn = (own - sung) * dt;
    const keep = Math.exp((-own / (2 * GLASS.rings)) * dt);
    const push = (pressure(p.loud) * GLASS.area) / GLASS.mass / (2 * own);
    const [a, b] = [s.step, s.behind + push * dt];
    s.step = keep * (a * Math.cos(turn) - b * Math.sin(turn));
    s.behind = keep * (a * Math.sin(turn) + b * Math.cos(turn));
    s.moves = Math.hypot(s.step, s.behind);
    if (s.moves > BREAKS) s.broken = 0;
  }

  private fall(): void {
    const { s, dt } = this;
    s.broken += dt;
    for (let i = 0; i < PIECES * 3; i += 3) {
      const [y, up] = [s.at[i + 1] as number, s.going[i + 1] as number];
      if (y <= 0 && up <= 0) {
        // They bounce a little on the table, and slide until they lie still.
        s.going[i + 1] = up < -0.3 ? -0.3 * up : 0;
        s.going[i] = (s.going[i] as number) * 0.7;
        s.going[i + 2] = (s.going[i + 2] as number) * 0.7;
        s.at[i + 1] = 0;
      } else s.going[i + 1] = up - G * dt;
      for (let k = i; k < i + 3; k++) s.at[k] = (s.at[k] as number) + (s.going[k] as number) * dt;
    }
  }
}
/** The swing of a glass that a steady note has kept going for long, m: the exact answer. */
export function steadyGlass({ note, loud }: Readonly<Pick<GlassParams, 'note' | 'loud'>>): number {
  const [own, sung] = [2 * Math.PI * GLASS.note, 2 * Math.PI * note];
  const push = (pressure(loud) * GLASS.area) / GLASS.mass;
  return push / Math.hypot(own ** 2 - sung ** 2, (own * sung) / GLASS.rings);
}

/*
 * What an ear hears, worked out from the way of the source instead of from single crests. A solver doesn't need it: it is for
 * loudspeakers, which want a note at every moment.
 */

/** A wave that reaches an ear now: its note, Hz, and the way it has come, m. */
export interface Arriving {
  hz: number;
  far: number;
  /** How much closer together the waves arrive than they were sent. */
  crowd: number;
}

/** The roots of a·x² + 2·b·x + c, also when a is nothing. */
function roots(a: number, b: number, c: number): number[] {
  if (Math.abs(a) < 1e-9) return b ? [-c / (2 * b)] : [];
  const under = b * b - a * c;
  if (under < 0) return [];
  return [(-b - Math.sqrt(under)) / a, (-b + Math.sqrt(under)) / a];
}

/**
 * What reaches an ear at `time` from the source of a `SourceSolver`, which started `from` metres from the middle. Slower than
 * sound that is one wave. Faster than sound it is none until the cone arrives, and then two at once.
 */
export function sourceArriving(
  time: number,
  { speed, rate }: Readonly<SourceParams>,
  from: number,
  ear: readonly [x: number, y: number],
): Arriving[] {
  // Where the source started, seen from the ear, along x.
  const start = -Math.sign(speed) * from - ear[0];
  const found = roots(
    speed ** 2 - SOUND ** 2,
    start * speed + SOUND ** 2 * time,
    start ** 2 + ear[1] ** 2 - (SOUND * time) ** 2,
  );
  return found.flatMap((sent) => {
    if (sent < 0 || sent > time) return [];
    const x = start + speed * sent;
    const far = SOUND * (time - sent);
    // How fast the moment of arrival moves on, per second of sending.
    const stretch = Math.abs(1 + (speed * x) / (SOUND * Math.max(1e-6, far)));
    const crowd = 1 / Math.max(1e-3, stretch);
    return [{ hz: rate * crowd, far, crowd }];
  });
}

/** When the first wave of all reaches the ear, s. At the speed of sound and above, that is the bang. */
export function firstArrival(
  { speed }: Readonly<SourceParams>,
  from: number,
  [x, y]: readonly [number, number],
): number {
  const fast = Math.abs(speed);
  // Where the source started, along its own way, seen from the ear.
  const start = -from - Math.sign(speed) * x;
  // Faster than sound, the earliest wave is the one sent where the way to the ear makes the tip of the cone.
  const best = fast > SOUND ? (-SOUND * Math.abs(y)) / Math.sqrt(fast ** 2 - SOUND ** 2) : -Infinity;
  const sent = fast ? Math.max(0, (best - start) / fast) : 0;
  return sent + Math.hypot(start + fast * sent, y) / SOUND;
}

/**
 * What reaches the village from a jet that is now at x. Slower than sound that is one wave, and it runs ahead of the jet. Faster
 * than sound it is none until the boom, and then two: one sent before the loudest moment, and one after.
 */
export function jetArriving(x: number, { mach, high }: Readonly<JetParams>): Arriving[] {
  const found = roots(mach ** 2 - 1, x, (mach * high) ** 2 - x ** 2);
  return found.flatMap((sent) => {
    if (sent > x) return [];
    const far = Math.hypot(sent, high);
    const stretch = Math.abs(1 + (mach * sent) / far);
    const crowd = 1 / Math.max(1e-3, stretch);
    return [{ hz: crowd, far, crowd }];
  });
}
