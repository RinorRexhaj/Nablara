import type { Joint, Pose } from '@nablara/scene/figure';
import type { FlightParams } from '@nablara/sim/ball-flight';
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

/**
 * The run-up and the kick, drawn and not calculated from the muscles. Metres and seconds. The ball lies at the start, the kick
 * goes along z, x points to the kicker's left, and time 0 is when the foot meets the ball. The kicker is right-footed.
 *
 * The feet lead: it is known where each one stands or swings, and the legs are bent so that they get there. So no foot slides over
 * the grass, and the right one meets the ball wherever the settings want it.
 */

/** Joints of the figure at rest, from build_figure.py. */
const HIPS = new Vector3(0, 1, -0.005);
const LEG = {
  l: legOf(0.098, 0.135, 0.182),
  r: legOf(-0.098, -0.135, -0.182),
};
function legOf(hip: number, knee: number, ankle: number) {
  const [a, b, c] = [
    new Vector3(hip, 0.958, 0),
    new Vector3(knee, 0.544, 0),
    new Vector3(ankle, 0.109, -0.058),
  ] as const;
  const [upper, lower] = [b.clone().sub(a), c.clone().sub(b)];
  return {
    hip: a.sub(HIPS),
    upper: upper.length(),
    lower: lower.length(),
    // The lines of each half at rest: down along it, and the axle of the knee.
    before: [lines(upper, new Vector3(1, 0, 0)).invert(), lines(lower, new Vector3(1, 0, 0)).invert()] as const,
  };
}
type Side = 'l' | 'r';
/** How high the ankle is over the sole, which way the toes point at rest, and the ball of the foot as seen from the ankle, turned to z. */
const ANKLE = 0.109;
const TOES = { l: 0.308, r: -0.308 };
const PIVOT = new Vector3(0, -0.107, 0.185);

