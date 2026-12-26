import { Land, type LandModel } from '@nablara/scene/land';
import {
  bumps,
  clouds,
  GRASS,
  GRASS_DARK,
  GroundMesh,
  type House,
  Houses,
  scatter,
  trees,
} from '@nablara/scene/pieces';
import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from 'three';

/** A piece of land cut out like cake, in metres, with the turbine at 0, 0. The wind comes from the right. */
export const EDGE = { left: -150, right: 86, back: -150, front: 30 };
const DEEP = 34;
/** How far the hills reach above the foot of the turbine. */
const flat = (x: number, z: number) => Math.min(1, Math.hypot(x * 0.8, z) / 90);
/** The stream comes from the hills at the back and falls over the right edge. */
const COURSE = new CatmullRomCurve3(
  [
    [-78, -150],
    [-58, -118],
    [-20, -104],
    [6, -78],
    [34, -66],
    [58, -42],
    [86, -40],
    [96, -40],
  ].map(([x, z]) => new Vector3(x, 0, z)),
);
const STREAM = COURSE.getPoints(120);
const toStream = (x: number, z: number) => Math.sqrt(Math.min(...STREAM.map((p) => (p.x - x) ** 2 + (p.z - z) ** 2)));

const hills = (x: number, z: number) => {
  const back = Math.max(0, (-z - 30) / 120);
  return (
    flat(x, z) ** 1.5 * (4 + 9 * bumps(x / 46, z / 46, 7) + 30 * back ** 1.4 * (0.35 + bumps(x / 58, z / 58, 9))) - 2
  );
};
type Height = (x: number, z: number) => number;
/** The height of the grass, m, where the land from Blender is missing. */
function plain(x: number, z: number): number {
  const near = toStream(x, z);
  const bed = Math.exp(-((near / 6) ** 2));
  // The banks lie lower too, so that the water runs in a little valley.
  return Math.max(-2, hills(x, z)) * (1 - 0.55 * Math.exp(-((near / 22) ** 2))) - 3 * bed;
}

const EARTH = ['#5a7d35', '#6d5138', '#85623f', '#9c7a52', '#8f8472', '#7b7a76'].map((hex) => new Color(hex));
const SAND = new Color('#b9a77c');
const FIELDS = ['#a9b35c', '#c2b063', '#6f9f48', '#8dab50'].map((hex) => new Color(hex));
const WATER = new Color('#4f9cc4');

export const village = [
  [-96, 6, 0.1, 1.35, 2],
  [-74, 12, -0.25, 1.2, 1],
  [-118, 14, 0.3, 1.25, 2],
  [-100, -16, 0.05, 1.3, 1],
  [-76, -12, -0.5, 1.3, 2],
  [-126, -10, 0.7, 1.2, 1],
  [-56, -6, -0.15, 1.2, 2],
  [-112, -38, 0.35, 1.3, 2],
  [-86, -36, -0.1, 1.2, 1],
  [-62, -30, -0.35, 1.25, 2],
  [-136, 10, 0.1, 1.2, 1],
  [-136, -34, 0.2, 1.25, 2],
] as [x: number, z: number, turn: number, size: number, floors: 1 | 2][];

/** Everything that doesn't move. `houses` can switch lamps on. */
export function land(model: LandModel | null): { all: Group; houses: Houses; height: Height; way: CatmullRomCurve3 } {
  const top = model ? new Land(model, { unit: 1, shadows: true }) : meadow();
  const height = top instanceof Land ? top.height : plain;
  const houses = new Houses(
    village.map(([x, z, turn, size, floors]): House => ({ x, z, y: height(x, z), turn, size, floors })),
  );
  // The cut sides have their points where the top has them, so that no gap shows.
  const soil = sides(height, model?.form.along ?? ACROSS, model?.form.rows ?? ALONG);
  const way = wayOfCable(height);
  const cable = new Mesh(new TubeGeometry(way, 70, 1.15, 8), new MeshLambertMaterial({ color: 0x2b3036 }));
  const all = new Group().add(top, soil, water(model ? river(model) : stream()), houses, cable);
  return { all, houses, height, way };
}

const [ACROSS, ALONG] = [96, 74];
/** The four cut sides: grass, dark soil, and paler and stonier the deeper it goes. */
function sides(height: Height, across: number, deep: number): Mesh {
  const { left, right, back, front } = EDGE;
  const ground = new GroundMesh();
  const at = (i: number, j: number): [number, number] => [
    left + ((right - left) * i) / (across - 1),
    back + ((front - back) * j) / (deep - 1),
  ];
  const layers = [0, 0.02, 0.06, 0.16, 0.17, 0.42, 0.43, 0.72, 0.73, 1];
  const tone = [0, 0, 1, 1, 2, 2, 3, 3, 5, 5];
  const side = (count: number, where: (i: number) => [number, number]) =>
    ground.sheet(
      count,
      layers.length,
      (i, j) => {
        const [x, z] = where(i);
        const top = height(x, z);
        const wave = j && j < layers.length - 1 ? (bumps(x / 17 + j, z / 17, 12) - 0.5) * 5 * (layers[j] as number) : 0;
        return [x, top - (layers[j] as number) * (DEEP + top) + wave, z];
      },
      (i, j) => {
        const shade = 0.92 + 0.16 * scatter(i * 3 + j, 6);
        return (EARTH[tone[j] as number] as Color).clone().multiplyScalar(shade);
      },
    );
  side(across, (i) => at(i, deep - 1));
  side(across, (i) => at(across - 1 - i, 0));
  side(deep, (j) => at(across - 1, deep - 1 - j));
  side(deep, (j) => at(0, j));
  ground.box(left, back, right, front, EARTH[5] as Color, -DEEP);
  return ground.mesh();
}

