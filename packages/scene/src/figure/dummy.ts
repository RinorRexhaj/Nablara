import {
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  type Mesh,
  MeshPhongMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Made in Blender: assets/figure/build_dummy.py. */
const FILE = new URL('../../../../assets/figure/dummy.glb', import.meta.url).href;
/** Its shell takes the colour of the dummy. Then come its shorts and its foot, in the order that the file counts in. */
const KINDS = [new Color('#ffffff'), new Color('#77828e'), new Color('#4a525b')];

export interface DummyModel {
  shape: Mesh;
}

let load: Promise<DummyModel | null> | null = null;
/** Loads the dummy once. Without it a scene can still run, so a failed download is no error: then there is no model. */
export function loadDummy(): Promise<DummyModel | null> {
  load ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(FILE)
    .then(({ scene }) => {
      const shape = scene.getObjectByName('dummy')?.getObjectByProperty('isMesh', true) as Mesh | undefined;
      if (!shape?.geometry.hasAttribute('uv')) throw new Error('The dummy is not whole');
      shape.updateWorldMatrix(true, false);
      return { shape };
    })
    .catch((error) => {
      console.warn('The training dummy did not load, so a simple one is drawn.', error);
      load = null;
      return null;
    });
  return load;
}

export interface Place {
  x: number;
  z: number;
  /** Which way it looks: an angle about the upright line. At 0 it looks along z. */
  turn: number;
  color: Color;
}

const [spot, whole, tilt, looks] = [new Vector3(), new Vector3(1, 1, 1), new Quaternion(), new Quaternion()];
const [place, back, up] = [new Matrix4(), new Vector3(0, 0, 1), new Euler()];

/** Training dummies 1.8 m tall, in metres, on y = 0. All of them are drawn in one go. */
export class Dummies extends InstancedMesh<BufferGeometry, MeshPhongMaterial> {
  private readonly places: readonly Place[];

  constructor(model: DummyModel | null, places: readonly Place[]) {
    super(
      model ? painted(model.shape) : simple(),
      new MeshPhongMaterial({ vertexColors: true, specular: 0x2a2a2a, shininess: 30 }),
      places.length,
    );
    this.places = places;
    this.castShadow = this.receiveShadow = true;
    this.frustumCulled = false;
    for (const [i, { color }] of places.entries()) {
      this.setColorAt(i, color);
      this.lean(i, 0);
    }
  }

  /** Tips one of them about its foot, so far toward +x, in radians. */
  lean(i: number, far: number): void {
    const { x, z, turn } = this.places[i] as Place;
    tilt.setFromAxisAngle(back, -far).multiply(looks.setFromEuler(up.set(0, turn, 0)));
    this.setMatrixAt(i, place.compose(spot.set(x, 0, z), tilt, whole));
    this.instanceMatrix.needsUpdate = true;
  }
}

/** The shape in plain numbers, with a colour for each point: what it is made of, and darker where it sees little of the sky. */
function painted(shape: Mesh): BufferGeometry {
  const from = shape.geometry;
  const [at, uv] = [from.getAttribute('position'), from.getAttribute('uv')];
  const [places, colors] = [new Float32Array(at.count * 3), new Float32Array(at.count * 3)];
  const color = new Color();
  for (let i = 0; i < at.count; i++) {
    spot
      .fromBufferAttribute(at, i)
      .applyMatrix4(shape.matrixWorld)
      .toArray(places, i * 3);
    color.copy(KINDS[Math.floor(uv.getX(i) * 4)] ?? (KINDS[0] as Color));
    color.multiplyScalar(1 - 0.55 * uv.getY(i) ** 1.2).toArray(colors, i * 3);
  }
  const geometry = from.clone();
  geometry.deleteAttribute('uv');
  geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Without the file: a round board as wide as shoulders, and a head on it. */
function simple(): BufferGeometry {
  const parts = [
    new CapsuleGeometry(0.27, 0.96, 6, 16).scale(1, 1, 0.45).translate(0, 0.75, 0),
    new SphereGeometry(0.16, 14, 10).translate(0, 1.64, 0),
  ];
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  geometry.deleteAttribute('uv');
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  return geometry;
}
