import {
  type Bone,
  type BufferGeometry,
  type Color,
  DataTexture,
  Euler,
  Group,
  LinearFilter,
  type Material,
  type Matrix4,
  MeshLambertMaterial,
  MeshPhongMaterial,
  type Object3D,
  Quaternion,
  type SkinnedMesh,
  SRGBColorSpace,
  type Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

/** Made in Blender: build_figure.py and build_robot.py in assets/figure. Both have the same joints. */
const FILES = {
  person: new URL('../../../../assets/figure/figure.glb', import.meta.url).href,
  robot: new URL('../../../../assets/figure/robot.glb', import.meta.url).href,
};

/** What a figure is made of, in the order that the file counts in. */
const PIECES = ['skin', 'hair', 'shirt', 'shorts', 'socks', 'shoes', 'hands', 'arms', 'eyes', 'trim', 'knees'] as const;
/** Hands, arms and knees are skin unless they have a colour: gloves, long sleeves and long trousers. */
export type Clothes = Record<Exclude<(typeof PIECES)[number], 'hands' | 'arms' | 'knees' | 'eyes'>, Color> & {
  hands?: Color;
  arms?: Color;
  knees?: Color;
  eyes?: Color;
};

type Side = 'l' | 'r';
export type Joint =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | `${'shoulder' | 'upper_arm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot'}_${Side}`;
/**
 * How far each joint is turned from where it is at rest, in radians, one after another: about the line from the person's right
 * to the left, about the upright line, and about the line toward the front. Standing, the person looks along z, with x to their
 * left. The three lines go along with the part of the body above the joint.
 */
export type Pose = Partial<Record<Joint, readonly [x: number, y: number, z: number]>>;

/** The figure as it came from the file. Every scene makes its own people from it. */
export class FigureModel {
  private readonly root: Object3D;
  constructor(root: Object3D) {
    this.root = root;
  }
  /** With `shine`, 0 to 100 or so, the sun glints on it. Skin and cloth have none. */
  make(clothes: Clothes, shine = 0): Figure {
    return new Figure(clone(this.root), clothes, shine);
  }
}

const loads = new Map<string, Promise<FigureModel | null>>();
/** Loads a figure once. Without it a scene can still run, so a failed download is no error: then there is no model. */
export function loadFigure(name: keyof typeof FILES = 'person'): Promise<FigureModel | null> {
  const known = loads.get(name);
  if (known) return known;
  const loading = new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(FILES[name])
    .then(({ scene }) => {
      // Without it nobody would know what is cloth and what is skin.
      scene.traverse((part) => {
        if ((part as SkinnedMesh).isSkinnedMesh && !(part as SkinnedMesh).geometry.hasAttribute('uv'))
          throw new Error('The figure has lost its clothes');
      });
      return new FigureModel(scene);
    })
    .catch((error) => {
      console.warn('The figure did not load, so people are drawn simply.', error);
      loads.delete(name);
      return null;
    });
  loads.set(name, loading);
  return loading;
}

interface Turn {
  bone: Bone;
  /** From the way a joint points in the file to the lines of the body, and back. */
  before: Quaternion;
  after: Quaternion;
  /** From the standing figure to this joint. */
  into: Matrix4;
}
const angles = new Euler();
const turned = new Quaternion();

/** A person 1.8 m tall, in metres, standing on y = 0. */
export class Figure extends Group {
  readonly skin: SkinnedMesh<BufferGeometry, MeshLambertMaterial | MeshPhongMaterial>;
  private readonly joints = new Map<string, Turn>();

  constructor(root: Object3D, clothes: Clothes, shine = 0) {
    super();
    this.add(root);
    root.updateMatrixWorld(true);
    let skin: SkinnedMesh | undefined;
    root.traverse((part) => {
      if ((part as SkinnedMesh).isSkinnedMesh) skin = part as SkinnedMesh;
      if (!(part as Bone).isBone) return;
      const rest = part.getWorldQuaternion(new Quaternion());
      const parent = part.parent?.getWorldQuaternion(new Quaternion()) ?? new Quaternion();
      const into = part.matrixWorld.clone().invert();
      this.joints.set(part.name, { bone: part as Bone, before: parent.invert(), after: rest, into });
    });
    if (!skin) throw new Error('The figure has no body');
    (skin.material as Material).dispose();
    const map = paint(clothes);
    const material = shine
      ? new MeshPhongMaterial({ map, shininess: shine, specular: 0x55595c })
      : new MeshLambertMaterial({ map });
    material.addEventListener('dispose', () => map.dispose());
    this.skin = Object.assign(skin, { material }) as Figure['skin'];
    // Its box is that of the rest pose, and a diver leaves it.
    this.skin.frustumCulled = false;
    this.skin.castShadow = this.skin.receiveShadow = true;
  }

  /** Puts a thing on: a skate, or something in a hand. Its shape is given as it lies on the figure that stands at rest. */
  wear(name: Joint, thing: Object3D): void {
    const joint = this.joint(name);
    thing.applyMatrix4(joint.into);
    joint.bone.add(thing);
  }

  /** Where a joint is now, in the lines of whatever the figure stands in. */
  where(name: Joint, out: Vector3): Vector3 {
    this.updateWorldMatrix(true, false);
    const { bone } = this.joint(name);
    bone.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(bone.matrixWorld);
    return this.parent ? this.parent.worldToLocal(out) : out;
  }

  private joint(name: string): Turn {
    const joint = this.joints.get(name);
    if (!joint) throw new Error(`The figure has no ${name}`);
    return joint;
  }

  /** Turns the joints that are named. The others stay as they are. */
  pose(pose: Pose): this {
    for (const [name, turn] of Object.entries(pose)) {
      const joint = this.joint(name);
      turned.setFromEuler(angles.set(...turn));
      joint.bone.quaternion.copy(joint.before).multiply(turned).multiply(joint.after);
    }
    return this;
  }
}

/** Between two poses that name the same joints. */
export function between(from: Pose, to: Pose, share: number): Pose {
  const pose: Pose = {};
  for (const name of new Set([...Object.keys(from), ...Object.keys(to)]) as Set<Joint>) {
    const [a, b] = [from[name] ?? [0, 0, 0], to[name] ?? [0, 0, 0]];
    pose[name] = [0, 1, 2].map((i) => (a[i] as number) + ((b[i] as number) - (a[i] as number)) * share) as [
      number,
      number,
      number,
    ];
  }
  return pose;
}

const [ACROSS, DOWN] = [16, 8];
/** One column for each piece. Down each column it gets darker, for places that see little of the sky. */
function paint(clothes: Clothes): DataTexture {
  const data = new Uint8Array(ACROSS * DOWN * 4).fill(255);
  for (const [i, piece] of PIECES.entries()) {
    const color = clothes[piece] ?? (piece === 'eyes' ? clothes.hair : clothes.skin);
    for (let j = 0; j < DOWN; j++) {
      const light = 1 - 0.55 * ((j + 0.5) / DOWN) ** 1.2;
      const { r, g, b } = color.clone().multiplyScalar(light).convertLinearToSRGB();
      data.set([r * 255, g * 255, b * 255], (j * ACROSS + i) * 4);
    }
  }
  const map = new DataTexture(data, ACROSS, DOWN);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
