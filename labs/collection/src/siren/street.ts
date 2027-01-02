import type { Kit } from '@nablara/lab/kit';
import { scatter, solid } from '@nablara/scene/pieces';
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  RGBAFormat,
  Shape,
  Vector3,
} from 'three';

/**
 * A town street at night, after rain. One unit is 7 m. The ambulance drives along x at z = 0. The listener stands on the side of
 * +z, up to 3 units from it, so that side has a wide pavement before its houses.
 */

/** Where the fronts of the houses are, on the far side and on the near side. */
export const [FAR, NEAR] = [-1.25, 3.5];
/** Half the road, and how high the pavement stands. */
export const [ROAD, KERB] = [0.72, 0.022];
/** The street is built this far each way. Beyond it there is only the road, going into the dark. */
const LONG = 11;
/** The street lamps: nine by each kerb and nine by the near houses. */
const LAMPS = 27;
/** One floor of a house. */
const FLOOR = 0.42;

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

const WALLS = ['#7a4a3c', '#8a5a44', '#a99a86', '#8f8578', '#6d463d', '#9a8f7c', '#77808a'];
const BRICKS = new Set(['#7a4a3c', '#8a5a44', '#6d463d']);
const LIGHTS = ['#f2c879', '#ffd99a', '#e9b866', '#cfe0ff'];

