import type { Kit } from '@nablara/lab/kit';
import { type Plants, plants } from '@nablara/scene/land';
import { scatter, solid } from '@nablara/scene/pieces';
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  RGBAFormat,
  Vector3,
} from 'three';
import { type Cars, parked } from './cars.ts';
import { Furniture } from './furniture.ts';
import { Houses, type Lamps, SLABS, stuffs } from './houses.ts';

/**
 * A town street at night, after rain. One unit is 7 m. The ambulance drives along x at z = 0. The listener stands on the side of
 * +z, up to 3 units from it, so that side has a wide pavement before its houses.
 */

/** Where the fronts of the houses are, on the far side and on the near side. */
export const [FAR, NEAR] = [-1.25, 3.5];
/** Half the road, and how high the pavement stands. */
export const [ROAD, KERB] = [0.72, 0.022];
/** One unit is so many metres. */
const UNIT = 7;
/** The street is built this far each way. Beyond it there is only the road, going into the dark. */
const LONG = 11;
/** The street lamps: nine by each kerb and nine by the near houses. */
const LAMPS = 27;

type Painted = Map<string, BufferGeometry[]>;
const put = (to: Painted, color: string, shape: BufferGeometry) => {
  const list = to.get(color);
  if (list) list.push(shape);
  else to.set(color, [shape]);
};
const block = (to: Painted, color: string, w: number, h: number, d: number, x: number, y: number, z: number) =>
  put(to, color, new BoxGeometry(w, h, d).translate(x, y, z));
const painted = (of: Painted) => [...of].map(([color, shapes]) => [new Color(color), shapes] as const);

/** What the lamps don't light: it is drawn in its own colour. */
function glowing(of: Painted): Mesh {
  const lit = solid(painted(of), null);
  const material = new MeshBasicMaterial({ vertexColors: true });
  lit.material.dispose();
  (lit as Mesh).material = material;
  return lit;
}

/** How far apart the lamps of one row stand, and how high they shine. */
const [APART, HIGH] = [2.6, 0.755];
/** The light of a row of lamps at `z`, the first one `shift` beside the middle, as it falls on the walls. */
const row =
  (z: number, shift: number): Lamps =>
  (px, py, pz) => {
    const dx = ((((px - shift) / APART + 0.5) % 1) + 1) % 1;
    return 0.12 / (0.1 + ((dx - 0.5) * APART) ** 2 + (py - HIGH) ** 2 + (pz - z) ** 2);
  };

/** One side of the street: a row of houses, and a second row behind it. It can sink out of the way. */
function side(front: number, toward: number, seed: number): Houses {
  const houses = new Houses(row(toward > 0 ? -ROAD + 0.06 : NEAR - 0.66, 0));
  const turn = toward > 0 ? 0 : Math.PI;
  let x = -LONG;
  for (let n = 0; x < LONG; n++) {
    const wide = 0.8 + 0.65 * scatter(seed + n, 10);
    houses.house(x + wide / 2, front, turn, wide, seed + n, { fine: true });
    // Most of them share a wall. Here and there an alley is left.
    x += wide + (n % 4 === 3 ? 0.16 : 0);
  }
  // The row behind is plainer: it is only seen between roofs and from above.
  x = -LONG - 0.6;
  for (let n = 0; x < LONG; n++) {
    const wide = 1.1 + 0.7 * scatter(seed + n, 21);
    houses.house(x + wide / 2, front - toward * 2.1, turn, wide, seed + n + 40, { deep: 0.8, dim: 0.75 });
    x += wide + 0.25;
  }
  // Beyond the houses that have everything, the street goes on into the haze.
  for (const end of [-1, 1])
    for (let n = 0; n < 7; n++)
      houses.house(end * (LONG + 1.1 + n * 1.3), front, turn, 1.24, seed + n + 60 + end * 7, { deep: 0.9, dim: 0.9 });
  return houses;
}

