import { Land, type LandModel, loadLand, rocky } from '@nablara/scene/land';
import { Ahead, billowing, levels, scatter, sky, stars } from '@nablara/scene/pieces';
import {
  CanvasTexture,
  Color,
  DataTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type MeshLambertMaterialParameters,
  PlaneGeometry,
  RepeatWrapping,
  RGFormat,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from 'three';

/** The sky at the horizon and straight up. */
export const [LOW, HIGH] = [new Color('#16323f'), new Color('#050a18')];
/** How much daylight is left for the land. */
const DAY = 0.07;
/** Metres. The viewer stands on the ice. */
export const EYE = new Vector3(13.2, 1.6, 5);
/** Nobody sees the land from anywhere else. */
const HERE = { unit: 1, eyes: [EYE.toArray()] };
/** The ice reaches this far, m, and one picture of its cracks shows this much. */
const [WIDE, CRACKED] = [48, 32];
/** How much of the ice the wind has swept bare. */
const BARE = 0.5;

/** Fetches the hills and trees, or gives those that are here already. Called early, they are there when someone comes down. */
export const fetchLand = (): Promise<LandModel | null> => loadLand('alps');

/**
 * The same hills, once their rock and snow are worked out. That takes long, so it is done in small pieces, and begins while the learner is
 * still in space. Who comes down sooner sees the hills a moment later.
 */
export async function prepareLand(): Promise<LandModel | null> {
  const land = await fetchLand();
  if (land) await rocky(land, HERE).begin();
  return land;
}

/** A frozen lake between snowy mountains at night, lit by the Moon behind the viewer and by the lights over the horizon. */
export class NightLake extends Group {
  /** The light of the sky on the snow. */
  private readonly glow = new DirectionalLight();

  /** `heading` is where the lights are, in degrees from +x toward +z. */
  constructor(heading: number) {
    super();
    const night = stars(2600, 80, new Color(0xffffff));
    (night.material as MeshBasicMaterial).depthWrite = false;
    night.renderOrder = -5;
    const turn = (heading * Math.PI) / 180;
    const [x, z] = [Math.cos(turn), Math.sin(turn)];
    const moon = new DirectionalLight('#a6c2dc', 0.42);
    moon.position.set(-6 * x + 7 * z, 5, -6 * z - 7 * x);
    this.glow.position.set(10 * x + 3 * z, 6, 10 * z - 3 * x);
    const ice = new Mesh(
      new PlaneGeometry(WIDE, WIDE).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ color: new Color('#22384a') }),
    );
    this.add(sky(LOW, HIGH, 82), night, new HemisphereLight('#5f86b8', '#203040', 0.3), moon, this.glow);
    this.add(ice, cracks(), snow());
  }

  /** The hills and trees come later: they are loaded while the lab already runs. */
  settle(model: LandModel): void {
    const land = new Land(model, { ...HERE, day: DAY, shaded: false });
    // Trees far away are pictures, which no light reaches.
    land.traverse((object) => {
      if (object instanceof Mesh && object.material instanceof MeshBasicMaterial)
        object.material.color.setRGB(0.05, 0.075, 0.1);
    });
    this.add(land);
  }

  set light(color: Color) {
    this.glow.color.copy(color);
  }
}

function level(
  wide: number,
  y: number,
  order: number,
  picture: Texture,
  look: MeshLambertMaterialParameters,
): Mesh<PlaneGeometry, MeshLambertMaterial> {
  picture.anisotropy = 8;
  const material = new MeshLambertMaterial({ ...look, transparent: true, depthWrite: false });
  material.addEventListener('dispose', () => picture.dispose());
  const mesh = new Mesh(new PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), material);
  mesh.position.y = y;
  mesh.renderOrder = order;
  return mesh;
}

/** Painted while the learner is still in space, because it takes long. */
export const snowPicture = new Ahead(paintSnow);

