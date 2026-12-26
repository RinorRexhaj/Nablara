import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  type Texture,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Made in Blender: assets/sky/build_storm.py. */
const FILE = new URL('../../../../assets/sky/storm.glb', import.meta.url).href;
/** It starts again after so many metres, along the flight and across it. */
const ROUND = 7800;
/** On the veil the picture is so many times smaller, and turned round. Without it the cloud looks blurred close by. */
const FINER = 4;
/** How high the cloud is where a flat view cuts it open, in rounds. */
const HIGH = 0.5;
/** The light that comes through the cloud: in calm air, and during a stroke. */
const [CALM, FLASH] = [new Color('#a9b3bb'), new Color('#dfe5ff').multiplyScalar(3)];
/** How bright the veil is next to that, because it has no picture of its own colours. */
const VEIL = 0.17;

/** The underside of a thundercloud as it came from the file. */
export interface StormModel {
  shape: Mesh;
  picture: Texture;
}

let load: Promise<StormModel | null> | null = null;
/** Loads the cloud once. Without it a scene can still run, so a failed download is no error: then there is no model. */
export function loadStorm(): Promise<StormModel | null> {
  load ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(FILE)
    .then(({ scene }) => {
      const shape = scene.getObjectByName('storm')?.getObjectByProperty('isMesh', true) as Mesh | undefined;
      const picture = (shape?.material as MeshStandardMaterial | undefined)?.map;
      if (!shape || !picture) throw new Error('The cloud is not whole');
      shape.updateWorldMatrix(true, false);
      return { shape, picture };
    })
    .catch((error) => {
      console.warn('The storm cloud did not load, so a plain one is drawn.', error);
      load = null;
      return null;
    });
  return load;
}

/**
 * The underside of a thundercloud, three rounds of it in a row along x, with `unit` metres to one unit. It can only be seen from
 * below. All of its light is in the picture, so the lights of the scene don't matter.
 */
export class Storm extends Group {
  private readonly mist: MeshBasicMaterial;
  private readonly veil: MeshBasicMaterial;
  private readonly inside: Mesh;

  constructor({ shape, picture }: StormModel, unit: number) {
    super();
    // All places as plain numbers in the units of the scene, and where the picture lies on them.
    const at = shape.geometry.getAttribute('position');
    const places = new Float32Array(at.count * 3);
    const [broad, fine] = [new Float32Array(at.count * 2), new Float32Array(at.count * 2)];
    const point = new Vector3();
    for (let i = 0; i < at.count; i++) {
      point.fromBufferAttribute(at, i).applyMatrix4(shape.matrixWorld);
      // Compression moves points by up to a metre. The ends of a round must meet, or the sky shows between them.
      if (Math.abs(point.x) > ROUND / 2 - 5) point.x = (Math.sign(point.x) * ROUND) / 2;
      const [u, v] = [point.x / ROUND + 0.5, point.z / ROUND + 0.5];
      broad.set([u, 1 - v], i * 2);
      fine.set([-u * FINER, 1 - v * FINER], i * 2);
      point.divideScalar(unit).toArray(places, i * 3);
    }
    const geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(places, 3))
      .setAttribute('uv', new BufferAttribute(broad, 2))
      .setAttribute('uv1', new BufferAttribute(fine, 2))
      .setIndex(shape.geometry.index);
    // Both share one picture on the graphics chip. Sharper from the side than this, it takes half as long again without such a chip.
    const lay = (channel: number) => {
      const map = picture.clone();
      map.wrapS = map.wrapT = RepeatWrapping;
      map.anisotropy = 2;
      map.channel = channel;
      return map;
    };
    const [broadly, finely] = [lay(0), lay(1)];
    this.mist = new MeshBasicMaterial({ map: broadly });
    this.mist.addEventListener('dispose', () => broadly.dispose());
    // A thin veil of the same mist hangs right under it. It has the fine detail, and no fold has a sharp edge behind it.
    this.veil = new MeshBasicMaterial({ alphaMap: finely, transparent: true, depthWrite: false });
    this.veil.addEventListener('dispose', () => finely.dispose());
    this.glow(0);
    // All rounds in one go.
    for (const [n, mist] of [this.mist, this.veil].entries()) {
      const rounds = new InstancedMesh(geometry, mist, 3);
      for (const k of [0, 1, 2])
        rounds.setMatrixAt(k, new Matrix4().makeTranslation(((k - 1) * ROUND) / unit, -0.12 * n, 0));
      this.add(rounds);
    }
    // In a flat view from the side the underside is only a thin line, so the cloud is cut open there. The cut is a little nearer to the
    // viewer than the middle of the scene, so that it hides what is inside the cloud.
    const [wide, high] = [(3 * ROUND) / unit, (HIGH * ROUND) / unit];
    const cut = new PlaneGeometry(wide, high);
    const on = cut.getAttribute('uv');
    for (let i = 0; i < on.count; i++) on.setXY(i, on.getX(i) * 3, on.getY(i) * HIGH);
    cut.setAttribute('uv1', on);
    this.inside = new Mesh(cut, this.mist);
    this.inside.position.set(0, high / 2 + 60 / unit, 100 / unit);
    this.add(this.inside);
    this.look(false);
  }

  /** `flat` is for a view from the side without perspective. */
  look(flat: boolean): void {
    this.inside.visible = flat;
  }

  /** Lights it up from inside, 0 to 1. */
  glow(share: number): void {
    this.mist.color.copy(CALM).lerp(FLASH, share);
    this.veil.color.copy(this.mist.color).multiplyScalar(VEIL);
  }
}