/** A house with four finished sides. `front` is where its front wall is, and `toward` which way it looks: 1 is toward +z. */
function house(walls: Painted, lights: Painted, x: number, wide: number, front: number, toward: number, seed: number) {
  const deep = 0.75 + 0.35 * scatter(seed, 11);
  const floors = 2 + Math.floor(scatter(seed, 12) * 3);
  const high = floors * FLOOR + 0.08;
  const wall = WALLS[Math.floor(scatter(seed, 13) * WALLS.length)] as string;
  const middle = front - (toward * deep) / 2;
  block(walls, wall, wide, high, deep, x, high / 2, middle);
  // Courses of brick, all the way round.
  if (BRICKS.has(wall))
    for (let y = 0.1; y < high - 0.03; y += 0.095)
      block(walls, '#5a3a31', wide + 0.004, 0.006, deep + 0.004, x, y, middle);
  if (scatter(seed, 14) > 0.5) {
    // A roof with two slopes, and a chimney.
    const rise = 0.22 + 0.12 * scatter(seed, 15);
    const gable = new Shape()
      .moveTo(-deep / 2 - 0.05, 0)
      .lineTo(deep / 2 + 0.05, 0)
      .lineTo(0, rise)
      .closePath();
    put(
      walls,
      scatter(seed, 16) > 0.5 ? '#3d3f47' : '#5b3930',
      new ExtrudeGeometry(gable, { depth: wide + 0.04, bevelEnabled: false })
        .rotateY(Math.PI / 2)
        .translate(x - wide / 2 - 0.02, high, middle),
    );
    block(walls, '#5a3a31', 0.1, 0.24, 0.1, x + wide * 0.28, high + rise * 0.8, middle);
  } else {
    block(walls, '#4a4a50', wide + 0.05, 0.045, deep + 0.05, x, high + 0.022, middle);
    block(walls, '#3b3b42', wide * 0.3, 0.12, deep * 0.3, x - wide * 0.15, high + 0.1, middle);
  }

  const shop = scatter(seed, 17) > 0.55;
  /** A window in a wall: its middle, and whether that wall runs along x. */
  const window = (wx: number, y: number, z: number, along: boolean, lit: number, fine = false) => {
    const [w, d] = along ? [0.14, 0.014] : [0.014, 0.14];
    block(walls, '#c9c3b5', w + (along ? 0.028 : 0), 0.224, d + (along ? 0 : 0.028), wx, y, z);
    const [pw, pd] = along ? [w, d + 0.006] : [w + 0.006, d];
    if (lit > 0.66) block(lights, LIGHTS[Math.floor(lit * 37) % LIGHTS.length] as string, pw, 0.2, pd, wx, y, z);
    else block(walls, '#232c3c', pw, 0.2, pd, wx, y, z);
    // Toward the street a window also has a sill and the cross of its frame.
    if (!fine) return;
    block(walls, '#c9c3b5', w + 0.05, 0.022, 0.036, wx, y - 0.118, z);
    block(walls, '#8f8a80', 0.01, 0.2, pd + 0.004, wx, y, z);
  };
  const across = Math.max(2, Math.floor(wide / 0.27));
  const along = Math.max(2, Math.floor(deep / 0.34));
  for (let f = 0; f < floors; f++) {
    const y = 0.25 + f * FLOOR;
    for (let i = 0; i < across; i++) {
      const wx = x - wide / 2 + ((i + 0.5) * wide) / across;
      // The ground floor of a shop and the place of the door have no windows.
      if (!(f === 0 && (shop || i === 0))) window(wx, y, front, true, scatter(seed * 31 + f * 7 + i, 1), true);
      window(wx, y, front - toward * deep, true, scatter(seed * 37 + f * 7 + i, 2));
    }
    for (let i = 0; i < along; i++) {
      const wz = front - (toward * ((i + 0.5) * deep)) / along;
      window(x - wide / 2, y, wz, false, scatter(seed * 41 + f * 7 + i, 3));
      window(x + wide / 2, y, wz, false, scatter(seed * 43 + f * 7 + i, 4));
    }
  }
  const step = front + toward * 0.008;
  const door = x - wide / 2 + (0.5 * wide) / across;
  block(walls, '#33241e', 0.14, 0.28, 0.016, door, 0.14, step);
  if (shop) {
    const [from, to] = [door + 0.12, x + wide / 2 - 0.05];
    const long = to - from;
    block(walls, '#22252c', long + 0.04, 0.3, 0.014, from + long / 2, 0.19, step);
    block(lights, scatter(seed, 18) > 0.5 ? '#ffe2ae' : '#d6e6f2', long, 0.23, 0.018, from + long / 2, 0.19, step);
    for (let i = 1; i < 4; i++)
      block(walls, '#22252c', 0.012, 0.23, 0.022, from + (i * long) / 4, 0.19, step + toward * 0.002);
    // Goods in the window, and an awning over it.
    for (let i = 0; i < 5; i++)
      block(
        walls,
        '#6a5137',
        long * 0.11,
        0.04 + 0.05 * scatter(seed + i, 19),
        0.02,
        from + ((i + 0.5) * long) / 5,
        0.1,
        step,
      );
    const awning = new BoxGeometry(long + 0.08, 0.012, 0.2)
      .rotateX(toward * 0.42)
      .translate(from + long / 2, 0.365, front + toward * 0.09);
    put(walls, ['#7c3b32', '#2f5548', '#35466b'][Math.floor(scatter(seed, 20) * 3)] as string, awning);
  }
}