/** The rest of the town, all round and hazy, with a church and a few tall blocks, so that the street doesn't end in nothing. */
function town(): Houses {
  const houses = new Houses();
  for (let i = 0; i < 96; i++) {
    const turn = (i / 96) * 2 * Math.PI;
    const r = 11.5 + 8 * ((i * 0.618) % 1);
    const [x, z] = [1.4 * r * Math.cos(turn), r * Math.sin(turn)];
    // The street itself goes on at both ends.
    if (Math.abs(z) < 5) continue;
    const tall = i % 13 === 5;
    houses.house(x, z, Math.atan2(-x, -z) + 0.5 * (scatter(i, 61) - 0.5), tall ? 1.5 : 1.1 + scatter(i, 62), 500 + i, {
      floors: tall ? 8 : 2 + Math.floor(3.5 * scatter(i, 63)),
      deep: 1,
      dim: 0.6,
      behind: false,
    });
  }
  houses.church(5.5, -10.5, 0.35, 0.75);
  houses.church(-6, 12.5, Math.PI - 0.3, 0.75);
  return houses;
}

/** The picture of something lit in the wet road: the same shape under the ground, drawn out and dimmer. */
function mirrored(lit: Mesh): Mesh {
  const picture = new Mesh(lit.geometry, new MeshBasicMaterial({ vertexColors: true, color: '#969696' }));
  picture.scale.y = -2;
  return picture;
}

const M = 1 / UNIT;
/** What stands before the houses of one side and sinks with them: whatever is tall. All places are in metres. */
function kerbside(toward: number): Furniture {
  const all = new Furniture();
  if (toward < 0) {
    // The far side has a pavement as narrow as in most streets.
    for (const [i, x] of [-63, -45.5, -27.3, -9.1, 9.1, 27.3, 45.5, 63].entries())
      all.tree([x, -6.5], 5.2 + 1.3 * scatter(i, 91));
    all.shelter([-17.5, -6.75]);
    all.shelter([36.5, -6.75]);
    for (const [i, x] of [1.6, 2.6, 3.6].entries()) all.bicycle([x, -7.1, Math.PI / 2 + 0.06 * i], BIKES[i] as string);
    for (const x of [-37, 13.6, 15.9]) all.table([x, -7.85]);
    all.boxes([-5, -8.35]);
    all.bench([20.5, -8.2]);
    for (const x of [-35.4, -1, 19.3, 53]) all.bin([x, -5.9]);
    return all;
  }
  // On the near side there is a wide square before the houses.
  for (const [i, x] of [-54.6, -36.4, 36.4, 54.6].entries()) all.tree([x, 6.7], 5.4 + 1.2 * scatter(i, 92));
  for (const [i, x] of [-63, -45.5, -27.3, -9.1, 9.1, 27.3, 45.5, 63].entries())
    all.tree([x, 19.6], 6 + 1.6 * scatter(i, 93));
  all.shelter([-20, 6.7, Math.PI]);
  return all;
}

/** What is low and always stays on the square in front of the near houses. Nothing stands in the way of the listener, at x = 0. */
function square(): Furniture {
  const all = new Furniture();
  all.fountain([21, 15]);
  all.bench([16.4, 15, Math.PI / 2]);
  all.bench([25.6, 15, -Math.PI / 2]);
  all.bed([-9, 9.6], 7);
  all.bed([9.5, 9.6], 7);
  all.bed([-31, 9.6], 7);
  all.bed([42, 9.6], 7);
  for (const x of [-9, 9.5, -31]) all.bench([x, 11.6]);
  for (const [i, x] of [26.5, 27.5, 28.5].entries())
    all.bicycle([x, 7.6, Math.PI / 2 - 0.05 * i], BIKES[(i + 1) % 3] as string);
  for (const [x, z] of [
    [-17, 15.5],
    [-14.2, 17.2],
    [-11.2, 15.2],
    [-19.8, 17.6],
  ] as const)
    all.table([x, z, x]);
  for (const [x, z] of [
    [-5, 16.5],
    [6.4, 16.5],
    [-24, 15],
    [34, 15],
  ] as const)
    all.tub([x, z]);
  for (const [x, z] of [
    [-4.6, 11.6],
    [14.6, 11.4],
    [30, 11],
  ] as const)
    all.bin([x, z]);
  for (let i = 0; i < 14; i++) if (i !== 6 && i !== 7) all.bollard([(i - 6.5) * 3.2, 5.6]);
  for (const [x, z] of [
    [3.4, 13],
    [-22, 10.6],
  ] as const)
    all.cover([x, z]);
  return all;
}

