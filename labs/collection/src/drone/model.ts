import { limb, type Point } from '@nablara/scene/pieces';
import { DRONE } from '@nablara/sim/drone';
import {
  type BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadPieces } from '../shared/pieces.ts';

/** Where the propellers are: forward is +x and right is +z. Front left, front right, back left, back right. */
export const CORNERS: readonly (readonly [number, number])[] = [
  [1, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
];
/** Front left and back right go round with the clock, seen from above, and the other two against it. */
export const ROUND = [1, -1, -1, 1] as const;
/** How high over the drone's middle the propellers turn, m. */
export const AXLE = 0.03;

/** Made in Blender: assets/drone/build_drone.py. */
const FILE = new URL('../../../../assets/drone/drone.glb', import.meta.url).href;
/** The pieces in the order that the file counts in: pale for the drawing, and as such things look for the real place. */
const LOOKS = {
  bench: {
    shell: '#eef1f1',
    belly: '#a9b3b8',
    seam: '#5f6a71',
    arm: '#cdd4d7',
    motor: '#77828a',
    metal: '#aab3b8',
    rubber: '#5f6a71',
    glass: '#2b343b',
    front: '#ffffff',
    rear: '#8d979d',
    blade: '#87929a',
    tip: '#6f7a82',
  },
  day: {
    shell: '#eceeec',
    belly: '#4a5157',
    seam: '#23282c',
    arm: '#d4d7d6',
    motor: '#2f353a',
    metal: '#9aa2a7',
    rubber: '#1e2225',
    glass: '#10161c',
    front: '#ffffff',
    rear: '#c4161c',
    blade: '#24292d',
    tip: '#24292d',
  },
} as const;
type Look = keyof typeof LOOKS;
type Shapes = Record<'body' | 'prop', BufferGeometry>;

export interface Drone {
  /** All of it, in metres, around its own middle. */
  body: Group;
  /** Each turns about its own axle: front left, front right, back left, back right. */
  propellers: Group[];
  /** Shows the propellers as the eye sees them when they are fast, or their blades. */
  blur(on: boolean): void;
}
export type DroneMaker = () => Drone;

/** Loads the drone. If the file is lost, a simpler one is drawn. */
export async function loadDrone(look: Look): Promise<DroneMaker> {
  const shapes = await loadPieces(FILE, ['body', 'prop'], LOOKS[look], { snap: 0 }).catch((error) => {
    console.warn('The drone did not load, so a simpler one is drawn.', error);
    return null;
  });
  return () => assemble(shapes ? { body: shapes.body.clone(), prop: shapes.prop.clone() } : simple(look), look);
}

/** The same propeller in a mirror, for those that go round the other way. */
function mirrored(shape: BufferGeometry): BufferGeometry {
  const other = shape.clone().scale(1, 1, -1);
  const { index } = other;
  if (index)
    for (let k = 0; k < index.count; k += 3) {
      const [b, c] = [index.getX(k + 1), index.getX(k + 2)];
      index.setX(k + 1, c).setX(k + 2, b);
    }
  return other;
}

function assemble({ body: hull, prop }: Shapes, look: Look): Drone {
  const pale = look === 'bench';
  const paint = pale
    ? new MeshLambertMaterial({ vertexColors: true })
    : new MeshPhongMaterial({ vertexColors: true, specular: 0x3a3f44, shininess: 45 });
  const body = new Group();
  const shell = new Mesh(hull, paint);
  shell.castShadow = shell.receiveShadow = !pale;
  if (pale) {
    // Thin edges make it look drawn.
    const ink = new LineBasicMaterial({ color: '#87929a' });
    shell.add(new LineSegments(new EdgesGeometry(hull, 50), ink));
  }
  body.add(shell);
  const other = mirrored(prop);
  const blurs: Mesh[] = [];
  const blades: Mesh[] = [];
  const haze = pale ? null : smear();
  const propellers = CORNERS.map(([x, z], i) => {
    const propeller = new Group();
    propeller.position.set(x * DRONE.arm, AXLE, z * DRONE.arm);
    const blade = new Mesh((ROUND[i] ?? 1) > 0 ? prop : other, paint);
    propeller.add(blade);
    blades.push(blade);
    if (haze) {
      const disc = new Mesh(haze.shape, haze.material);
      disc.visible = false;
      disc.castShadow = true;
      propeller.add(disc);
      blurs.push(disc);
    }
    body.add(propeller);
    return propeller;
  });
  return {
    body,
    propellers,
    blur(on) {
      for (const disc of blurs) disc.visible = on;
      if (haze) for (const blade of blades) blade.visible = !on;
    },
  };
}

/** What the eye sees of two fast blades: a thin disc that is a little darker where they have just been. */
function smear(): { shape: BufferGeometry; material: Material } {
  const size = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (pen) {
    const half = size / 2;
    const round = pen.createConicGradient(0, half, half);
    for (let i = 0; i <= 32; i++) {
      const lobe = Math.abs(Math.cos((2 * Math.PI * i) / 32)) ** 3;
      round.addColorStop(i / 32, `rgba(30,35,40,${0.16 + 0.3 * lobe})`);
    }
    pen.fillStyle = round;
    pen.beginPath();
    pen.arc(half, half, half - 2, 0, 7);
    pen.fill();
    // The tips draw a clear ring, and the hub stays dark.
    pen.lineWidth = 3;
    pen.strokeStyle = 'rgba(30,35,40,.42)';
    pen.stroke();
    pen.fillStyle = 'rgba(30,35,40,.95)';
    pen.beginPath();
    pen.arc(half, half, half * 0.075, 0, 7);
    pen.fill();
  }
  const map = new CanvasTexture(canvas);
  const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide });
  material.addEventListener('dispose', () => map.dispose());
  return { shape: new CircleGeometry(DRONE.blade, 40).rotateX(-Math.PI / 2).translate(0, 0.002, 0), material };
}

/** Plain shapes, for when the file doesn't come. */
function simple(look: Look): Shapes {
  const colored = (shape: BufferGeometry, hex: string) => {
    const color = new Color(hex);
    const count = shape.getAttribute('position').count;
    const paint = Array.from({ length: count }, () => color.toArray()).flat();
    shape.deleteAttribute('uv');
    return shape.setAttribute('color', new Float32BufferAttribute(paint, 3));
  };
  const joined = (shapes: BufferGeometry[]) => {
    const all = mergeGeometries(shapes);
    for (const shape of shapes) shape.dispose();
    return all;
  };
  const { shell, arm, motor, blade, glass } = LOOKS[look];
  const { feet } = DRONE;
  const corners = CORNERS.flatMap(([x, z]) => {
    const end: Point = [x * DRONE.arm, 0.006, z * DRONE.arm];
    return [
      colored(limb([x * 0.04, 0.005, z * 0.02], end, 0.007), arm),
      colored(limb(end, [x * 0.12, 0.005 - feet, z * 0.12], 0.005), arm),
      colored(new CylinderGeometry(0.014, 0.014, 0.03, 16).translate(end[0], 0.012, end[2]), motor),
    ];
  });
  return {
    body: joined([
      colored(new SphereGeometry(0.05, 24, 16).scale(2, 0.6, 0.9), shell),
      colored(new SphereGeometry(0.016, 16, 12).translate(0.085, -0.035, 0), glass),
      ...corners,
    ]),
    prop: joined([
      colored(limb([-DRONE.blade + 0.01, 0, 0], [DRONE.blade - 0.01, 0, 0], 0.01).scale(1, 0.15, 1), blade),
    ]),
  };
}
