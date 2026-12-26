import type { Kit } from '@nablara/lab/kit';
import { between, type Clothes, type Figure, type FigureModel, type Pose } from '@nablara/scene/figure';
import { person } from '@nablara/scene/pieces';
import { type FlightState, jump, KEEPER } from '@nablara/sim/ball-flight';
import { Color, Group } from 'three';
import { PITCH } from './index.ts';

/** No club wears these on purpose: they are only easy to tell apart, and none is a colour of the arrows. */
const cloth = (shirt: string, shorts: string, socks: string, trim: string) => ({ shirt, shorts, socks, trim });
const WALL = cloth('#c9b25a', '#2f3b4a', '#c9b25a', '#2f3b4a');
const KICKER = cloth('#f1f3f3', '#26303b', '#f1f3f3', '#26303b');
const GOALIE = cloth('#6e5a8c', '#3a3150', '#6e5a8c', '#d9d3e6');
const SKINS = ['#8d5a3c', '#e0ac85', '#c58a62', '#5d3a28', '#d79b73', '#a56b48', '#e6b896'];
const HAIRS = ['#1b1512', '#4a3222', '#17120f', '#120e0c', '#8a6236', '#201814', '#2c1f17'];

function dressed(kit: ReturnType<typeof cloth>, i: number, more: Partial<Record<keyof Clothes, string>> = {}): Clothes {
  const all = { ...kit, skin: SKINS[i % 7] as string, hair: HAIRS[i % 7] as string, shoes: '#22262b', ...more };
  return Object.fromEntries(Object.entries(all).map(([piece, color]) => [piece, new Color(color)])) as Clothes;
}

const BOTH = (
  name: 'shoulder' | 'upper_arm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot',
  x: number,
  y = 0,
  z = 0,
) => ({ [`${name}_l`]: [x, y, z], [`${name}_r`]: [x, -y, -z] }) as Pose;

const STAND: Pose = {
  ...BOTH('upper_arm', 0.05, 0, -0.32),
  ...BOTH('forearm', -0.25),
  ...BOTH('thigh', 0),
  ...BOTH('shin', 0),
};
/** Hands in front, as everyone in a wall holds them. */
const IN_WALL: Pose = {
  ...BOTH('upper_arm', -0.3, 0, -0.42),
  ...BOTH('forearm', -0.55, 0, -0.75),
  ...BOTH('thigh', 0, 0, -0.08),
  ...BOTH('shin', 0),
  ...BOTH('foot', 0),
  chest: [0.06, 0, 0],
};
const IN_AIR: Pose = { ...IN_WALL, ...BOTH('thigh', -0.12, 0, -0.08), ...BOTH('shin', 0.45), ...BOTH('foot', 0.5) };

const READY: Pose = {
  ...BOTH('thigh', -0.75, 0, 0.12),
  ...BOTH('shin', 1.05),
  ...BOTH('foot', -0.3),
  ...BOTH('shoulder', 0),
  ...BOTH('upper_arm', -0.55, 0, 0.1),
  ...BOTH('forearm', -0.9),
  spine: [0.32, 0, 0],
  head: [-0.3, 0, 0],
};
const STRETCHED: Pose = {
  ...BOTH('thigh', -0.15, 0, 0.1),
  ...BOTH('shin', 0.35),
  ...BOTH('foot', 0.5),
  ...BOTH('shoulder', 0, 0, 0.35),
  ...BOTH('upper_arm', -0.25, 0, 2.15),
  ...BOTH('forearm', -0.12),
  spine: [0, 0, 0],
  head: [-0.2, 0, 0],
};

