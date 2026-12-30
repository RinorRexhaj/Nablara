import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
} from 'three';
import { scatter } from '../pieces/places.ts';

/** Far galaxies, painted by assets/deep-sky/paint_sky.py. None of them is a photo. */
const SHEET = new URL('../../../../assets/deep-sky/far.webp', import.meta.url).href;
/** Galaxies in one row of the sheet. In its rows are 2 of old ones, 4 of spirals, one of thin ones and one of shapeless ones. */
const FIELDS = 8;
/** Nobody waits longer than this for the picture, ms. */
const PATIENCE = 4000;
const FAR = 60;

let sheet: HTMLImageElement | null = null;

/** Waits for a scene and for the picture of its far galaxies. If that gets lost or is late, the scene still comes. */
export async function withDeepSky<T>(scene: Promise<T>): Promise<T> {
  const image = new Image();
  image.src = SHEET;
  const fetched = image.decode().then(
    () => {
      sheet = image;
    },
    () => {}, // the scene then has a plainer sky
  );
  await Promise.race([fetched, new Promise((late) => setTimeout(late, PATIENCE))]);
  return scene;
}

/** Any direction, as likely as any other. */
function anywhere(i: number, dice: number): Vector3 {
  const up = 2 * scatter(i, dice) - 1;
  const around = 2 * Math.PI * scatter(i, dice + 1);
  const out = Math.sqrt(1 - up * up);
  return new Vector3(out * Math.cos(around), up, out * Math.sin(around));
}

/** Galaxies that are too far to have a shape: small sharp points in the colours of old, young and very far ones. */
function points(count: number): Points {
  const colors = ['#ffd9ac', '#fff1dc', '#cfdcff', '#ffb48c'].map((color) => new Color(color));
  const [at, paint]: [number[], number[]] = [[], []];
  for (let i = 0; i < count; i++) {
    at.push(...anywhere(i, 41).multiplyScalar(FAR));
    const color = colors[Math.floor(scatter(i, 43) * colors.length)] ?? new Color();
    paint.push(...color.clone().multiplyScalar(0.03 + 0.4 * scatter(i, 44) ** 6));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(paint, 3));
  const material = new PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false });
  return new Points(geometry, material);
}

/** Those with a shape. Each stands in the sky on its own, so it is sharp however fine the screen is. */
function shapes(image: HTMLImageElement, count: number): Mesh {
  const [at, on, paint, corners]: [number[], number[], number[], number[]] = [[], [], [], []];
  const [right, up] = [new Vector3(), new Vector3()];
  for (let i = 0; i < count; i++) {
    let way = anywhere(i, 51);
    // Every third one belongs to a group, as most galaxies do.
    if (i % 3 === 0)
      way = anywhere(i % 17, 53)
        .addScaledVector(way, 0.02 + 0.1 * scatter(i, 55))
        .normalize();
    // Many small ones and few large ones: twice as far away, there is room for eight times as many. In radians.
    const size = Math.min(0.019, 0.0052 / Math.sqrt(1 - scatter(i, 56)));
    const turn = 2 * Math.PI * scatter(i, 57);
    right.set(way.z, 0, -way.x).normalize();
    up.crossVectors(way, right);
    const row = [0, 1, 2, 3, 4, 5, 6, 7, 2, 4, 6][Math.floor(scatter(i, 58) * 11)] ?? 0;
    const column = Math.floor(scatter(i, 59) * FIELDS);
    const light = 0.3 + 0.45 * scatter(i, 60);
    // The farther ones are redder, because space has grown while their light was on its way.
    const far = scatter(i, 61) * Math.min(1, 0.008 / size);
    corners.push(...[0, 1, 2, 0, 2, 3].map((k) => 4 * i + k));
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const [a, b] = [(2 * x - 1) * size, (2 * y - 1) * size];
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const place = way
        .clone()
        .addScaledVector(right, a * c - b * s)
        .addScaledVector(up, a * s + b * c)
        .multiplyScalar(FAR);
      at.push(...place);
      on.push((column + x) / FIELDS, 1 - (row + 1 - y) / FIELDS);
      paint.push(light, light * (1 - 0.3 * far), light * (1 - 0.6 * far));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(on, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(paint, 3));
  geometry.setIndex(corners);
  const map = new Texture(image);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  const material = new MeshBasicMaterial({
    map,
    vertexColors: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  material.addEventListener('dispose', () => map.dispose());
  return new Mesh(geometry, material);
}

/** What one sees between two galaxies: a nearly black sky with far galaxies all around. `null` if their picture got lost. */
export function farGalaxies(): Group | null {
  if (!sheet) return null;
  const sky = new Group();
  sky.add(points(2600), shapes(sheet, 900));
  for (const part of sky.children) {
    part.frustumCulled = false;
    part.renderOrder = -2; // first of all, so that whatever is drawn later hides them
  }
  return sky;
}