/** The top without Blender: grass with a painted picture, and simple trees. */
function meadow(): Group {
  const { left, right, back, front } = EDGE;
  const at = (i: number, j: number): [number, number] => [
    left + ((right - left) * i) / (ACROSS - 1),
    back + ((front - back) * j) / (ALONG - 1),
  ];
  const wood = Array.from({ length: 150 }, (_, i) => {
    const [x, z] = [left + 6 + scatter(i, 21) * (right - left - 12), back + 5 + scatter(i, 22) * (front - back - 12)];
    return [x, z, 9 + 6 * scatter(i, 23)] as [number, number, number];
  }).filter(([x, z]) => {
    const near = toStream(x, z);
    const house = village.some(([a, b]) => Math.hypot(a - x, b - z) < 14);
    return near > 9 && !inField(x, z, 4) && !house && Math.hypot(x, z) > 26 && (z < -60 || near < 30 || x < -120);
  });
  const top = new Mesh(grass(ACROSS, ALONG, at), new MeshLambertMaterial({ map: picture() }));
  top.receiveShadow = true;
  top.material.addEventListener('dispose', () => top.material.map?.dispose());
  const forest = trees(
    wood.map(([x, z, tall]) => [x, z, tall] as const),
    0,
    plain,
  );
  for (const part of forest.children) part.castShadow = true;
  return new Group().add(top, forest);
}

/** The top of the piece: a sheet that follows the hills, with the picture laid over it. */
function grass(across: number, deep: number, at: (i: number, j: number) => [number, number]): BufferGeometry {
  const sheet = new GroundMesh();
  sheet.sheet(
    across,
    deep,
    (i, j) => {
      const [x, z] = at(i, j);
      return [x, plain(x, z), z];
    },
    () => GRASS,
  );
  const { geometry, material } = sheet.mesh();
  material.dispose();
  geometry.deleteAttribute('color');
  const uv: number[] = [];
  for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) uv.push(i / (across - 1), 1 - j / (deep - 1));
  return geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
}