function* paintSnow(): Generator<void, HTMLCanvasElement> {
  const size = 512;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  const deep = yield* billowing(size, [
    [3, 1],
    [7, 0.8],
    [17, 0.5],
    [41, 0.35],
    [97, 0.22],
    [211, 0.12],
  ]);
  type Four = [number, number, number, number];
  const [from, to, least, most] = (yield* levels(deep, [BARE, BARE + 0.22, 0, 1])) as Four;
  const picture = pen?.createImageData(size, size);
  if (!pen || !picture) return canvas;
  const { data } = picture;
  for (let k = 0; k < deep.length; k++) {
    if (k % (32 * size) === 0) yield;
    const cover = Math.min(1, Math.max(0, ((deep[k] as number) - from) / (to - from)));
    const other = ((deep[(k * 7 + 311) % deep.length] as number) - least) / (most - least);
    const white = 0.8 + 0.2 * other + 0.1 * cover;
    const solid = 0.05 + 0.95 * cover * cover * (3 - 2 * cover);
    data[4 * k] = 232 * white;
    data[4 * k + 1] = 240 * white;
    data[4 * k + 2] = 248 * white;
    data[4 * k + 3] = 255 * solid;
  }
  pen.putImageData(picture, 0, 0);
  return canvas;
}

/** Snow that the wind has blown over the ice. It lies on top of the light, so only bare ice throws that back. */
function snow(): Mesh {
  const map = new CanvasTexture(snowPicture.now());
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(1.5, 3.6);
  map.rotation = 0.9;
  map.offset.set(0, 0.3);
  return level(WIDE, 0.004, 8, map, { map, color: new Color().setScalar(0.85) });
}

/** Thin lines that turn a little at every step. All have one colour, so their picture only says how solid they are, in half the memory. */
function cracks(): Mesh {
  const size = 1024;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.scale(size / CRACKED, size / CRACKED);
    pen.translate(CRACKED / 2, CRACKED / 2);
    pen.lineCap = pen.lineJoin = 'round';
    pen.strokeStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 26; i++)
      crack(pen, i, 28 * (scatter(i, 5) - 0.5), 28 * (scatter(i, 6) - 0.5), 6.3 * scatter(i, 7), 18, 0.7, 0.035);
  }
  const dots = pen?.getImageData(0, 0, size, size).data;
  // The chip reads how solid a dot is from the second of its two numbers.
  const solid = new Uint8Array(size * size * 2);
  for (let k = 0; dots && k < size * size; k++) solid[2 * k + 1] = dots[4 * k + 3] as number;
  const alphaMap = new DataTexture(solid, size, size, RGFormat);
  alphaMap.flipY = true;
  alphaMap.minFilter = LinearMipmapLinearFilter;
  alphaMap.magFilter = LinearFilter;
  alphaMap.generateMipmaps = true;
  alphaMap.needsUpdate = true;
  return level(CRACKED, 0.002, 7, alphaMap, { alphaMap, color: new Color('rgb(200,226,240)') });
}

function crack(
  pen: CanvasRenderingContext2D,
  n: number,
  x: number,
  z: number,
  turn: number,
  steps: number,
  step: number,
  wide: number,
): void {
  let [px, pz, to] = [x, z, turn];
  for (let k = 0; k < steps; k++) {
    to += 0.8 * (scatter(n * 40 + k, 61) - 0.5);
    const [qx, qz] = [px + step * Math.cos(to), pz + step * Math.sin(to)];
    pen.lineWidth = wide * (1 - (0.8 * k) / steps);
    pen.beginPath();
    pen.moveTo(px, pz);
    pen.lineTo(qx, qz);
    pen.stroke();
    if (wide > 0.012 && scatter(n * 40 + k, 62) > 0.7)
      crack(pen, n * 7 + k, qx, qz, to + (scatter(k, 63) > 0.5 ? 1.1 : -1.1), steps >> 1, step * 0.6, wide * 0.5);
    [px, pz] = [qx, qz];
  }
}