/** One side of the street: a row of houses, and a second row behind it. It can sink out of the way. */
function side(front: number, toward: number, seed: number): Group {
  const [walls, lights]: Painted[] = [new Map(), new Map()];
  let x = -LONG;
  for (let n = 0; x < LONG; n++) {
    const wide = 0.75 + 0.6 * scatter(seed + n, 10);
    house(
      walls as Painted,
      lights as Painted,
      x + wide / 2,
      wide,
      front - toward * 0.08 * scatter(seed + n, 9),
      toward,
      seed + n,
    );
    x += wide + 0.09;
  }
  // The row behind is plainer: it is only seen between roofs and from above.
  const back = front - toward * 2.3;
  x = -LONG - 0.6;
  for (let n = 0; x < LONG; n++) {
    const wide = 1.1 + 0.9 * scatter(seed + n, 21);
    const high = 0.7 + 0.9 * scatter(seed + n, 22);
    block(walls as Painted, '#3a3d47', wide, high, 0.8, x + wide / 2, high / 2, back);
    block(walls as Painted, '#2a2d35', wide + 0.04, 0.05, 0.84, x + wide / 2, high + 0.025, back);
    for (let i = 0; i < 8; i++)
      if (scatter(seed * 5 + n * 9 + i, 23) > 0.6)
        for (const face of [-0.405, 0.405])
          block(
            lights as Painted,
            '#c9a262',
            0.1,
            0.13,
            0.006,
            x + wide * (0.14 + 0.24 * (i % 4)),
            high - 0.2 - 0.3 * Math.floor(i / 4),
            back + face,
          );
    x += wide + 0.2;
  }
  // Beyond the houses that have everything, the street goes on as plain blocks into the haze.
  for (const end of [-1, 1])
    for (let n = 0; n < 6; n++) {
      const wide = 1 + 0.5 * scatter(seed + n, 24 + end);
      const high = 0.8 + 0.8 * scatter(seed + n, 25 + end);
      const at = end * (LONG + 0.9 + n * 1.55);
      const z = front - toward * 0.45;
      block(walls as Painted, '#3d3f4a', wide, high, 0.9, at, high / 2, z);
      for (let k = 0; k < 6; k++)
        if (scatter(seed * 3 + n * 11 + k, 26 + end) > 0.5)
          block(
            lights as Painted,
            '#d3ab68',
            0.11,
            0.15,
            0.006,
            at + ((k % 3) - 1) * wide * 0.28,
            0.25 + 0.38 * Math.floor(k / 3),
            z + toward * 0.453,
          );
    }
  const all = new Group();
  all.add(solid(painted(walls as Painted), null), glowing(lights as Painted));
  return all;
}

/** The picture of something lit in the wet road: the same shape under the ground, drawn out and dimmer. */
function mirrored(lit: Mesh): Mesh {
  const picture = new Mesh(lit.geometry, new MeshBasicMaterial({ vertexColors: true, color: '#969696' }));
  picture.scale.y = -2;
  return picture;
}

/**
 * Behind the pavement, on the side `toward`: a small square with lawns, low hedges, bushes, flower beds and benches. It is where
 * the houses stand, so it shows only when they have sunk. A path is left free where the listener stands.
 */
function squares(to: Painted, toward: number) {
  const y = KERB;
  for (let i = -7; i <= 6; i++) {
    const x = i * 1.5 + 0.75;
    const seed = i * 3 + toward * 50;
    for (const [from, deep] of [
      [1.55, 0.85],
      [2.62, 0.6],
    ] as const) {
      const z = toward * (from + deep / 2);
      block(to, '#22362c', 1.16, 0.006, deep, x, y + 0.003, z);
      for (const edge of [-1, 1]) block(to, '#2d4a38', 1.16, 0.05, 0.045, x, y + 0.025, z + (edge * deep) / 2);
      for (let k = 0; k < 2; k++) {
        const r = 0.055 + 0.05 * scatter(seed + k, 51);
        put(
          to,
          k % 2 ? '#35553f' : '#294435',
          new IcosahedronGeometry(r, 1).translate(
            x - 0.3 + 0.6 * k + 0.12 * scatter(seed + k, 52),
            y + r * 0.8,
            z + (scatter(seed + k, 53) - 0.5) * deep * 0.6,
          ),
        );
      }
      if (scatter(seed, 54 + from) > 0.45)
        for (let k = 0; k < 7; k++)
          block(to, k % 2 ? '#8a5a6a' : '#b08a52', 0.05, 0.03, 0.05, x - 0.3 + 0.1 * k, y + 0.015, z + toward * 0.12);
    }
    for (const from of [3.45, 4.55]) {
      block(to, '#1f3128', 1.16, 0.006, 0.9, x, y + 0.003, toward * (from + 0.45));
      block(to, '#2b4535', 1.16, 0.04, 0.045, x, y + 0.02, toward * from);
    }
    // A bench on the path between the beds.
    if (i % 2 === 0) {
      const z = toward * 2.5;
      block(to, '#6b4c34', 0.3, 0.012, 0.08, x, y + 0.066, z);
      block(to, '#6b4c34', 0.3, 0.06, 0.012, x, y + 0.11, z + toward * 0.04);
      for (const leg of [-0.12, 0.12]) block(to, '#3b3f47', 0.014, 0.065, 0.07, x + leg, y + 0.033, z);
    }
  }
}