/** Meadows, fields with their furrows, the banks of the stream, and a track from the village to the turbine. */
function picture(): CanvasTexture {
  const { left, right, back, front } = EDGE;
  const scale = 6;
  const canvas = Object.assign(document.createElement('canvas'), {
    width: (right - left) * scale,
    height: (front - back) * scale,
  });
  const pen = canvas.getContext('2d');
  if (pen) {
    const css = (color: Color) => `#${color.getHexString()}`;
    pen.fillStyle = css(GRASS_DARK.clone().lerp(GRASS, 0.55));
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.scale(scale, scale);
    pen.translate(-left, -back);
    // Patches of lighter and darker grass.
    for (let i = 0; i < 900; i++) {
      const [x, z] = [left + scatter(i, 1) * (right - left), back + scatter(i, 2) * (front - back)];
      pen.globalAlpha = 0.1;
      pen.fillStyle = css(scatter(i, 3) > 0.5 ? GRASS : GRASS_DARK);
      pen.beginPath();
      pen.ellipse(x, z, 4 + 9 * scatter(i, 4), 3 + 5 * scatter(i, 5), 3 * scatter(i, 6), 0, 7);
      pen.fill();
    }
    pen.globalAlpha = 1;
    const line = (points: readonly (readonly [number, number])[], wide: number, color: string) => {
      pen.beginPath();
      for (const [x, z] of points) pen.lineTo(x, z);
      pen.strokeStyle = color;
      pen.lineWidth = wide;
      pen.lineCap = pen.lineJoin = 'round';
      pen.stroke();
    };
    pen.save();
    pen.rotate(FIELD.turn);
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 7; i++) {
        const [x, z, w, d] = [FIELD.x + i * 13, FIELD.z + row * 31, 12.2, 30];
        const color = FIELDS[Math.floor(scatter(i, 5 + row) * FIELDS.length)] as Color;
        pen.fillStyle = css(color);
        pen.fillRect(x, z, w, d);
        pen.strokeStyle = css(color.clone().multiplyScalar(0.86));
        pen.lineWidth = 0.35;
        for (let n = 1; n < 9; n++) pen.strokeRect(x + (n * w) / 9, z, 0, d);
      }
    pen.restore();
    const bank = STREAM.map(({ x, z }) => [x, z] as const);
    line(bank, 15, css(GRASS_DARK.clone().multiplyScalar(0.9)));
    line(bank, 11.5, css(SAND));
    const track = [
      [-146, 0],
      [-108, 0],
      [-84, -4],
      [-60, 5],
      [-30, 11],
      [-4, 5],
    ] as const;
    line(track, 4.6, css(GRASS_DARK));
    line(track, 3.6, '#c4b894');
    pen.fillStyle = '#c4b894';
    pen.beginPath();
    pen.arc(0, 0, 8, 0, 7);
    pen.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
/** Where the fields lie, m, as seen when the land is turned by `turn`. */
const FIELD = { turn: -0.35, x: -84, z: -98 };
const inField = (x: number, z: number, more = 0) => {
  const [cos, sin] = [Math.cos(FIELD.turn), Math.sin(FIELD.turn)];
  const [u, v] = [x * cos + z * sin - FIELD.x, z * cos - x * sin - FIELD.z];
  return u > -more && u < 91 + more && v > -more && v < 61 + more;
};

/** A place in the stream: `y` is the level of the water. */
interface Place {
  at: Vector3;
  /** Half its width, m. */
  wide: number;
}
const stream = (): Place[] =>
  STREAM.filter(({ x }) => x < EDGE.right + 0.5).map(({ x, z }) => ({
    at: new Vector3(x, plain(x, z) + 1.1, z),
    wide: 4.2,
  }));

/** The stream that Blender cut into its land, from the edge at the back to the one on the right. */
function river({ notes: { river = [] } }: LandModel): Place[] {
  const places: Place[] = [];
  for (let k = 0; k < river.length; k += 4) {
    const [x = 0, y = 0, z = 0, half = 0] = river.slice(k, k + 4).map((v) => v / 10);
    // A little wider than the water is, so that its edge is always the land.
    if (z > EDGE.back && x < EDGE.right) places.push({ at: new Vector3(x, y, z), wide: half + 0.9 });
  }
  const last = places.at(-1);
  if (last) places.push({ ...last, at: last.at.clone().setX(EDGE.right + 0.3) });
  return places;
}

/** The stream, and where it falls over the edge and turns into mist. */
function water(places: readonly Place[]): Group {
  const [at, paint, faces]: [number[], number[], number[]] = [[], [], []];
  const row = (a: Vector3, b: Vector3, light: number, alpha: number) => {
    const k = at.length / 3;
    at.push(...a.toArray(), ...b.toArray());
    const { r, g, b: blue } = WATER.clone().lerp(new Color(0xffffff), light);
    paint.push(r, g, blue, alpha, r, g, blue, alpha);
    if (k) faces.push(k - 2, k, k - 1, k - 1, k, k + 1);
  };
  for (const [i, { at: p, wide }] of places.entries()) {
    const next = places[i + 1]?.at ?? p.clone().add(new Vector3(1, 0, 0));
    const way = next.clone().sub(p).setY(0).normalize();
    const out = new Vector3(-way.z, 0, way.x).multiplyScalar(wide);
    // It glitters where it runs, and lies still where it is wide.
    const light = 0.12 + (0.25 * (scatter(i, 31) - 0.5) * 4) / Math.max(4, wide - 1);
    row(p.clone().sub(out), p.clone().add(out), light, 1);
  }
  // Water that shoots over an edge falls along an arc.
  const { at: end, wide } = places.at(-1) as Place;
  for (let i = 1; i <= 14; i++) {
    const down = (i / 14) ** 1.6 * (DEEP + 26);
    const out = 1.2 + Math.sqrt(down) * 0.9;
    const spread = wide * (1 + 0.18 * (i / 14));
    const y = end.y - down;
    const light = 0.35 + 0.5 * (i / 14);
    row(
      new Vector3(end.x + out, y, end.z - spread),
      new Vector3(end.x + out, y, end.z + spread),
      light,
      1 - Math.max(0, (i - 5) / 9) ** 1.4,
    );
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(paint, 4));
  geometry.setIndex(faces);
  return new Group().add(
    new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, transparent: true, side: 2, depthWrite: false })),
  );
}

/** The way of the cable along the cut soil: out of the foot of the turbine, and up into the village. */
const wayOfCable = (height: Height): CatmullRomCurve3 =>
  new CatmullRomCurve3(
    [
      [0, height(0, EDGE.front) + 1.5],
      [0, -7],
      [-9, -11],
      [-40, -12],
      [-70, -11],
      [-82, -8],
      [-84, height(-84, EDGE.front) + 1.5],
    ].map(([x, y]) => new Vector3(x, y, EDGE.front + 0.7)),
    false,
    'catmullrom',
    0.4,
  );

/** Clouds around the piece of land, some of them lower than its edge. */
export const around = (): Mesh =>
  clouds([
    [-26, 5.5, -30, 17],
    [6, 8.5, -34, 22],
    [28, 3, -24, 15],
    [-34, -3, -20, 18],
    [16, -4.5, -32, 20],
    [38, 7, 6, 18],
    [-38, 6, 12, 18],
    [-10, -7, -36, 16],
    [30, 9, 26, 16],
    [-24, 8, 30, 18],
  ]);
