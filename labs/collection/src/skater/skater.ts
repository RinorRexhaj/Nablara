import { between, type Clothes, type Figure, type FigureModel, type Pose } from '@nablara/scene/figure';
import { limb } from '@nablara/scene/pieces';
import { BoxGeometry, Color, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Under the shoe: the blade is this high, m. */
export const BLADE = 0.062;
const colors = (all: Record<string, string>) =>
  Object.fromEntries(Object.entries(all).map(([piece, hex]) => [piece, new Color(hex)])) as unknown as Clothes;
const CLOTHES = colors({
  skin: '#c58a62',
  hair: '#2c1f17',
  shirt: '#6a4c7d',
  arms: '#6a4c7d',
  shorts: '#2b3441',
  knees: '#2b3441',
  socks: '#2b3441',
  shoes: '#f0f1ee',
  trim: '#e4dcea',
});

/** Both poses stand on the left foot. */
const OPEN: Pose = {
  hips: [0.06, 0, 0.14],
  spine: [-0.04, 0, -0.08],
  chest: [-0.06, 0, -0.04],
  head: [0.02, 0, 0],
  shoulder_l: [0, 0, 0.12],
  shoulder_r: [0, 0, -0.12],
  upper_arm_l: [-0.12, 0, 0.98],
  upper_arm_r: [-0.12, 0, -0.98],
  forearm_l: [-0.14, 0, 0.08],
  forearm_r: [-0.14, 0, -0.08],
  hand_l: [0, 0, 0.1],
  hand_r: [0, 0, -0.1],
  thigh_l: [-0.1, 0, -0.24],
  shin_l: [0.12, 0, 0],
  foot_l: [-0.06, 0, 0.02],
  thigh_r: [0.95, -0.35, -0.42],
  shin_r: [0.12, 0, 0],
  foot_r: [0.7, 0, 0],
};
const CLOSED: Pose = {
  hips: [0.02, 0, 0.1],
  spine: [0, 0, -0.06],
  chest: [0.02, 0, -0.03],
  head: [-0.04, 0, 0],
  shoulder_l: [0, -0.15, 0],
  shoulder_r: [0, 0.15, 0],
  upper_arm_l: [-0.6, -1.05, -0.4],
  upper_arm_r: [-0.32, 1.1, 0.4],
  forearm_l: [-1.62, 0, 0],
  forearm_r: [-1.7, 0, 0],
  hand_l: [0, 0, 0],
  hand_r: [0, 0, 0],
  thigh_l: [0, 0, -0.2],
  shin_l: [0, 0, 0],
  foot_l: [0, 0, 0.02],
  thigh_r: [-0.52, 0, 0.33],
  shin_r: [0.62, 0, 0],
  foot_r: [0.45, 0, 0],
};

/** A skater in metres who spins on the blade under the left foot, right over 0, 0. */
export class Skater extends Group {
  readonly figure: Figure;
  private readonly foot = new Vector3();
  private readonly blades: Mesh[];

  constructor(model: FigureModel) {
    super();
    this.figure = model.make(CLOTHES);
    this.blades = (['l', 'r'] as const).map((side) => {
      const blade = skate(side === 'l' ? 1 : -1);
      this.figure.wear(`foot_${side}`, blade);
      return blade;
    });
    this.add(this.figure);
  }

  /** `out` is 1 with arms and leg spread wide, and 0 with everything close. */
  open(out: number): void {
    this.figure.pose(between(CLOSED, OPEN, out));
    this.figure.position.set(0, 0, 0);
    // The middle of the blade stands on the ice, right on the line that the skater turns about.
    const [blade] = this.blades as [Mesh];
    this.updateMatrixWorld(true);
    this.worldToLocal(blade.localToWorld(this.foot.set(FOOT.x, -BLADE, FOOT.z)));
    this.figure.position.set(-this.foot.x, -this.foot.y, -this.foot.z);
  }

  /** Where a hand is, in the lines of what the skater stands in. The skater turns, and so does the hand. */
  hand(side: 'l' | 'r', out: Vector3): Vector3 {
    return this.figure.where(`hand_${side}`, out).applyMatrix4(this.matrix);
  }
}

/** The middle of the left foot, as the figure stands at rest. */
const FOOT = { x: 0.2, z: 0.03, turn: 0.18 };
/** A blade with its two posts, as it lies under the foot of the figure at rest. `side` is 1 for the left foot. */
function skate(side: 1 | -1): Mesh {
  const shapes = [
    new BoxGeometry(0.006, 0.026, 0.3).translate(0, -BLADE + 0.013, 0.005),
    limb([0, -BLADE + 0.02, 0.09], [0, 0.012, 0.085], 0.014),
    limb([0, -BLADE + 0.02, -0.075], [0, 0.012, -0.07], 0.014),
  ].map((shape) => (shape.index ? shape.toNonIndexed() : shape));
  const blade = new Mesh(mergeGeometries(shapes), new MeshLambertMaterial({ color: 0x9aa7b2 }));
  for (const shape of shapes) shape.dispose();
  blade.geometry.rotateY(side * FOOT.turn).translate(side * FOOT.x, 0, FOOT.z);
  blade.castShadow = true;
  return blade;
}
