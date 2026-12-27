import type { Kit } from '@nablara/lab/kit';
import { between, type Clothes, type Figure, type FigureModel, type Pose } from '@nablara/scene/figure';
import { person } from '@nablara/scene/pieces';
import type { FlightParams } from '@nablara/sim/ball-flight';
import { Color, Group } from 'three';
import { PITCH } from './index.ts';
import { Strike } from './strike.ts';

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

/** What the arms, back and head do when it goes in. The legs stay where they stand. */
const CHEER: Pose = {
  upper_arm_l: [-0.2, 0, 2.1],
  upper_arm_r: [-0.2, 0, -2.1],
  forearm_l: [-0.3, 0, 0],
  forearm_r: [-0.3, 0, 0],
  spine: [-0.05, 0, 0],
  chest: [-0.05, 0, 0],
  neck: [-0.1, 0, 0],
  head: [-0.15, 0, 0],
};

const ease = (x: number) => {
  const share = Math.min(1, Math.max(0, x));
  return share * share * (3 - 2 * share);
};

/** The one who kicks, in metres. Without the model from the file it is a plain person, as other labs have. */
export class Kicker extends Group {
  private readonly figure: Figure | null;
  private readonly look: { shoe: readonly number[]; ball: number };
  private strike: Strike | null = null;

  /** `ball` is how large the ball is drawn. */
  constructor(kit: Kit, model: FigureModel | null, ball: number) {
    super();
    this.figure = model?.make(CLOTHES) ?? null;
    this.look = { shoe: this.figure?.shape('foot_r') ?? [], ball };
    if (this.figure) {
      this.add(this.figure);
      return;
    }
    const body = kit.solid({ body: person() }, { edge: null });
    body.material.color.copy(CLOTHES.shirt).multiplyScalar(1.6);
    body.rotation.y = -Math.PI / 2;
    body.castShadow = true;
    this.add(body);
  }

  /** Gets ready for a kick with these settings. */
  begin(params: Readonly<FlightParams>): void {
    this.strike = new Strike(params, PITCH.runUp, this.look);
    // The kick goes along z here, and along x turned aside in the scene.
    this.rotation.y = Math.PI / 2 - params.aside;
  }

  /** `time` is 0 when the foot meets the ball. `goal` is how long ago it went in, or -1. */
  show(time: number, goal: number): void {
    if (!this.strike) return;
    const { at, facing, pose } = this.strike.at(time);
    const [person] = this.children;
    person?.position.copy(at);
    if (!this.figure) return;
    this.figure.rotation.y = facing;
    const glad = goal > 0 ? ease((goal - 0.15) / 0.4) : 0;
    this.figure.pose(glad ? { ...pose, ...between(pick(pose), CHEER, glad) } : pose);
  }
}

const pick = (pose: Pose): Pose =>
  Object.fromEntries(Object.keys(CHEER).map((name) => [name, pose[name as keyof Pose] ?? [0, 0, 0]]));
