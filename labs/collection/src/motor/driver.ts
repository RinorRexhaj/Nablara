import type { Clothes, Figure, FigureModel, Pose } from '@nablara/scene/figure';
import { BoxGeometry, Color, Group, Mesh, MeshLambertMaterial, TorusGeometry } from 'three';

const colors = (all: Record<string, string>) =>
  Object.fromEntries(Object.entries(all).map(([piece, hex]) => [piece, new Color(hex)])) as unknown as Clothes;
/** A pale shell, and dark joints. Yellow, orange and blue already have a meaning here. */
const [SHELL, HANDS, DARK] = ['#e9ece9', '#d3d9d9', '#39434b'];
export const ROBOT = colors({ skin: SHELL, hands: HANDS, shorts: DARK, trim: DARK, shoes: DARK, hair: '#161d23' });
/** Sitting, with both hands on the wheel. */
const SITTING: Pose = {
  hips: [-0.32, 0, 0],
  spine: [0.06, 0, 0],
  chest: [0.1, 0, 0],
  head: [0.18, 0, 0],
  // Worked out from where the wheel is, so that the hands close around its rim.
  upper_arm_l: [-0.66, -0.3, -0.03],
  upper_arm_r: [-0.66, 0.3, 0.03],
  forearm_l: [-0.96, -0.25, -0.41],
  forearm_r: [-0.96, 0.25, 0.41],
  hand_l: [0.76, 0.58, -0.06],
  hand_r: [0.76, -0.58, 0.06],
  // The left foot rests on the floor.
  thigh_l: [-1.62, 0, -0.05],
  shin_l: [0.95, 0, 0],
  foot_l: [0.88, 0, 0],
  thigh_r: [-1.5, 0, -0.03],
  shin_r: [0.8, 0, 0],
};
/** Where the hips are, and the side that the robot sits on, m. */
const SEAT = [-0.1, 0.62, -0.37] as const;
/** The right foot turns this far down as the pedal goes to the floor, from here on. */
const [REST, PRESS] = [0.28, 0.4];

/** A robot at the wheel, whose right foot does what the pedal does. */
export class Driver extends Group {
  private readonly figure: Figure | null;
  private readonly pedal: Mesh;

  constructor(model: FigureModel | null) {
    super();
    this.figure = model?.make(ROBOT, 60).pose(SITTING) ?? null;
    if (this.figure) {
      this.figure.position.set(SEAT[0], SEAT[1] - 1, SEAT[2]);
      this.figure.rotation.y = Math.PI / 2;
      this.add(this.figure);
    }
    const grey = new MeshLambertMaterial({ color: 0x3a444d });
    const wheel = new Mesh(new TorusGeometry(0.175, 0.016, 10, 36), grey);
    wheel.rotation.set(0, Math.PI / 2, 0);
    const rim = new Group().add(wheel);
    rim.position.set(0.29, 0.93, SEAT[2]);
    rim.rotation.z = -0.28;
    this.pedal = new Mesh(
      new BoxGeometry(0.018, 0.17, 0.07).translate(0, 0.085, 0),
      new MeshLambertMaterial({ color: 0x1f262c }),
    );
    this.pedal.position.set(0.74, 0.34, -0.17);
    this.add(rim, this.pedal);
  }

  /** `down` is −1 with the foot off the pedal, and 1 with the pedal on the floor. */
  press(down: number): void {
    const share = (down + 1) / 2;
    this.pedal.rotation.z = -0.83 - PRESS * share;
    this.figure?.pose({ foot_r: [REST + PRESS * share, 0, 0] });
  }
}