/** The turn that takes y to `down` and x as near as can be to `axle`. */
function lines(down: Vector3, axle: Vector3): Quaternion {
  const y = down.clone().normalize();
  const x = axle.clone().addScaledVector(y, -axle.dot(y)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const ease = (x: number) => {
  const share = clamp(x);
  return share * share * (3 - 2 * share);
};

/** A smooth way through values at given times. Before the first and after the last it stands still. */
type Way = readonly (readonly [time: number, ...values: number[]])[];
function along(way: Way, time: number, out: number[] = []): number[] {
  const [first, last] = [way[0], way[way.length - 1]] as [Way[number], Way[number]];
  const size = first.length - 1;
  let i = 0;
  while (i < way.length - 2 && time > (way[i + 1] as Way[number])[0]) i++;
  const [a, b] = [way[i], way[i + 1]] as [Way[number], Way[number]];
  const long = b[0] - a[0];
  const s = clamp((time - a[0]) / long);
  for (let k = 1; k <= size; k++) {
    const slope = (n: number) => {
      const [before, after] = [way[n - 1], way[n + 1]];
      if (!before || !after) return 0;
      return ((after[k] as number) - (before[k] as number)) / (after[0] - before[0]);
    };
    const [from, to] = [a[k] as number, b[k] as number];
    const [out0, in1] = [slope(i) * long, slope(i + 1) * long];
    out[k - 1] =
      time <= first[0]
        ? (first[k] as number)
        : time >= last[0]
          ? (last[k] as number)
          : (2 * s ** 3 - 3 * s ** 2 + 1) * from +
            (s ** 3 - 2 * s ** 2 + s) * out0 +
            (-2 * s ** 3 + 3 * s ** 2) * to +
            (s ** 3 - s ** 2) * in1;
  }
  return out;
}

/** A foot stands here from `on` to `off`. */
interface Print {
  on: number;
  off: number;
  x: number;
  z: number;
  /** Which way the toes point, from z toward x. */
  turn: number;
}
interface Foot {
  ankle: Vector3;
  turn: Quaternion;
}

/** How the figure is at one moment: where its hips are, and all its joints. */
export interface Stand {
  /** Where the figure stands, so that its hips are where they belong. */
  at: Vector3;
  /** Which way it looks, from z toward x. */
  facing: number;
  pose: Pose;
}

export interface Look {
  /** The points of the right shoe, seen from its ankle, on the figure at rest: x, y, z, … */
  shoe: readonly number[];
  /** How large the ball is drawn, m. */
  ball: number;
}

/** One kick with its settings. `runUp` is how long before it the kicker sets off, s. */
export class Strike {
  /** Where the foot meets the ball. */
  readonly meets: Foot;
  private readonly prints: Record<Side, Print[]>;
  private readonly hips: Way;
  private readonly swing: Way;
  private readonly body: Record<string, Way>;
  private readonly runUp: number;

  constructor(params: FlightParams, runUp: number, { shoe, ball }: Look) {
    this.runUp = runUp;
    // Each setting as a share: hard from 0 to 1, high from 0 to 1, and spin from −1, bending right, to 1, bending left.
    const hard = clamp((params.speed - 16) / 20);
    const high = clamp((params.up - 0.08) / 0.45);
    const spin = clamp(params.spin / 10, -1, 1);

    // To bend it left, one comes from further aside and takes the inside of the foot. For the other way, the outside.
    const from = mix(0.62, spin > 0 ? 0.98 : 0.2, Math.abs(spin));
    const [ahead, left] = [
      new Vector3(-Math.sin(from), 0, Math.cos(from)),
      new Vector3(Math.cos(from), 0, Math.sin(from)),
    ];
    const long = mix(0.72, 0.95, hard);
    /** A place on the way to the ball: so far before the end of the run, and so far to the left. */
    const onWay = (before: number, aside: number) =>
      new Vector3(0.24, 0, -0.1).addScaledVector(ahead, -before * long).addScaledVector(left, aside);
    const print = (on: number, off: number, before: number, aside: number): Print => {
      const { x, z } = onWay(before, aside);
      return { on, off, x, z, turn: -from };
    };
    const start = -runUp;
    const beside: Print = { on: -0.11, off: 0.4, x: 0.33, z: mix(0.02, -0.16, high), turn: 0.02 };
    const lands: Print = { on: 0.5, off: 99, x: 0.08, z: 1.02, turn: -0.12 };
    this.prints = {
      l: [
        print(-99, start + 0.08, 2.62, 0.1),
        print(-0.76, -0.52, 1.95, 0.09),
        beside,
        { on: 0.78, off: 99, x: 0.34, z: 0.98, turn: 0.14 },
      ],
      r: [print(-99, -0.86, 2.85, -0.1), print(-0.44, -0.27, 1.12, -0.09), lands],
    };

    this.meets = this.meet(high, spin, shoe, ball);
    const { x, y, z } = this.meets.ankle;
    const last = this.stands('r', this.prints.r[1] as Print, -0.27).ankle;
    const tilt = mix(0.34, -0.62, high) + 0.08 * hard;
    // The leg follows through across the body, or away from it when the outside of the foot was used. How high goes with the ball.
    const [across, up] = [0.15 + 0.17 * spin, mix(0.38, 0.95, 0.75 * high + 0.25 * hard)];
    const back = mix(0.55, 0.78, hard);
    const fast = mix(9, 14, hard);
    this.swing = [
      [-0.27, last.x, last.y, last.z],
      [-0.17, mix(last.x, x, 0.45), 0.5, last.z + 0.16],
      [-0.09, mix(last.x, x, 0.8), mix(0.42, 0.56, hard), z - back],
      [-0.012, x + 0.004, y + 0.012 * (1 - high) - 0.004, z - 0.012 * fast],
      [0, x, y, z],
      [0.03, x + 0.01, y + mix(0.02, 0.09, high), z + 0.03 * fast * 0.9],
      [0.13, x + across, up, 0.72],
      [0.24, x + across, up, 0.85],
      [0.5, lands.x, ANKLE, lands.z],
    ];

    const hip = (time: number, before: number, aside: number, y: number) =>
      [time, onWay(before, aside).x, y, onWay(before, aside).z] as const;
    const lean = mix(0.04, -0.26, high);
    this.hips = [
      hip(start - 0.3, 2.74, 0, 0.985),
      hip(start, 2.7, 0, 0.975),
      hip(-0.76, 2.12, 0, 0.93),
      hip(-0.44, 1.32, 0, 0.94),
      [-0.11, 0.27, 0.9, -0.3 + lean],
      [0, 0.25, 0.9, -0.12 + lean],
      [0.13, 0.24, 0.94, 0.12 + lean / 2],
      [0.3, 0.23, 0.95, 0.42],
      [0.5, 0.2, 0.93, 0.76],
      [0.78, 0.2, 0.96, 0.97],
      [1, 0.21, 0.985, 0.98],
    ];
    const round = mix(0.24, 0.36, Math.abs(spin));
    this.body = {
      // The hips open before the kick, and turn through it.
      turn: [
        [start, -from],
        [-0.44, -from],
        [-0.2, -from - 0.2],
        [-0.08, mix(-from, 0, 0.35) - 0.1],
        [0, mix(-0.12, -0.42, Math.max(0, spin))],
        [0.13, mix(0.3, spin > 0 ? 0.12 : 0.42, Math.abs(spin))],
        [0.3, 0.28],
        [0.6, 0.08],
        [1, 0],
      ],
      // Forward, and toward the right.
      hips: [
        [start - 0.2, 0, 0],
        [-0.6, 0.12, 0],
        [-0.25, 0.04, -0.06],
        [0, tilt * 0.5, -0.17 - 0.08 * Math.max(0, spin)],
        [0.13, tilt * 0.35 - 0.04, -0.12],
        [0.45, 0.08, 0],
        [1, 0, 0],
      ],
      spine: [
        [start - 0.2, 0.05, 0, 0],
        [-0.6, 0.14, 0, 0],
        [-0.12, -0.08, 0.34, -0.05],
        [0, 0.1 + tilt * 0.4, 0.12, -0.08],
        [0.13, 0.24 + tilt * 0.3, -round, -0.02],
        [0.45, 0.12, -0.1, 0],
        [1, 0.03, 0, 0],
      ],
      // Looks down at the ball, and then after it.
      head: [
        [start, 0.1, 0],
        [-0.5, 0.18, 0.1],
        [-0.05, 0.34, 0.15],
        [0.05, 0.3, 0.05],
        [0.25, -0.02, 0],
        [1, -0.05, 0],
      ],
      upper_arm_l: [
        [start - 0.1, 0.05, 0, -0.3],
        [-0.76, 0.6, 0, -0.18],
        [-0.44, -0.55, 0, -0.12],
        [-0.12, 0.35, 0, mix(0.95, 1.35, high)],
        [0, -0.35, 0, mix(0.8, 1.3, high)],
        [0.13, -0.95, 0, 0.3],
        [0.45, -0.3, 0, 0.1],
        [1, 0.05, 0, -0.3],
      ],
      upper_arm_r: [
        [start - 0.1, 0.05, 0, 0.3],
        [-0.76, -0.55, 0, 0.12],
        [-0.44, 0.65, 0, 0.18],
        [-0.12, -0.3, 0, -0.1],
        [0, 0.45, 0, -0.35],
        [0.13, 0.75, 0, -0.45],
        [0.45, 0.2, 0, -0.1],
        [1, 0.05, 0, 0.3],
      ],
      forearm_l: [
        [start - 0.1, -0.25],
        [-0.76, -0.9],
        [-0.44, -1.25],
        [-0.1, -0.35],
        [0.13, -0.6],
        [1, -0.25],
      ],
      forearm_r: [
        [start - 0.1, -0.25],
        [-0.76, -1.25],
        [-0.44, -0.9],
        [-0.1, -0.9],
        [0.13, -0.5],
        [1, -0.25],
      ],
      // The toes of the right foot: how far they point down.
      toes: [
        [-0.27, 0.8],
        [-0.12, 0.95],
        [0, this.down],
        [0.13, 0.75],
        [0.3, 0.25],
        [0.5, 0],
      ],
      heading: [
        [-0.27, -from],
        [-0.1, mix(-from, this.heading, 0.6)],
        [0, this.heading],
        [0.13, mix(this.heading, 0, 0.6)],
        [0.5, lands.turn],
      ],
    };
  }

  /** How far the toes point down when the foot meets the ball, and which way they point then. */
  private down = 0;
  private heading = 0;

  /** Turns the foot as this kick needs it, and moves it forward until the shoe touches the ball. */
  private meet(high: number, spin: number, shoe: readonly number[], ball: number): Foot {
    const inside = Math.max(0, spin);
    const outside = Math.max(0, -spin);
    this.down = mix(mix(0.62, 0.72, high), spin > 0 ? 0.16 : 0.6, Math.abs(spin));
    this.heading = -0.3 - 0.75 * inside + 0.6 * outside;
    const turn = this.footTurn('r', this.heading, this.down);
    const points: Vector3[] = [];
    for (let i = 0; i < shoe.length; i += 3) points.push(new Vector3().fromArray(shoe, i).applyQuaternion(turn));
    const lowest = Math.min(...points.map(({ y }) => y));
    // Right of the middle to bend it left, and the other way round. The front of the foot does it, not the ankle.
    const front = new Vector3(0, -0.05, 0.09).applyQuaternion(this.headed(this.heading, this.down));
    const ankle = new Vector3(-0.055 * spin - front.x, mix(0.055, 0.012, high) - lowest, 0);
    let forward = 1;
    for (const { x, y, z } of points) {
      const [dx, dy] = [ankle.x + x, ankle.y + y - ball];
      const deep = ball ** 2 - dx ** 2 - dy ** 2;
      if (deep > 0) forward = Math.min(forward, -Math.sqrt(deep) - z);
    }
    ankle.z = forward;
    return { ankle, turn };
  }

  private headed(turn: number, down: number): Quaternion {
    return new Quaternion().setFromEuler(new Euler(down, turn, 0, 'YXZ'));
  }
  /** The turn of a foot whose toes point `turn` from z toward x, and `down`. */
  private footTurn(side: Side, turn: number, down: number): Quaternion {
    return this.headed(turn, down).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -TOES[side]));
  }

  /** A foot on the grass. Before it leaves, its heel comes up, and the front stays where it is. */
  private stands(side: Side, { on, off, x, z, turn }: Print, time: number): Foot {
    const down =
      off < 50 ? 0.85 * ease((time - mix(on < -50 ? off - 0.3 : on, off, 0.35)) / (0.65 * Math.min(off - on, 0.3))) : 0;
    const flat = this.headed(turn, 0);
    const pivot = PIVOT.clone()
      .applyQuaternion(flat)
      .add(new Vector3(x, ANKLE, z));
    return {
      ankle: pivot.sub(PIVOT.clone().applyQuaternion(this.headed(turn, down))),
      turn: this.footTurn(side, turn, down),
    };
  }

  /** Where a foot is, and how it is turned. */
  foot(side: Side, time: number): Foot {
    const prints = this.prints[side];
    const next = prints.findIndex(({ off }) => time <= off);
    const print = prints[next] as Print;
    if (time >= print.on) return this.stands(side, print, time);
    if (side === 'r' && next === 2) {
      const [x, y, z] = along(this.swing, time) as [number, number, number];
      const [[down = 0], [heading = 0]] = [along(this.body.toes as Way, time), along(this.body.heading as Way, time)];
      return { ankle: new Vector3(x, y, z), turn: this.footTurn('r', heading, down) };
    }
    const before = prints[next - 1] as Print;
    const share = (time - before.off) / (print.on - before.off);
    const [from, to] = [this.stands(side, before, before.off), this.stands(side, print, print.on)];
    const lift = (print.on - before.off > 0.33 ? 0.24 : 0.12) * Math.sin(Math.PI * share ** 0.8);
    const ankle = from.ankle.lerp(to.ankle, mix(share, ease(share), 0.6));
    ankle.y += lift;
    // The toes hang down at first and come up before the foot lands.
    const down = mix(0.85, -0.1 * (1 - ease((share - 0.85) / 0.15)), ease(share * 1.15));
    return { ankle, turn: this.footTurn(side, mix(before.turn, print.turn, ease(share)), down) };
  }

  /** How the figure is at a moment. Time 0 is when the foot meets the ball. */
  at(time: number): Stand {
    const read = (name: string) => along(this.body[name] as Way, time);
    const [facing = 0] = read('turn');
    const [forward = 0, over = 0] = read('hips');
    const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), facing);
    const tilt = new Euler(forward, 0, over);
    const hipsTurn = yaw.clone().multiply(new Quaternion().setFromEuler(tilt));
    const hips = new Vector3(...(along(this.hips, Math.max(time, -this.runUp - 0.3)) as [number, number, number]));
    const feet = { l: this.foot('l', time), r: this.foot('r', time) };
    // The hips come down as far as the legs need to reach the feet.
    for (const side of ['l', 'r'] as const) {
      const leg = LEG[side];
      const hip = leg.hip.clone().applyQuaternion(hipsTurn);
      const { ankle } = feet[side];
      const far = Math.hypot(hips.x + hip.x - ankle.x, hips.z + hip.z - ankle.z);
      const most = 0.992 * (leg.upper + leg.lower);
      if (far < most) hips.y = Math.min(hips.y, ankle.y + Math.sqrt(most ** 2 - far ** 2) - hip.y);
    }
    const pose: Partial<Record<Joint, readonly [number, number, number]>> = { hips: [forward, 0, over] };
    for (const side of ['l', 'r'] as const) this.bend(side, hips, hipsTurn, feet[side], pose);
    const [sx = 0, sy = 0, sz = 0] = read('spine');
    pose.spine = [sx * 0.5, sy * 0.5, sz * 0.5];
    pose.chest = [sx * 0.5, sy * 0.5, sz * 0.5];
    const [nod = 0, look = 0] = read('head');
    pose.neck = [nod * 0.4, look * 0.4, 0];
    pose.head = [nod * 0.6, look * 0.6, 0];
    for (const name of ['upper_arm_l', 'upper_arm_r'] as const) pose[name] = read(name) as [number, number, number];
    for (const name of ['forearm_l', 'forearm_r'] as const) pose[name] = [read(name)[0] ?? 0, 0, 0];
    return { at: hips.sub(HIPS.clone().applyQuaternion(yaw)), facing, pose };
  }

  /** Bends a leg so that its foot is where it should be: a triangle of the two halves, with the knee to the front. */
  private bend(side: Side, hips: Vector3, hipsTurn: Quaternion, { ankle, turn }: Foot, pose: Record<string, unknown>) {
    const leg = LEG[side];
    const hip = leg.hip.clone().applyQuaternion(hipsTurn).add(hips);
    const way = ankle.clone().sub(hip);
    const far = clamp(way.length(), Math.abs(leg.upper - leg.lower) + 0.02, 0.998 * (leg.upper + leg.lower));
    way.normalize();
    // The knee points about halfway between the hips and the toes.
    const toes = new Vector3(0, 0, 1)
      .applyEuler(new Euler(0, TOES[side], 0))
      .applyQuaternion(turn)
      .setY(0)
      .normalize();
    const front = new Vector3(0, 0, 1).applyQuaternion(hipsTurn).multiplyScalar(1.2).add(toes);
    const axle = way.clone().cross(front).normalize().negate();
    const knee = way.clone().cross(axle);
    const cos = (leg.upper ** 2 + far ** 2 - leg.lower ** 2) / (2 * leg.upper * far);
    const upper = way
      .clone()
      .multiplyScalar(leg.upper * cos)
      .addScaledVector(knee, leg.upper * Math.sqrt(1 - cos ** 2));
    const lower = way.clone().multiplyScalar(far).sub(upper);
    const thigh = lines(upper, axle).multiply(leg.before[0]);
    const shin = lines(lower, axle).multiply(leg.before[1]);
    const put = (name: string, from: Quaternion, to: Quaternion) => {
      const { x, y, z } = new Euler().setFromQuaternion(from.clone().invert().multiply(to));
      pose[`${name}_${side}`] = [x, y, z];
    };
    put('thigh', hipsTurn, thigh);
    put('shin', thigh, shin);
    put('foot', shin, turn);
  }
}