/** Where houses have sunk, the square goes on, `from` the line of their fronts. All of it is low. */
function beyond(toward: number, from: number): Furniture {
  const all = new Furniture();
  const turn = toward > 0 ? Math.PI : 0;
  for (let i = -3; i <= 3; i++) {
    const x = i * 13 + 4 * toward;
    all.bed([x, toward * (from + 3.4), turn], 6);
    all.bench([x, toward * (from + 5.6), turn]);
    if (i % 2) all.tub([x + 6.5, toward * (from + 4.4)]);
    else all.bin([x + 2.2, toward * (from + 5.7)]);
  }
  return all;
}
/** A lumpy round crown for a tree that is one unit high. */
function crown(): BufferGeometry {
  const ball = new IcosahedronGeometry(0.27, 2);
  const at = ball.getAttribute('position');
  for (let k = 0; k < at.count; k++) {
    const n = Math.round(at.getX(k) * 40) + 7 * Math.round(at.getY(k) * 40) + 31 * Math.round(at.getZ(k) * 40);
    const out = 0.8 + 0.4 * scatter(n + 900, 86);
    at.setXYZ(k, at.getX(k) * out, at.getY(k) * 0.5, at.getZ(k) * out);
  }
  ball.computeVertexNormals();
  return ball;
}
const BIKES = ['#8c2f28', '#2f6272', '#b5b9be'];

