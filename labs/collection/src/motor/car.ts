import { type CoatLight, coatMaterial } from '@nablara/scene';
import { Dots } from '@nablara/scene/pieces';
import { CAR } from '@nablara/sim/magnets';
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  FrontSide,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  PlaneGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, painted } from '../shared/shapes.ts';
import { type CarModel, loadCar, mirrored } from './model.ts';

/** Our own car, in metres. It drives toward +x, and its middle is 0, 0. The axles are this far from the middle. */
export const AXLE = 1.35;
/** The motor lies this far along the car, in front of the back axle. */
export const MOTOR_AT = -AXLE + 0.27;
const { wheel: R } = CAR;
const TRACK = 0.785;
/** Where the four wheels stand: along the car, and to the side. */
export const WHEELS = [
  [AXLE, TRACK],
  [AXLE, -TRACK],
  [-AXLE, -TRACK],
  [-AXLE, TRACK],
] as const;

/** The side of the car that is put away: 1 where z is positive, −1 where it is negative, or neither. */
export type Side = 1 | 0 | -1;
/** The parts of a car. The lab moves them, whatever they are made of. */
export interface Car {
  body: Object3D & { open(away: Side): void };
  wheels: Object3D & { roll(turn: number, fast: number, away: Side): void };
  floor: Mesh;
  seats: Mesh;
  /** What throws the shadow of the whole car, or null when its parts throw their own. */
  solid: Mesh | null;
  /** Whether the lamps behind shine brightly. */
  brake(on: boolean): void;
  /** The soft light around the lamps, for a viewer at `eye`. Without the car's file there is none. */
  glow?: Object3D & { look(eye: Vector3, braking: boolean): void };
}

const both = (half: BufferGeometry) => [half.clone(), mirrored(half)] as const;
const joined = (shapes: readonly BufferGeometry[]): BufferGeometry => {
  const all = mergeGeometries([...shapes]);
  for (const shape of shapes) shape.dispose();
  return all;
};

/** The body: paint under a clear coat, clear doors and windows, and the lamps. One of its sides can be put away. */
class Body extends Group {
  /** Each shape starts with side 1, and that side ends here. */
  private readonly halves: { shape: BufferGeometry; first: number }[] = [];
  readonly tail: MeshBasicMaterial;

  constructor(model: CarModel, light: CoatLight) {
    super();
    const whole = (half: BufferGeometry) => {
      const [near, far] = both(half);
      const first = near.index?.count ?? 0;
      const shape = joined([near, far]);
      this.halves.push({ shape, first });
      return shape;
    };
    const lit = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.tail = lit();
    // Only the glass toward the viewer is drawn. The far side of the dome would lie over or under the near one, triangle by triangle.
    const glass = coatMaterial(light, { glass: true });
    glass.side = FrontSide;
    this.add(
      new Mesh(whole(model.paint), coatMaterial(light, { flakes: 0.5 })),
      new Mesh(whole(model.lamps), lit()),
      new Mesh(whole(model.tail), this.tail),
      new Mesh(whole(model.panes), glass),
    );
  }

  open(away: Side): void {
    for (const { shape, first } of this.halves)
      shape.setDrawRange(away === 1 ? first : 0, away === -1 ? first : Number.POSITIVE_INFINITY);
  }
}

/** The light around the lamps: the width of each dot in metres, how many follow half of each strip, and how strong they are. */
const HAZE = { wide: 0.36, along: 8, front: new Color(0.055, 0.064, 0.073), behind: new Color(0.17, 0.012, 0.007) };

/**
 * The soft light around the lamps, as a camera sees it: a row of dots along the white strip in front and the red one behind. It
 * shows only from where the lamp can be seen, and in front of the car, so that no edge of the car cuts it off.
 */
class Glow extends Dots {
  private readonly lamps: { at: Vector3; out: Vector3; color: Color; behind: boolean }[] = [];
  private readonly toEye = new Vector3();
  private readonly tint = new Color();

