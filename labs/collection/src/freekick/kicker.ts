import type { Kit } from '@nablara/lab/kit';
import { between, type Clothes, type Figure, type FigureModel, type Pose } from '@nablara/scene/figure';
import { person } from '@nablara/scene/pieces';
import { Color, Group } from 'three';

/** No club wears these on purpose. */
const CLOTHES = Object.fromEntries(
  Object.entries({
    shirt: '#f1f3f3',
    shorts: '#26303b',
    socks: '#f1f3f3',
    trim: '#26303b',
    skin: '#e0ac85',
    hair: '#4a3222',
    shoes: '#22262b',
  }).map(([piece, color]) => [piece, new Color(color)]),
) as Clothes;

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

/** The one who kicked, in metres. Without the model from the file it is a plain person, as other labs have. */
export class Kicker extends Group {
  private readonly figure: Figure | null;

  constructor(kit: Kit, model: FigureModel | null) {
    super();
    this.position.set(-0.3, 0, -0.27);
    const facing = Math.PI / 2 - 0.12;
    this.figure = model?.make(CLOTHES) ?? null;
    if (this.figure) {
      this.figure.rotation.y = facing;
      this.add(this.figure);
      return;
    }
    const body = kit.solid({ body: person() }, { edge: null });
    body.material.color.copy(CLOTHES.shirt).multiplyScalar(1.6);
    body.rotation.y = facing - Math.PI / 2;
    body.castShadow = true;
    this.add(body);
  }

  /** Swings through, and looks after the ball. `goal` is how long ago it went in, or -1. */
  show(time: number, goal: number): void {
    const kicked = between(between(HIT, SWING, ease(time / 0.16)), WATCH, ease((time - 0.22) / 0.45));
    this.figure?.pose(between(kicked, CHEER, goal > 0 ? ease((goal - 0.15) / 0.3) : 0));
  }
}
