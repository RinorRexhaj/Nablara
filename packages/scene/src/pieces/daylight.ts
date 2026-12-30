import {
  BackSide,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type OrthographicCamera,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scatter } from './places.ts';

/** Real things in daylight keep their own colours. Green is grass and trees here, and nothing else. */
export const GRASS = new Color('#5d9440');
export const GRASS_DARK = new Color('#4d8435');
export const LEAVES = new Color('#47702f');
export const BARK = new Color('#6b5341');
export const PAINT = new Color('#f4f6f4');
export const CONCRETE = new Color('#b9bdbf');

/** The colour of the sky in a direction: how high, and how far round from the x axis toward the z axis, in radians. */
export type Heaven = (high: number, round: number) => Color;

/** The sky: `low` is its colour at the horizon, and `high` straight up, or a `Heaven` that gives the colour of every direction. */
export function sky(low: Color, high: Color | Heaven, radius = 70): Mesh {
  const painted = typeof high === 'function';
  const geometry = painted ? new SphereGeometry(radius, 48, 40) : new SphereGeometry(radius, 32, 24);
  const at = geometry.attributes.position as BufferAttribute;
  const paint = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    if (painted) {
      // The colours change fastest low over the horizon, so most of the rows are there.
      const row = 1 - 2 * (geometry.attributes.uv as BufferAttribute).getY(i);
      const rise = -Math.sign(row) * Math.abs(row) ** 1.8 * (Math.PI / 2);
      const round = Math.atan2(at.getZ(i), at.getX(i));
      const flat = radius * Math.cos(rise);
      at.setXYZ(i, flat * Math.cos(round), radius * Math.sin(rise), flat * Math.sin(round));
      (rise > 0 ? high(rise, round) : low).toArray(paint, i * 3);
      continue;
    }
    const up = Math.max(0, at.getY(i) / radius);
    low
      .clone()
      .lerp(high, Math.min(1, up * 1.7) ** 0.75)
      .toArray(paint, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(paint, 3));
  const dome = new Mesh(
    geometry,
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, depthWrite: false, fog: false, toneMapped: false }),
  );
  dome.name = 'sky';
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  // A flat view looks straight ahead everywhere, so it would see the colour of the horizon only. There the sky is pressed flat,
  // but never so far that the view sees over its top.
  dome.onBeforeRender = (_, __, camera) => {
    const { isOrthographicCamera: flat, top, zoom, position, view } = camera as OrthographicCamera;
    // A view that is shifted so that the ground lies lower looks higher than its middle and `top` say.
    const lift = flat && view?.enabled ? Math.max(0, -view.offsetY / view.fullHeight) * 2 * top : 0;
    const high = position.y + (top + lift) / Math.min(1, zoom);
    dome.matrixWorld.makeScale(1, flat ? Math.max(0.12, (1.1 * high) / radius) : 1, 1);
    // The horizon is as high as the eye.
    if (painted && !flat) dome.matrixWorld.setPosition(position);
  };
  return dome;
}

/** Gives a sky that was made with a `Heaven` other colours, down to the horizon itself. */
export function repaint(dome: Mesh, heaven: Heaven): void {
  const { position: at, color: paint } = dome.geometry.attributes as Record<'position' | 'color', BufferAttribute>;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const { r, g, b } = heaven(Math.max(0, Math.atan2(y, Math.hypot(x, z))), Math.atan2(z, x));
    paint.setXYZ(i, r, g, b);
  }
  paint.needsUpdate = true;
}

/** Trees at the given places: x, z and how tall. Two draw calls for all of them, and one more for each when they cast
 * shadows. On hills, `height` says how high the ground is. */
export function trees(
  places: readonly (readonly [x: number, z: number, tall: number])[],
  y = 0,
  height?: (x: number, z: number) => number,
  close = false,
): Group {
  // Round parts of different sizes, so that a tree looks different from every side. A tree that people see from close by has more.
  const far = [
    [0.28, -0.05, 0.71, 0.03],
    [0.25, 0.1, 0.5, 0.06],
  ];
  const near = [
    [0.21, 0.02, 0.8, 0],
    [0.2, -0.16, 0.62, 0.06],
    [0.19, 0.17, 0.64, -0.05],
    [0.18, 0.04, 0.6, 0.18],
    [0.18, -0.02, 0.58, -0.17],
    [0.17, 0.12, 0.47, 0.1],
    [0.16, -0.12, 0.46, -0.08],
  ];
  const parts = (close ? near : far).map(([radius, px, py, pz]) =>
    new IcosahedronGeometry(radius, 1).translate(px as number, py as number, pz as number),
  );
  const crown = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const stem = new CylinderGeometry(0.03, 0.05, 0.4, 6).translate(0, 0.2, 0);
  const crowns = new InstancedMesh(crown, new MeshLambertMaterial({ flatShading: true }), places.length);
  const stems = new InstancedMesh(stem, new MeshLambertMaterial({ color: BARK }), places.length);
  const place = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  for (const [i, [x, z, tall]] of places.entries()) {
    const wide = tall * (0.85 + 0.4 * scatter(i, 5));
    turn.setFromAxisAngle(up, scatter(i, 6) * 6.3);
    place.compose(new Vector3(x, height?.(x, z) ?? y, z), turn, new Vector3(wide, tall, wide));
    crowns.setMatrixAt(i, place);
    stems.setMatrixAt(i, place);
    crowns.setColorAt(i, LEAVES.clone().multiplyScalar(0.8 + 0.5 * scatter(i, 7)));
  }
  return new Group().add(crowns, stems);
}