/** The rest of the town, all round and hazy: dark houses with a few lit windows, so that the street doesn't end in nothing. */
function horizon(walls: Painted, lights: Painted) {
  for (let i = 0; i < 110; i++) {
    const turn = (i / 110) * 2 * Math.PI;
    const r = 15 + 5 * scatter(i, 61);
    const wide = 1 + 1.4 * scatter(i, 62);
    const high = 0.8 + 1.8 * scatter(i, 63) ** 2;
    const [x, z] = [1.25 * r * Math.cos(turn), r * Math.sin(turn)];
    const round = Math.PI / 2 - turn;
    put(
      walls,
      i % 3 ? '#232a3b' : '#2a2f40',
      new BoxGeometry(wide, high, 0.8).rotateY(round).translate(x, high / 2, z),
    );
    for (let k = 0; k < 6; k++)
      if (scatter(i * 7 + k, 64) > 0.55)
        put(
          lights,
          '#b9975f',
          new PlaneGeometry(0.11, 0.14)
            .translate(((k % 3) - 1) * wide * 0.28, 0.25 + 0.35 * Math.floor(k / 3), -0.41)
            .rotateY(round)
            .translate(x, 0, z),
        );
  }
}

/** A parked car of no make: a body and a roof drawn from the side, glass, and four wheels. */
function car(to: Painted, color: string, x: number, z: number) {
  const outline = (points: readonly (readonly [number, number])[], deep: number, bevel: number) => {
    const shape = new Shape();
    for (const [i, [px, py]] of points.entries())
      if (i) shape.lineTo(px, py);
      else shape.moveTo(px, py);
    return new ExtrudeGeometry(shape, {
      depth: deep,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    }).translate(x, 0, z - deep / 2);
  };
  put(
    to,
    color,
    outline(
      [
        [-0.29, 0.05],
        [0.29, 0.05],
        [0.3, 0.1],
        [0.16, 0.125],
        [-0.27, 0.13],
        [-0.3, 0.1],
      ],
      0.22,
      0.016,
    ),
  );
  put(
    to,
    color,
    outline(
      [
        [-0.2, 0.135],
        [0.11, 0.135],
        [0.02, 0.21],
        [-0.15, 0.212],
      ],
      0.21,
      0.008,
    ),
  );
  put(
    to,
    '#1a2230',
    outline(
      [
        [-0.182, 0.146],
        [0.083, 0.146],
        [0.016, 0.2],
        [-0.14, 0.2],
      ],
      0.232,
      0,
    ),
  );
  block(to, color, 0.018, 0.066, 0.236, x - 0.05, 0.172, z);
  for (const dx of [-0.19, 0.19])
    for (const dz of [-0.115, 0.115]) {
      put(
        to,
        '#0c0d10',
        new CylinderGeometry(0.058, 0.058, 0.04, 12).rotateX(Math.PI / 2).translate(x + dx, 0.058, z + dz),
      );
      put(
        to,
        '#8b9099',
        new CylinderGeometry(0.028, 0.028, 0.044, 10).rotateX(Math.PI / 2).translate(x + dx, 0.058, z + dz),
      );
    }
  block(to, '#7d1d18', 0.01, 0.022, 0.19, x - 0.312, 0.104, z);
  block(to, '#c8cbd0', 0.01, 0.022, 0.19, x + 0.314, 0.092, z);
}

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