/** A round spot of light that fades to its edge. */
function soft(): DataTexture {
  const n = 32;
  const data = new Uint8Array(n * n * 4).fill(255);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const r = Math.hypot((i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5) * 2;
      data[(j * n + i) * 4 + 3] = Math.round(255 * Math.max(0, 1 - r) ** 2);
    }
  const map = new DataTexture(data, n, n, RGBAFormat);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Light that lies on something: brightest where `bright` is 1, and added to what is under it. */
function light(shape: BufferGeometry, bright: (x: number, z: number) => number, opacity: number, most: number) {
  const at = shape.attributes.position;
  const paint = new Float32Array((at?.count ?? 0) * 3);
  for (let i = 0; i < (at?.count ?? 0); i++) paint.fill(bright(at?.getX(i) ?? 0, at?.getZ(i) ?? 0), i * 3, i * 3 + 3);
  shape.setAttribute('color', new Float32BufferAttribute(paint, 3));
  const mesh = new InstancedMesh(
    shape,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    most,
  );
  mesh.frustumCulled = false;
  return mesh;
}

/** A lamp or a lit window, and its picture in the wet ground. */
type Source = readonly [x: number, z: number, color: string, wide: number, long: number];

export function street(kit: Kit, cars: Cars | null, trees: Plants | null) {
  const ground: Painted = new Map();
  // The dark ground beyond the pavements. Under the road there is none, so that what the wet road mirrors can be seen.
  for (const toward of [-1, 1]) {
    block(ground, '#1b1e24', 90, 0.02, 31, 0, -0.022, toward * 29.5);
    block(ground, '#1b1e24', 25, 0.02, 28, toward * 32.5, -0.022, 0);
  }
  const look = stuffs();
  // The pavements. They go on under the houses, so that nothing is missing where a row of houses has sunk.
  for (const toward of [-1, 1]) {
    const deep = 14 - ROAD;
    const slabs = new PlaneGeometry(40, deep).rotateX(-Math.PI / 2).translate(0, KERB, toward * (ROAD + deep / 2));
    const uv = slabs.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (40 / SLABS), uv.getY(k) * (deep / SLABS));
    kit.add(new Mesh(slabs, look.paving));
  }
  for (const z of [-ROAD, ROAD]) block(ground, '#474c56', 40, KERB + 0.008, 0.05, 0, (KERB + 0.008) / 2, z);
  // Lines on the road, darker than the waves.
  for (let x = -18; x <= 18; x += 0.86) block(ground, '#6d7079', 0.42, 0.002, 0.028, x, 0.004, 0);

  // The road, wet: it mirrors the few bright things of the night, which are drawn a second time under it.
  const road = new Mesh(
    new PlaneGeometry(40, ROAD * 2).rotateX(-Math.PI / 2),
    new MeshPhongMaterial({ color: '#3c4350', specular: 0x1c2230, shininess: 60, transparent: true, opacity: 0.66 }),
  );
  road.position.y = 0.002;
  // Before everything else that lets light through, so that it never dims a wave.
  road.renderOrder = -1;
  kit.add(road);

  if (cars)
    kit.add(
      parked(
        cars,
        [
          ['saloon', '#2c4a68', -7.4, -0.55],
          ['hatch', '#a9aeb5', -3.9, -0.55],
          ['hatch', '#8c2f28', 2.05, -0.55],
          ['saloon', '#56645a', 4.3, -0.55],
          ['saloon', '#2c4a68', 7.7, 0.55, true],
        ],
        UNIT,
      ),
    );

  // Street lamps along both kerbs, in turn.
  const sources: Source[] = [];
  // By side of the street, the far one first: the lamps on the side one looks from sink with its houses, so that no post
  // stands in front of the ambulance. Their light stays.
  const glows: number[][] = [[], []];
  const shades: number[][] = [[], []];
  const lamps: Painted[] = [new Map(), new Map()];
  const bulbs: Painted[] = [new Map(), new Map()];
  const warm = new Color('#ffc978');
  for (let i = -4; i <= 4; i++)
    for (const [z, x] of [
      [-ROAD - 0.1, i * 2.6],
      [ROAD + 0.1, i * 2.6 + 1.3],
      // By the near houses, so that the wide pavement isn't left in the dark.
      [NEAR - 0.5, i * 2.6],
    ] as const) {
      const out = -Math.sign(z) * 0.16;
      const s = z < 0 ? 0 : 1;
      const [post, bulb] = [lamps[s] as Painted, bulbs[s] as Painted];
      put(post, '#4b515b', new CylinderGeometry(0.012, 0.02, 0.78, 8).translate(x, 0.39, z));
      block(post, '#4b515b', 0.016, 0.016, Math.abs(out), x, 0.78, z + out / 2);
      block(post, '#4b515b', 0.08, 0.03, 0.1, x, 0.775, z + out);
      block(bulb, '#ffe6b8', 0.06, 0.008, 0.08, x, 0.756, z + out);
      glows[s]?.push(x, 0.755, z + out);
      shades[s]?.push(warm.r, warm.g, warm.b);
      sources.push([x, z + out, '#ffb766', 0.11, 1.9]);
    }
  const map = soft();
  const air = new PointsMaterial({
    map,
    size: 0.34,
    vertexColors: true,
    transparent: true,
    opacity: 0.55,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  air.addEventListener('dispose', () => map.dispose());

  // A pool of light under every lamp.
  const spot = new CircleGeometry(0.75, 24).rotateX(-Math.PI / 2);
  const pools = light(spot, (x, z) => (Math.hypot(x, z) < 0.01 ? 1 : 0), 0.15, LAMPS);
  // And streaks in the wet, which always point at whoever looks.
  const strip = new PlaneGeometry(1, 1, 2, 12).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const streaks = light(
    strip,
    (x, z) => (Math.abs(x) < 0.1 ? Math.sin(Math.PI * Math.min(1, z ** 0.6)) * (Math.round(z * 12) % 2 ? 0.55 : 1) : 0),
    0.42,
    sources.length + 1,
  );
  const [matrix, turn, size] = [new Matrix4(), new Quaternion(), new Vector3()];
  const place = new Vector3();
  for (const [i, [, , color]] of sources.entries()) {
    streaks.setColorAt(i, new Color(color));
    if (i < LAMPS) pools.setColorAt(i, warm);
  }
  streaks.setColorAt(sources.length, new Color('#5a86ff'));
  kit.add(kit.keep(pools), kit.keep(streaks));

  const built = [side(FAR, 1, 100), side(NEAR, -1, 300)];
  const made = built.map((houses) => houses.build(look));
  const sides = made.map(({ all }) => all);
  // What the road mirrors of each side: its windows and its lamps.
  const pictures = sides.map((one, i) => {
    const halo = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(glows[i] as number[], 3))
      .setAttribute('color', new Float32BufferAttribute(shades[i] as number[], 3));
    const bulb = glowing(bulbs[i] as Painted);
    const shimmer = new Points(halo, air);
    shimmer.scale.y = -1.7;
    const picture = new Group();
    picture.add((made[i] as (typeof made)[number]).mirrored, mirrored(bulb), shimmer);
    one.add(solid(painted(lamps[i] as Painted), null), bulb, new Points(halo, air));
    kit.add(one);
    return kit.add(picture);
  });
  const hearts: InstancedMesh[] = [];
  const furnish = (all: Furniture, into: Group) => {
    into.add(all.build(UNIT, KERB));
    if (!trees) return;
    const feet = new Map(all.greens.map(([x, , foot]) => [x * M, KERB + foot * M]));
    const places = all.greens.map(([x, z, , tall]) => [x * M, z * M, tall * M] as const);
    into.add(plants(trees, places, (x) => feet.get(x) ?? KERB, 2.5 * M, 0.42));
    // Leaves stand upright, so from straight above a crown is a thin star. A round heart fills it, and is there only in that view.
    const tops = places.filter(([, , tall]) => tall > 2.5 * M);
    if (!tops.length) return;
    const heart = new InstancedMesh(crown(), new MeshLambertMaterial({ color: '#45743f' }), tops.length);
    for (const [i, [x, z, tall]] of tops.entries())
      heart.setMatrixAt(i, new Matrix4().makeScale(tall, tall, tall).setPosition(x, KERB + 0.68 * tall, z));
    heart.visible = false;
    hearts.push(heart);
    into.add(heart);
  };
  for (const [i, one] of sides.entries()) furnish(kerbside(i ? 1 : -1), one);
  furnish(square(), kit.add(new Group()));
  const more = [beyond(-1, 8.75), beyond(1, 24.5)].map((all) => {
    const group = kit.add(new Group());
    furnish(all, group);
    return group;
  });
  kit.add(town().build(look).all);
  kit.add(solid(painted(ground), null));

  const up = new Vector3(0, 1, 0);
  const smooth = (from: number, to: number, value: number) => {
    const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  return {
    /** What changes in the houses after so many seconds. */
    live(time: number) {
      for (const houses of built) houses.live(time);
    },
    /** Moves what depends on where one looks from, and on where the ambulance and its lamp are. */
    look(at: Vector3, vanX: number, blink: number) {
      const eye = kit.camera.position;
      const [dx, dy, dz] = [eye.x - at.x, eye.y - at.y, eye.z - at.z];
      const flat = Math.max(1e-6, Math.hypot(dx, dz));
      // The houses on the side one looks from sink into the ground, unless one looks from high up.
      const low = 1 - smooth(0.75, 1.1, Math.atan2(dy, flat));
      for (const heart of hearts) heart.visible = low < 0.3;
      const sunk = [0, 0];
      for (const [i, one] of sides.entries()) {
        const share = smooth(0.05, 0.4, (i ? dz : -dz) / flat) * low;
        sunk[i] = share;
        one.position.y = -share * 4;
        one.visible = share < 0.999;
        (pictures[i] as Group).visible = share < 0.5;
        (more[i] as Group).visible = share > 0.2;
      }
      const all: readonly Source[] = [...sources, [vanX, 0, '#5a86ff', 0.34, 1.8]];
      for (const [i, [x, z, , wide, long]] of all.entries()) {
        const across = Math.hypot(eye.x - x, eye.z - z);
        turn.setFromAxisAngle(up, Math.atan2(eye.x - x, eye.z - z));
        // Looked down on from above, the wet ground has no streaks.
        const stretch = low * smooth(0.1, 0.7, across / Math.hypot(across, eye.y));
        // A lamp that has sunk with its houses leaves no light behind on the square.
        const there = i === sources.length ? 1 : 1 - (sunk[z < 0 ? 0 : 1] as number);
        const gone = i === sources.length ? blink : there;
        if (i < LAMPS) {
          matrix.makeScale(there, 1, there).setPosition(x, KERB + 0.007, z);
          pools.setMatrixAt(i, matrix);
        }
        matrix.compose(place.set(x, KERB + 0.008, z), turn, size.set(wide * gone * stretch, 1, long * gone * stretch));
        streaks.setMatrixAt(i, matrix);
      }
      streaks.instanceMatrix.needsUpdate = true;
      pools.instanceMatrix.needsUpdate = true;
    },
  };
}