  constructor(model: CarModel) {
    const count = 2 * 2 * HAZE.along;
    super(count, HAZE.wide, new Color(0, 0, 0), { soft: true, exact: true });
    this.material.blending = AdditiveBlending;
    // Mist and the colours of film would turn a dark dot, which adds nothing, into a grey one.
    this.material.fog = this.material.toneMapped = false;
    this.renderOrder = 4;
    // The strips lie higher than this. The thin line along each side below has no such light around it.
    const LOW = 0.4;
    /** The corners of half a strip, from the middle of the car outward. */
    const cornersOf = (shape: BufferGeometry) => {
      const corners = shape.getAttribute('position');
      return Array.from({ length: corners.count }, (_, i) => new Vector3().fromBufferAttribute(corners, i))
        .filter(({ y }) => y > LOW)
        .sort((a, b) => a.z - b.z);
    };
    const place = (at: Vector3, out: Vector3, color: Color, behind: boolean) => {
      for (const side of [1, -1])
        this.lamps.push({
          at: at.clone().setZ(side * at.z),
          out: out
            .clone()
            .setZ(side * out.z)
            .normalize(),
          color,
          behind,
        });
    };
    for (const behind of [false, true]) {
      const corners = cornersOf(behind ? model.tail : model.lamps);
      const far = corners.at(-1)?.z ?? 0;
      for (let i = 0; i < HAZE.along; i++) {
        // All dots are equally far apart, also where the strip has few corners.
        const z = ((i + 0.5) / HAZE.along) * far;
        const next = corners.findIndex((corner) => corner.z >= z);
        const [a, b] = [corners[next - 1], corners[next]];
        if (!a || !b) continue;
        const out = new Vector3(behind ? -1 : 1, 0, 0.6 * (i / HAZE.along) ** 3);
        place(a.clone().lerp(b, (z - a.z) / (b.z - a.z || 1)), out, behind ? HAZE.behind : HAZE.front, behind);
      }
    }
  }

  look(eye: Vector3, braking: boolean): void {
    let shown = 0;
    for (const { at, out, color, behind } of this.lamps) {
      if (behind && !braking) continue;
      const { x, y, z } = this.toEye.subVectors(eye, at).normalize();
      const seen = out.x * x + out.y * y + out.z * z;
      if (seen <= 0) continue;
      this.color(shown, this.tint.copy(color).multiplyScalar(seen));
      this.put(shown++, at.x + 0.3 * x, at.y + 0.3 * y, at.z + 0.3 * z);
    }
    this.show(shown);
  }
}

/** The four wheels: closed discs with dark slots. Turning fast, the slots melt into a grey ring. */
class Wheels extends Group {
  readonly tyres: InstancedMesh;
  private readonly spokes: InstancedMesh<BufferGeometry, MeshLambertMaterial>;
  private readonly blur: InstancedMesh<BufferGeometry, MeshLambertMaterial>;
  private readonly hold: InstancedMesh;
  private readonly place = new Matrix4();
  private readonly turned = new Matrix4();
  private first = true;

  constructor(model: CarModel) {
    super();
    // The file has a fifth of a wheel.
    const round = (fifth: BufferGeometry) =>
      joined([0, 1, 2, 3, 4].map((k) => fifth.clone().rotateZ((k * 2 * Math.PI) / 5)));
    const four = <T extends Material>(shape: BufferGeometry, material: T) =>
      new InstancedMesh(shape, material, WHEELS.length);
    this.tyres = four(round(model.tyre), new MeshLambertMaterial({ vertexColors: true }));
    this.spokes = four(round(model.spokes), new MeshLambertMaterial({ vertexColors: true, transparent: true }));
    this.blur = four(
      // It lies on the hollow disc, where the slots are.
      new CylinderGeometry(0.206, 0.104, 0.0405, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.076),
      new MeshLambertMaterial({ color: 0x4a5359, transparent: true, depthWrite: false, side: BackSide }),
    );
    this.hold = four(model.corner.clone(), new MeshLambertMaterial({ vertexColors: true }));
    for (const part of [this.tyres, this.spokes, this.blur, this.hold]) part.frustumCulled = false;
    this.add(this.tyres, this.spokes, this.blur, this.hold);
  }