export function street(kit: Kit) {
  const ground: Painted = new Map();
  // The dark ground beyond the pavements. Under the road there is none, so that what the wet road mirrors can be seen.
  for (const toward of [-1, 1]) {
    block(ground, '#1b1e24', 90, 0.02, 31, 0, -0.022, toward * 29.5);
    block(ground, '#1b1e24', 25, 0.02, 28, toward * 32.5, -0.022, 0);
  }
  // Pavements, their kerbs, and the joints between the slabs. They go on under the houses, so that nothing is missing where
  // a row of houses has sunk.
  for (const toward of [-1, 1]) {
    const [from, to] = [ROAD, 14];
    block(ground, '#3b3e46', 40, KERB, to - from, 0, KERB / 2, (toward * (from + to)) / 2);
    for (let z = from + 0.35; z < 9; z += 0.35) block(ground, '#30333a', 24, 0.001, 0.008, 0, KERB + 0.001, toward * z);
    for (let x = -12; x <= 12; x += 0.45)
      block(ground, '#30333a', 0.008, 0.001, 9 - from, x, KERB + 0.001, (toward * (from + 9)) / 2);
  }
  for (const z of [-ROAD, ROAD]) block(ground, '#474c56', 40, KERB + 0.008, 0.05, 0, (KERB + 0.008) / 2, z);
  // Lines on the road, darker than the waves.
  for (let x = -18; x <= 18; x += 0.86) block(ground, '#6d7079', 0.42, 0.002, 0.028, x, 0.004, 0);

  // The road, wet: it mirrors the few bright things of the night.
  kit.surround([0.06, 0.3, 0.02, 1.6]);
  const road = new Mesh(
    new PlaneGeometry(40, ROAD * 2).rotateX(-Math.PI / 2),
    kit.finish('metal', new Color('#343a46')),
  );
  road.position.y = 0.002;
  Object.assign(road.material, { roughness: 0.2, transparent: true, opacity: 0.78 });
  // Before everything else that lets light through, so that it never dims a wave.
  road.renderOrder = -1;
  kit.add(road);

  const cars: Painted = new Map();
  const paints = ['#2d4a66', '#73302b', '#8d9096', '#24272d', '#a7a89f', '#33503f'];
  for (const [i, x] of [-7.6, -5.9, -4.4, -2.5, -0.9, 1.4, 2.3, 4.1, 6.5, 8.2].entries())
    car(cars, paints[(i * 5) % paints.length] as string, x, -0.52);
  for (const [i, x] of [-9.8, -8.4, 6.9, 8.6].entries())
    car(cars, paints[(i * 5 + 2) % paints.length] as string, x, 0.52);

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
  kit.add(solid(painted(cars), null));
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

  const sides = [side(FAR, 1, 100), side(NEAR, -1, 300)];
  // What the road mirrors of each side: its windows and its lamps.
  const pictures = sides.map((one, i) => {
    const halo = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(glows[i] as number[], 3))
      .setAttribute('color', new Float32BufferAttribute(shades[i] as number[], 3));
    const bulb = glowing(bulbs[i] as Painted);
    const shimmer = new Points(halo, air);
    shimmer.scale.y = -1.7;
    const picture = new Group();
    picture.add(mirrored(one.children[1] as Mesh), mirrored(bulb), shimmer);
    one.add(solid(painted(lamps[i] as Painted), null), bulb, new Points(halo, air));
    kit.add(one);
    return kit.add(picture);
  });
  const green: Painted = new Map();
  for (const toward of [-1, 1]) squares(green, toward);
  const far: Painted = new Map();
  const windows: Painted = new Map();
  horizon(far, windows);
  const distant = glowing(windows);
  kit.add(solid([...painted(green), ...painted(far)], null), distant);
  kit.add(solid(painted(ground), null));

  const up = new Vector3(0, 1, 0);
  const smooth = (from: number, to: number, value: number) => {
    const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  return {
    /** Moves what depends on where one looks from, and on where the ambulance and its lamp are. */
    look(at: Vector3, vanX: number, blink: number) {
      const eye = kit.camera.position;
      const [dx, dy, dz] = [eye.x - at.x, eye.y - at.y, eye.z - at.z];
      const flat = Math.max(1e-6, Math.hypot(dx, dz));
      // The houses on the side one looks from sink into the ground, unless one looks from high up.
      const low = 1 - smooth(0.75, 1.1, Math.atan2(dy, flat));
      const sunk = [0, 0];
      for (const [i, one] of sides.entries()) {
        const share = smooth(0.05, 0.4, (i ? dz : -dz) / flat) * low;
        sunk[i] = share;
        one.position.y = -share * 4;
        one.visible = share < 0.999;
        (pictures[i] as Group).visible = share < 0.5;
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