/** The kick: the moment when the foot meets the ball, the swing after it, and standing again. */
const HIT: Pose = {
  thigh_r: [-0.35, 0, 0],
  shin_r: [0.35, 0, 0],
  foot_r: [0.6, 0, 0],
  thigh_l: [-0.15, 0, 0.12],
  shin_l: [0.3, 0, 0],
  foot_l: [-0.15, 0, 0],
  hips: [-0.12, 0.25, 0.1],
  spine: [0.1, -0.2, 0],
  upper_arm_l: [-0.6, 0, 0.75],
  upper_arm_r: [0.75, 0, -0.35],
  forearm_l: [-0.4, 0, 0],
  forearm_r: [-0.5, 0, 0],
  head: [0.2, 0, 0],
};
const SWING: Pose = {
  ...HIT,
  thigh_r: [-0.95, 0, 0.05],
  shin_r: [0.25, 0, 0],
  hips: [-0.15, 0.55, 0.08],
  spine: [0.16, -0.35, 0],
  upper_arm_l: [-0.75, 0, 0.35],
  upper_arm_r: [0.7, 0, -0.45],
  head: [0, 0.1, 0],
};
const WATCH: Pose = {
  ...STAND,
  thigh_r: [-0.18, 0, -0.06],
  shin_r: [0.15, 0, 0],
  foot_r: [0, 0, 0],
  thigh_l: [0.08, 0, 0.06],
  shin_l: [0.12, 0, 0],
  foot_l: [0, 0, 0],
  hips: [0, 0, 0],
  spine: [0.04, 0, 0],
  head: [0, 0, 0],
};
const CHEER: Pose = {
  ...WATCH,
  upper_arm_l: [-0.2, 0, 2.1],
  upper_arm_r: [-0.2, 0, -2.1],
  forearm_l: [-0.3, 0, 0],
  forearm_r: [-0.3, 0, 0],
  head: [-0.25, 0, 0],
  spine: [-0.1, 0, 0],
};

const ease = (x: number) => {
  const share = Math.min(1, Math.max(0, x));
  return share * share * (3 - 2 * share);
};

/** Everyone on the pitch, in metres. Without the model from the file they are the plain people that other labs have. */
export class Players extends Group {
  private readonly wall: { person: Person; x: number }[];
  private readonly keeper: Person;
  /** The keeper tips about the middle of the body, as the physics has it. */
  private readonly middle = new Group();
  private readonly kicker: Person;

  constructor(kit: Kit, model: FigureModel | null) {
    super();
    const facing = { goal: Math.PI / 2 - 0.12, ball: -Math.PI / 2 };
    this.wall = PITCH.wall.map(([x, z], i) => {
      const person = new Person(kit, model, facing.ball, dressed(WALL, i));
      person.position.set(x, 0, z);
      person.scale.setScalar(0.97 + 0.02 * ((i * 3) % 4));
      person.pose({ head: [-0.05, (i - 2) * 0.12, 0] });
      this.add(person);
      return { person, x };
    });
    this.keeper = new Person(kit, model, facing.ball, dressed(GOALIE, 5, { hands: '#e9ecec', arms: GOALIE.shirt }));
    this.middle.position.x = PITCH.keeper[0];
    this.kicker = new Person(kit, model, facing.goal, dressed(KICKER, 1));
    this.kicker.position.set(-0.3, 0, -0.27);
    this.add(this.middle.add(this.keeper), this.kicker);
  }

  /** The wall jumps, the keeper dives, and the one who kicked looks after the ball. `goal` is how long ago it went in, or -1. */
  show(s: FlightState, kick: Parameters<typeof jump>[1], time: number, goal: number): void {
    for (const { person, x } of this.wall) {
      const high = jump(time, kick, x);
      person.position.y = high;
      person.pose(between(IN_WALL, IN_AIR, Math.min(1, high / 0.1)));
    }
    const [z = 0, y = 0, lean = 0] = s.keeper;
    const stretched = s.jumped ? ease(Math.abs(lean) / 0.9) : 0;
    this.middle.position.set(this.middle.position.x, y, z);
    this.middle.rotation.x = lean;
    // With bent knees the feet would hang in the air.
    this.keeper.position.y = -KEEPER.middle - (this.keeper.figure ? 0.13 * (1 - stretched) : 0);
    this.keeper.pose(between(READY, STRETCHED, stretched));
    const kicked = between(between(HIT, SWING, ease(time / 0.16)), WATCH, ease((time - 0.22) / 0.45));
    this.kicker.pose(between(kicked, CHEER, goal > 0 ? ease((goal - 0.15) / 0.3) : 0));
  }
}

class Person extends Group {
  readonly figure: Figure | null;

  constructor(kit: Kit, model: FigureModel | null, facing: number, clothes: Clothes) {
    super();
    this.figure = model?.make(clothes) ?? null;
    if (this.figure) {
      this.figure.rotation.y = facing;
      this.add(this.figure);
      return;
    }
    const body = kit.solid({ body: person() }, { edge: null });
    body.material.color.copy(clothes.shirt).multiplyScalar(1.6);
    body.rotation.y = facing - Math.PI / 2;
    body.castShadow = true;
    this.add(body);
  }
  pose(pose: Pose): void {
    this.figure?.pose(pose);
  }
}