  /**
   * `turn` is how far they have turned, and `fast` how far they turn from one picture to the next, both in radians. The back wheel
   * on the side `away` is left out, because it hides the motor.
   */
  roll(turn: number, fast: number, away: Side): void {
    const shown = WHEELS.filter(([x, z]) => x > 0 || Math.sign(z) !== away);
    for (const [i, [x, z]] of shown.entries()) {
      // Each wheel shows its outside. What holds it doesn't turn with it.
      this.place.makeRotationY(z > 0 ? 0 : Math.PI);
      this.turned.makeRotationZ(-turn).multiply(this.place).setPosition(x, R, z);
      for (const part of [this.tyres, this.spokes, this.blur]) part.setMatrixAt(i, this.turned);
      this.hold.setMatrixAt(i, this.place.setPosition(x, R, z));
    }
    for (const part of [this.tyres, this.spokes, this.blur, this.hold]) {
      part.count = shown.length;
      part.instanceMatrix.needsUpdate = true;
    }
    const share = Math.min(1, Math.max(0, (fast - 0.22) / 0.4));
    this.spokes.material.opacity = 1 - 0.85 * share;
    this.blur.material.opacity = 0.4 * share;
    // The first picture has it too, unseen. Otherwise the graphics chip would only get it ready while the car drives, and stall.
    this.blur.visible = share > 0 || this.first;
    this.first = false;
  }
}

/** The car from Blender. */
function real(model: CarModel, light: CoatLight): Car {
  const look = new MeshLambertMaterial({ vertexColors: true });
  const seats = [-0.37, 0.37].flatMap((z) => both(model.seat).map((half) => half.translate(0, 0, z)));
  const body = new Body(model, light);
  const wheels = new Wheels(model);
  // A plain block of the same outline, with four discs. It is never seen, and its shadow looks the same as that of the whole car.
  const discs = WHEELS.map(([x, z]) => {
    const disc = new CylinderGeometry(R, R, 0.2, 18)
      .rotateX(Math.PI / 2)
      .translate(x, R, z)
      .deleteAttribute('uv');
    return disc.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(disc.getAttribute('position').count * 3), 3),
    );
  });
  const solid = new Mesh(
    joined([...both(model.hull), ...discs]),
    new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  solid.castShadow = true;
  // It has corners only while the shadow is drawn. Otherwise the picture would wait for a block that nobody sees.
  const drawn = (corners: number) => () => solid.geometry.setDrawRange(0, corners);
  solid.onBeforeShadow = drawn(Number.POSITIVE_INFINITY);
  solid.onAfterShadow = drawn(0);
  drawn(0)();
  return {
    body,
    wheels,
    solid,
    floor: new Mesh(joined(both(model.floor)), look),
    seats: new Mesh(joined([...both(model.inside), ...seats, column()]), look),
    brake: (on) => body.tail.color.setScalar(on ? 1 : 0.42),
    glow: new Glow(model),
  };
}
/** Makes a car for a place with this light. */
export type CarMaker = (light: CoatLight) => Car;
export async function makeCar(): Promise<CarMaker> {
  const model = await loadCar();
  if (!model) return (await import('./simple.ts')).simple;
  return (light) => real(model, light);
}

/** From the steering wheel down to the front axle, and the screen. */
function column(): BufferGeometry {
  const shape = painted([
    [
      '#2f363c',
      [
        new RoundedBoxGeometry(0.02, 0.17, 0.3, 1, 0.008).rotateZ(-0.24).translate(0.59, 1.0, 0),
        bar([0.29, 0.93, -0.37], [0.76, 0.8, -0.37], 0.02),
        bar([0.76, 0.8, -0.37], [1.2, 0.37, -0.28], 0.014),
      ],
    ],
  ]);
  return shape.setIndex(Array.from({ length: shape.getAttribute('position').count }, (_, i) => i));
}
/** The road is darkest right under the car, where hardly any light of the sky gets in. This lies on the road. */
export function under(): Mesh {
  const [wide, high] = [256, 128];
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const pen = canvas.getContext('2d');
  const [long, across] = [5.4, 2.7];
  if (pen) {
    const spot = (x: number, z: number, halfX: number, halfZ: number, dark: number) => {
      pen.save();
      pen.translate((x / long + 0.5) * wide, (z / across + 0.5) * high);
      pen.scale((halfX / long) * wide, (halfZ / across) * high);
      const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let i = 0; i <= 8; i++) {
        const far = i / 8;
        soft.addColorStop(far, `rgba(8,10,14,${dark * (1 - far * far) ** 1.6})`);
      }
      pen.fillStyle = soft;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    };
    for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) spot(x, 0, 1.15, 1.18, 0.36);
    for (const [x, z] of WHEELS) spot(x, z, 0.36, 0.24, 0.85);
  }
  const map = new CanvasTexture(canvas);
  const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  const shade = new Mesh(new PlaneGeometry(long, across).rotateX(-Math.PI / 2).translate(0, 0.012, 0), material);
  shade.renderOrder = 0.5; // after the road, and before the see-through body
  return shade;
}
