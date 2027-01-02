import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Ahead, type Billows, GroundMesh, relief, relieving, scatter } from '../pieces/index.ts';
import { AROUND, type Crags, crags, type Eyes, inSight, rock } from './rock.ts';
import { DAY, STORM, Water, type WaterColors } from './water.ts';

export { DAY, STORM, Water } from './water.ts';

type Light = [red: number, green: number, blue: number];
/** One set of trees: two for close by, a simpler one or a bush, and three pictures of whole trees. */
interface Trees {
  file: string;
  near: [string, string];
  middle: string;
  woods: [string, string, string];
  /** How much light the leaves throw back, near, simple and in the pictures. */
  light: [Light, Light, Light];
  /** A tree is one mesh, with its trunk, and a bush sits on the ground. Otherwise the trunk is a mesh of its own. */
  whole?: boolean;
  /** The third shape is a bush, not a simpler tree. */
  bushy?: boolean;
}
/** Made in Blender, by the scripts in assets/trees. */
const TREES = {
  broad: {
    file: new URL('../../../../assets/trees/trees.glb', import.meta.url).href,
    near: ['oak', 'ash'],
    middle: 'small',
    woods: ['wood_1', 'wood_2', 'wood_3'],
    light: [
      [1.7, 1.75, 1.25],
      [1.7, 1.75, 1.25],
      [1.55, 1.5, 0.85],
    ],
  },
  summer: {
    file: new URL('../../../../assets/trees/summer.glb', import.meta.url).href,
    near: ['wide', 'high'],
    middle: 'bush',
    woods: ['wood_1', 'wood_2', 'wood_3'],
    light: [
      [1.35, 1.42, 1.35],
      [1.2, 1.3, 1.2],
      [1.2, 1.2, 1.05],
    ],
    whole: true,
    bushy: true,
  },
  winter: {
    file: new URL('../../../../assets/trees/winter.glb', import.meta.url).href,
    near: ['tall', 'full'],
    middle: 'small',
    woods: ['wood_1', 'wood_2', 'wood_3'],
    light: [
      [1.15, 1.15, 1.15],
      [1.15, 1.15, 1.15],
      [1.1, 1.1, 1.1],
    ],
    whole: true,
  },
} satisfies Record<string, Trees>;

/** How a land looks. All lengths are in metres. */
interface Look {
  trees: Trees;
  /** The relief of clumps and stones: how wide it is before it starts again, and how strong. */
  relief: [wide: number, strong: number];
  /** How much light the ground throws back. */
  light: number;
  /** What is lower than this is a bush: its stem is in the ground. */
  bush: number;
  /** What the colours of the ground are multiplied by, if its green is too strong in the light of the lab. */
  tint?: Light;
  /** How many metres wide the picture of its waves is, and the colours of its lakes. */
  water?: [wide: number, colors: WaterColors];
  /** How strong the relief is on the drawn grass near the lab, if not as usual. */
  turf?: number;
  /** How bright all leaves are, near and in the pictures, if the sun of the lab is stronger than usual. */
  leaves?: number;
  /** Up to so far from the lab, m, pictures of trees bend in the wind, and all trees have a crown that lies flat, for a view from above. */
  fromAbove?: number;
  /** Another relief than clumps and stones: how many bumps side by side, and how high, for each size. */
  bumps?: Billows;
  /**
   * Whether bare rock comes out of the land where it is steep. It needs a land in rings, whose lab says with `eyes` where its camera
   * can be and draws its lake, because what nobody can see from there is left out.
   */
  rock?: boolean;
  /** How many of the nearest trees on the hills are simple ones with leaves. All others are pictures. */
  simple: number;
}
/** Mountains with only snow in their picture. Code draws the rock. */
const SNOWY = {
  trees: TREES.winter,
  relief: [11, 0.3],
  // Long, soft drifts, and fine grains.
  bumps: [
    [3, 1.4],
    [7, 0.6],
    [15, 0.18],
    [31, 0.3],
    [67, 0.28],
    [128, 0.2],
    [256, 0.1],
  ],
  bush: 0,
  simple: 40,
  rock: true,
} satisfies Partial<Look>;
/** Made in Blender: assets/land/build_land.py. A lab downloads only its own. */
const LANDS = {
  /** Around the roller coaster and the pitch. */
  valley: {
    land: new URL('../../../../assets/land/valley.glb', import.meta.url).href,
    notes: new URL('../../../../assets/land/valley.json', import.meta.url).href,
    look: {
      trees: TREES.summer,
      relief: [46, 0.45],
      tint: [1.04, 0.94, 0.86],
      turf: 0.16,
      light: 1.05,
      water: [42, DAY],
      leaves: 0.8,
      bush: 4.5,
      simple: 6,
    },
  },
  /** Around the frozen lake at night. */
  alps: {
    land: new URL('../../../../assets/land/alps.glb', import.meta.url).href,
    notes: new URL('../../../../assets/land/alps.json', import.meta.url).href,
    look: { ...SNOWY, light: 1.1 },
  },
  /** The same mountains in the sun of the skater. */
  winter: {
    land: new URL('../../../../assets/land/alps.glb', import.meta.url).href,
    notes: new URL('../../../../assets/land/alps.json', import.meta.url).href,
    look: { ...SNOWY, light: 1, leaves: 0.85 },
  },
  country: {
    land: new URL('../../../../assets/land/country.glb', import.meta.url).href,
    notes: new URL('../../../../assets/land/country.json', import.meta.url).href,
    look: { trees: TREES.summer, relief: [30, 1], light: 1.25, water: [70, DAY], bush: 0, simple: 0 },
  },
  highland: {
    land: new URL('../../../../assets/land/highland.glb', import.meta.url).href,
    notes: new URL('../../../../assets/land/highland.json', import.meta.url).href,
    look: { trees: TREES.broad, relief: [312, 0.8], light: 1.25, water: [900, STORM], bush: 0, simple: 0 },
  },
  farmland: {
    land: new URL('../../../../assets/land/farmland.glb', import.meta.url).href,
    notes: new URL('../../../../assets/land/farmland.json', import.meta.url).href,
    look: {
      trees: TREES.summer,
      relief: [40, 0.6],
      tint: [1.02, 0.92, 0.9],
      turf: 0.12,
      light: 1,
      leaves: 0.85,
      bush: 4.5,
      simple: 0,
      fromAbove: 240,
    },
  },
} satisfies Record<string, { land: string; notes: string; look: Look }>;

/** What build_land.py says about a land. */
interface Notes {
  /**
   * The rings of points: how many, how many points in each, how much closer they are in the middle, and the last one's radius,
   * m. With a `first`, that is the radius of the second ring, and they are close together from there.
   */
  rings?: [count: number, around: number, closer: number, radius: number, first?: number];
  /** With rings: how far the picture reaches to each side, m. */
  edge?: number;
  /**
   * Or a strip that starts again after a round: how many rows, how many points in each, how much closer the rows are in front,
   * then the round, and where the strip begins and ends, m.
   */
  strip?: [rows: number, along: number, closer: number, round: number, front: number, back: number];
  /** Or a square. In tenths of a metre: where the lines of its points are, from left to right and from back to front. */
  across?: number[];
  down?: number[];
  /** So many of those lines on each side of the middle are as close together as they get. */
  even?: number;
  /** In tenths of a metre: the middle, the level of the water, and how far it may reach. */
  lakes: [x: number, y: number, z: number, halfLong: number, halfWide: number][];
  /** In tenths of a metre: x, the level of the water, z, and half its width, one place after the other, downstream. */
  river?: number[];
  /** How many of the trees stand near the lab. */
  grove: number;
  /** In tenths of a metre: x, z and how tall, one tree after the other. */
  trees: number[];
}
type Kinds = [LandModel['trees'][number], LandModel['trees'][number], LandModel['trees'][number]];
/** x, z and how tall, in the units of the scene, and a number of its own. */
type Tree = readonly [x: number, z: number, tall: number, n: number];
type Shape = Mesh<BufferGeometry, Material & { map: Texture | null }>;
type Pictured = Mesh<BufferGeometry, Material & { map: Texture }>;

/** Where the points of a land are. Along a row they go round and round. */
interface Form {
  rows: number;
  along: number;
  /** The point at a place, m. It can be between others. */
  find(x: number, z: number): [i: number, j: number];
  /** So many rows are too narrow to tell their points apart. */
  narrow: number;
  /** How far the picture reaches along the row and across, m. */
  size: [number, number];
  /** Where it starts again, m. */
  round?: number;
  /** Whether a place is where the points and the picture are finest. Elsewhere the ground is drawn more simply. */
  fine?(x: number, z: number): boolean;
}

/** What has come and is whole. */
export interface LandModel {
  land: Pictured;
  form: Form;
  /** How high the land is at each point, m. */
  heights: Float32Array;
  /** The two trees for close by, and the simpler one. */
  trees: { leaves: Pictured; stem: Shape | null }[];
  woods: Pictured[];
  notes: Notes;
  look: Look;
}

const loads = new Map<string, Promise<LandModel | null>>();
/** Loads a land and the trees once. Without them a scene can still run, so a failed download is no error: then there is no model. */
export function loadLand(name: keyof typeof LANDS): Promise<LandModel | null> {
  const known = loads.get(name);
  if (known) return known;
  const { land, notes, look }: { land: string; notes: string; look: Look } = LANDS[name];
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const loading = Promise.all([loader.loadAsync(land), loader.loadAsync(look.trees.file), fetch(notes)])
    .then(async ([ground, wood, answer]) => {
      if (!answer.ok) throw new Error(`${answer.status} for the notes`);
      return whole(ground.scene, wood.scene, (await answer.json()) as Notes, look);
    })
    .catch((error) => {
      console.warn('The land did not load, so a simpler one is drawn.', error);
      loads.delete(name);
      return null;
    });
  loads.set(name, loading);
  return loading;
}

/** Trees and bushes alone, for a lab that has its own ground. */
export type Plants = Pick<LandModel, 'trees'> & { look: Pick<Look, 'trees' | 'leaves'> };
/** Loads one set of trees. Without them a scene can still run, so a failed download is no error. */
export const loadPlants = (name: keyof typeof TREES): Promise<Plants | null> =>
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(TREES[name].file)
    .then(({ scene }) => ({ trees: kindsOf(scene, TREES[name]), look: { trees: TREES[name] } }))
    .catch((error) => {
      console.warn('The trees did not load, so there are none.', error);
      return null;
    });

/** A part of a file. Compression puts its mesh on a child without a name. */
function shapeOf(model: Group, name: string): Shape {
  const mesh = model.getObjectByName(name)?.getObjectByProperty('isMesh', true) as Shape | undefined;
  if (!mesh) throw new Error(`${name} is missing`);
  mesh.updateWorldMatrix(true, false);
  return mesh;
}
function picturedOf(model: Group, name: string): Pictured {
  const mesh = shapeOf(model, name);
  if (!mesh.material.map) throw new Error(`${name} has lost its picture`);
  return mesh as Pictured;
}
/** The two trees for close by, and the simpler one or the bush. */
const kindsOf = (wood: Group, { near, middle, whole }: Trees): LandModel['trees'] =>
  [...near, middle].map((name) => ({
    leaves: picturedOf(wood, whole ? name : `${name}_leaves`),
    stem: whole ? null : shapeOf(wood, `${name}_stem`),
  }));

/** Finds everything in the files that a scene will need, so that a file with something missing counts as one that never came. */
function whole(land: Group, wood: Group, notes: Notes, look: Look): LandModel {
  const ground = picturedOf(land, 'land');
  const form = formOf(notes);
  return {
    land: ground,
    form,
    heights: readHeights(ground, form),
    trees: kindsOf(wood, look.trees),
    woods: look.trees.woods.map((name) => picturedOf(wood, name)),
    notes,
    look,
  };
}

function formOf({ rings, edge = 0, strip, across, down, even = 0 }: Notes): Form {
  const share = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));
  if (across && down) {
    const [columns, rows] = [across, down].map((lines) => lines.map((v) => v / 10)) as [number[], number[]];
    // The picture is as much coarser as the points are farther apart, so its size is what it would be if they were all close.
    const sizeOf = (lines: number[]) => {
      const middle = (lines.length - 1) / 2;
      return ((lines[middle + 1] as number) - (lines[middle] as number)) * (lines.length - 1);
    };
    const inside = (lines: number[], v: number) => Math.abs(lineAt(lines, v) - (lines.length - 1) / 2) <= even + 6;
    return {
      rows: rows.length,
      along: columns.length,
      find: (x, z) => [lineAt(columns, x), lineAt(rows, z)],
      narrow: 0,
      size: [sizeOf(columns), sizeOf(rows)],
      fine: (x, z) => inside(columns, x) && inside(rows, z),
    };
  }
  if (strip) {
    const [rows, along, closer, round, front, back] = strip;
    return {
      rows,
      along,
      find: (x, z) => [turns(x / round + 0.5) * along, share(z, front, back) ** (1 / closer) * (rows - 1)],
      narrow: 0,
      size: [round, front - back],
      round,
    };
  }
  if (!rings) throw new Error('The land has no form');
  const [rows, along, closer, radius, first] = rings;
  const ring = (far: number) => {
    if (first === undefined) return (far / radius) ** (1 / closer) * (rows - 1);
    return far < first ? far / first : 1 + ((far - first) / (radius - first)) ** (1 / closer) * (rows - 2);
  };
  return {
    rows,
    along,
    find: (x, z) => [turns(-Math.atan2(z, x) / (2 * Math.PI)) * along, Math.min(rows - 1, ring(Math.hypot(x, z)))],
    narrow: first === undefined ? 4 : 1,
    size: [2 * edge, 2 * edge],
  };
}

/** How far each ring of points is from the middle, m. */
const radiiOf = ([count, , closer, radius, first]: NonNullable<Notes['rings']>): number[] =>
  Array.from({ length: count }, (_, j) => {
    if (first === undefined) return radius * (j / (count - 1)) ** closer;
    return j === 0 ? 0 : first + (radius - first) * ((j - 1) / (count - 2)) ** closer;
  });

/** Between which of some lines a place is, as a number of its own: 2.5 is halfway between the third and the fourth. */
function lineAt(lines: readonly number[], v: number): number {
  let [low, high] = [0, lines.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((lines[middle] as number) <= v) low = middle;
    else high = middle;
  }
  const [a, b] = [lines[low] as number, lines[high] as number];
  return low + Math.min(1, Math.max(0, (v - a) / (b - a)));
}

/** The height of every point. Compression has mixed up their order, so each is found by its place. */
function readHeights(land: Shape, { rows, along, find, narrow }: Form): Float32Array {
  const places = land.geometry.getAttribute('position');
  const heights = new Float32Array(rows * along).fill(Number.NaN);
  const at = new Vector3();
  for (let k = 0; k < places.count; k++) {
    at.fromBufferAttribute(places, k).applyMatrix4(land.matrixWorld);
    const [i, j] = find(at.x, at.z);
    heights[Math.round(j) * along + (Math.round(i) % along)] = at.y;
  }
  // The rings in the very middle are so narrow that rounding mixes them up. The ground is level there.
  if (narrow) heights.fill(heights[narrow * along] as number, 0, narrow * along);
  if (heights.some(Number.isNaN)) throw new Error('The land has holes');
  return heights;
}

/**
 * The ground of a strip with fewer faces, for where it lies far away in the mist: only every other row from row `from` on, and only
 * every `step`th point in a row. It uses the same points, so it takes hardly any memory.
 */
export function coarse({ land, form: { rows, along, find } }: LandModel, from: number, step: number): BufferGeometry {
  const places = land.geometry.getAttribute('position');
  const points = new Uint32Array(rows * (along + 1));
  const at = new Vector3();
  for (let k = 0; k < places.count; k++) {
    at.fromBufferAttribute(places, k).applyMatrix4(land.matrixWorld);
    const [i, j] = find(at.x, at.z);
    // A row ends where it began, one round further. Both ends have a point.
    const n = Math.round(i) % along;
    points[Math.round(j) * (along + 1) + (n === 0 && at.x > 0 ? along : n)] = k;
  }
  const faces: number[] = [];
  const point = (i: number, j: number) => points[j * (along + 1) + i] as number;
  for (let j = 0, next = 0; j < rows - 1; j = next) {
    next = Math.min(rows - 1, j + (j < from ? 1 : 2));
    for (let i = 0; i < along; i += step) {
      const [a, b, c, d] = [point(i, j), point(i + step, j), point(i + step, next), point(i, next)];
      faces.push(a, b, c, a, c, d);
    }
  }
  const simpler = new BufferGeometry();
  for (const [name, values] of Object.entries(land.geometry.attributes)) simpler.setAttribute(name, values);
  simpler.setIndex(faces);
  return simpler;
}

/** The faces near the lab, and all others. Both use the same points. */
function divide({ land, form: { fine } }: LandModel): [near: BufferGeometry, far: BufferGeometry | null] {
  const { index, attributes } = land.geometry;
  if (!fine || !index) return [land.geometry, null];
  const at = new Vector3();
  const isNear = Array.from({ length: attributes.position?.count ?? 0 }, (_, k) => {
    at.fromBufferAttribute(attributes.position as BufferAttribute, k).applyMatrix4(land.matrixWorld);
    return fine(at.x, at.z);
  });
  const faces: [number[], number[]] = [[], []];
  for (let k = 0; k < index.count; k += 3) {
    const corners = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
    faces[corners.every((corner) => isNear[corner]) ? 0 : 1].push(...corners);
  }
  return faces.map((some) => {
    const part = new BufferGeometry();
    for (const [name, values] of Object.entries(attributes)) part.setAttribute(name, values);
    part.setIndex(some);
    return part;
  }) as [BufferGeometry, BufferGeometry];
}

/** A picture leaves the graphics card with the material that shows it. */
function showing<M extends Material>(material: M, picture: Texture): M {
  material.addEventListener('dispose', () => picture.dispose());
  return material;
}

/** How high a land is at a place. Both are in units of the scene, and one of them is so many metres. */
const heightOf =
  ({ form: { rows, along, find }, heights }: LandModel, unit: number) =>
  (x: number, z: number): number => {
    const [turn, row] = find(x * unit, z * unit);
    const [i, j] = [Math.floor(turn) % along, Math.min(rows - 2, Math.floor(row))];
    const [a, b] = [turn - Math.floor(turn), row - j];
    const at = (p: number, q: number) => (heights[q * along + (p % along)] as number) / unit;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };

/** What takes long to make for a land with bare rock: its crags, the ground that can be seen, and the relief of the snow. */
interface Rocky {
  crags: Crags;
  ground: BufferGeometry;
  rough: Texture;
}
const made = new WeakMap<LandModel, Ahead<Rocky>>();
/**
 * All that takes long for a land with bare rock. A lab that shows the land later can begin with it before. It is made once for a land,
 * so every lab must ask with the same wishes.
 */
export function rocky(model: LandModel, { unit, eyes = AROUND }: Pick<LandWishes, 'unit' | 'eyes'>): Ahead<Rocky> {
  const known = made.get(model);
  if (known) return known;
  const { land, form, notes, look } = model;
  if (!notes.rings) throw new Error('Only a land in rings has crags');
  const radii = radiiOf(notes.rings).map((far) => far / unit);
  const trees = Float32Array.from(notes.trees, (v) => v / 10 / unit);
  const toTree = (x: number, z: number) => {
    let near = Number.POSITIVE_INFINITY;
    for (let k = 0; k < trees.length; k += 3) {
      const [dx, dz] = [(trees[k] as number) - x, (trees[k + 1] as number) - z];
      near = Math.min(near, dx * dx + dz * dz);
    }
    return Math.sqrt(near);
  };
  const rings = { around: form.along, radii, edge: (notes.edge ?? 0) / unit };
  const all = new Ahead(function* () {
    const rock = yield* crags(heightOf(model, unit), rings, toTree, eyes);
    const ground = inSight(land.geometry, land.matrixWorld, -1, eyes);
    yield;
    return { crags: rock, ground, rough: yield* relieving(512, look.bumps) };
  });
  made.set(model, all);
  return all;
}

/** What a lab wants from a land. Lengths are in units of the scene. */
export interface LandWishes {
  /** How many metres one unit is. */
  unit: number;
  /** How far drawn grass lies on the picture, which is too coarse for close by. */
  grass?: number;
  /** More light on that grass where it is dry or worn. Its picture covers the drawn grass once. */
  worn?: Texture;
  /** Whether the trees near the lab throw shadows in its sun. */
  shadows?: boolean;
  /** Whether shadows can fall on the ground. A lab whose shadows never reach the land says no, which saves looking for them. */
  shaded?: boolean;
  /** How bright the day is: 1 in the sun, and less under clouds. Trees far away are pictures, which no light reaches. */
  day?: number;
  /** How many trees on the hills have leaves, if the lab can't draw as many as usual. */
  simple?: number;
  /** Where a tree may stand. A lab says no where it puts something else. */
  free?: (x: number, z: number) => boolean;
  /**
   * Trees with leaves are drawn in groups, each in another direction from this place, so that those out of sight cost nothing.
   * It is for a lab whose camera stands among the trees, and it takes more draw calls.
   */
  apart?: Spot;
  /**
   * The corners of a box around everywhere that people can look from, for a land with bare rock. Without them it is a wide one around
   * the middle.
   */
  eyes?: Eyes;
  /** Light that lies on the ground and can move, such as what gusts do to grass. Its picture is so many metres wide and deep. */
  light?: { picture: Texture; size: [number, number] };
}

/** Land from Blender with its lakes and trees. Its colours and the shade of its trees are one picture. */
export class Land extends Group {
  private readonly unit: number;
  /** One for each round of a strip. */
  private readonly grounds: Object3D[];
  private onHills: Object3D[] = [];
  /** Trees with leaves, which bend in the wind, and how they stand without it. */
  private readonly leafy: { trees: InstancedMesh; still: Float32Array; feet: Float32Array }[] = [];
  private readonly water: Water | null = null;
  private flat = false;
  private readonly form: Form;

  constructor(
    model: LandModel,
    {
      unit,
      grass = 0,
      worn,
      shadows = false,
      shaded = true,
      day = 1,
      simple = model.look.simple,
      free = () => true,
      apart,
      eyes = AROUND,
      light,
    }: LandWishes,
  ) {
    super();
    const { land, form, notes, look } = model;
    this.unit = unit;
    this.form = form;
    this.height = heightOf(model, unit);
    const { map } = land.material;
    map.anisotropy = 2;
    // One dot of the picture is about a metre wide, which is many dots of the screen. Clumps and stones too small for it are a
    // relief that lies on the land again and again, and that the sun shines on.
    const bare = look.rock ? rocky(model, { unit, eyes }).now() : null;
    const rough = bare?.rough ?? relief(512, look.bumps);
    // Its bumps stand in rows, which show on smooth snow. Turned, they look like what the wind does.
    if (look.bumps) rough.rotation = 0.6;
    const [wide, strong] = look.relief;
    const [along, across] = form.size;
    rough.repeat.set(along / wide, across / wide);
    if (form.round) map.wrapS = RepeatWrapping;
    const [near, far] = divide(model);
    // Where the picture is stretched toward the horizon, the relief and the light are laid out in metres.
    if (far) {
      const at = land.geometry.getAttribute('position');
      const uv = new Float32Array(at.count * 2);
      const place = new Vector3();
      for (let k = 0; k < at.count; k++) {
        place.fromBufferAttribute(at, k).applyMatrix4(land.matrixWorld);
        uv.set([place.x, place.z], k * 2);
      }
      for (const part of [near, far]) part?.setAttribute('uv1', new BufferAttribute(uv, 2));
      rough.channel = 1;
      rough.repeat.set(1 / wide, 1 / wide);
      if (light) {
        light.picture.channel = 1;
        light.picture.repeat.set(1 / light.size[0], 1 / light.size[1]);
      }
    }
    const paint = new MeshLambertMaterial({
      map,
      lightMap: light?.picture ?? null,
      color: new Color(...(look.tint ?? [1, 1, 1])).multiplyScalar(look.light * (0.5 + day / 2)),
      normalMap: rough,
      normalScale: new Vector2(strong, strong),
    });
    const ground = new Mesh(bare ? bare.ground : near, showing(showing(paint, map), rough));
    ground.receiveShadow = shaded;
    this.grounds = [ground];
    if (light) showing(paint, light.picture);
    if (far) {
      // No shadows out there. They would cost a lot, and hardly show.
      const plain = paint.clone();
      // From far away the relief looks flatter, so it is stronger there.
      plain.normalScale.multiplyScalar(1.5);
      this.grounds.push(new Mesh(far, plain));
    }
    for (const part of this.grounds) {
      part.applyMatrix4(land.matrixWorld.clone().premultiply(new Matrix4().makeScale(1 / unit, 1 / unit, 1 / unit)));
      part.renderOrder = GROUND;
      this.add(part);
    }
    if (bare) {
      const parts = rock(bare.crags, paint);
      for (const [k, part] of parts.entries()) part.renderOrder = GROUND - 0.2 + 0.1 * k;
      this.grounds.push(...parts);
      this.add(...parts);
    }
    if (grass) this.add(...this.meadow(map, rough, unit / wide, along / 2 / unit, grass, look, worn));
    const [wave, colors] = look.water ?? [60, DAY];
    if (notes.lakes.length) this.water = new Water(colors);
    if (this.water) {
      const shapes = notes.lakes.map((lake) => {
        const [x, y, z, halfLong, halfWide] = lake.map((v) => v / 10 / unit) as Notes['lakes'][number];
        const shape = new PlaneGeometry(2 * halfLong, 2 * halfWide).rotateX(-Math.PI / 2).translate(x, y, z);
        // It is laid out in metres. So the waves are as large on every lake, and pass with the land.
        const uv = shape.getAttribute('uv') as BufferAttribute;
        const [long, deep] = [2 * halfLong, 2 * halfWide].map((v) => (v * unit) / wave) as [number, number];
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * long, uv.getY(k) * deep);
        return shape;
      });
      const lakes = new Mesh(mergeGeometries(shapes), this.water);
      // After the ground, which hides most of it. So nothing is worked out for what nobody sees.
      lakes.renderOrder = GROUND + 1;
      this.add(lakes);
    }
    this.plant(model, shadows, day, simple, free, apart);
    if (!form.round) return;
    // Two more rounds, before and after.
    const parts = [...this.children];
    const one = new Group().add(...parts);
    const more = [-1, 1].map((k) => {
      const copy = one.clone();
      copy.position.x = (k * along) / unit;
      return copy;
    });
    this.add(one, ...more);
    const everywhere = (some: Object3D[]) =>
      [one, ...more].flatMap(({ children }) => some.map((part) => children[parts.indexOf(part)] as Object3D));
    this.grounds = everywhere(this.grounds);
    this.onHills = everywhere(this.onHills);
  }

  /** Moves a strip back by so many units, for a lab that drives or flies past it. */
  pass(units: number): void {
    const round = this.form.size[0] / this.unit;
    this.position.x = -(turns(units / round + 0.5) - 0.5) * round;
  }

  /**
   * A flat view has no perspective, so hills far away would tower over the scene. There they are as low as they look from
   * afar, without their trees.
   */
  lie(flat: boolean): void {
    if (flat === this.flat) return;
    this.flat = flat;
    const floor = this.height(0, 0);
    const low = flat ? LOW : 1 / LOW;
    for (const { position, scale } of this.grounds) {
      scale.y *= low;
      position.y = floor + (position.y - floor) * low;
    }
    for (const trees of this.onHills) trees.visible = !flat;
  }

  /** How strong the light on the ground is, and by which share of its picture it has moved to the left. */
  shine(strength: number, moved: number): void {
    for (const { material } of this.grounds as Mesh<BufferGeometry, MeshLambertMaterial>[]) {
      material.lightMapIntensity = strength;
      if (material.lightMap) material.lightMap.offset.x = moved % 1;
    }
  }

  /** Where the waves on the lakes are after so many seconds. They are drawn, not computed. */
  flow(time: number): void {
    this.water?.flow(time);
  }

  /** Bends the trees that have leaves. `how` says for a place how far a tree leans to the right for each metre of its height. */
  bend(how: (x: number, z: number) => number): void {
    for (const { trees, still, feet } of this.leafy) {
      const now = trees.instanceMatrix.array;
      for (let k = 0; k < trees.count; k++) {
        const at = k * 16;
        const lean = how(still[at + 12] as number, still[at + 14] as number);
        for (const c of [0, 4, 8]) now[at + c] = (still[at + c] as number) + lean * (still[at + c + 1] as number);
        now[at + 12] = (still[at + 12] as number) + lean * ((still[at + 13] as number) - (feet[k] as number));
      }
      trees.instanceMatrix.needsUpdate = true;
    }
  }

  /** How high the land is at a place, in scene units. */
  readonly height: (x: number, z: number) => number;

  /**
   * Grass on top of the picture, in the picture's own colours. It fades out where the picture is sharp enough. Its inner part
   * is solid, so nothing is worked out for the land underneath.
   */
  private meadow(
    map: Texture,
    rough: Texture,
    often: number,
    reach: number,
    far: number,
    { turf = 0.28, tint = [1, 1, 1] }: Look,
    worn?: Texture,
  ): [Mesh, Mesh] {
    const size = 256;
    const pen = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d');
    pen?.drawImage(map.image as ImageBitmap, 0, 0, size, size);
    const pixels = pen?.getImageData(0, 0, size, size).data;
    const pixel = (v: number) => Math.floor(((v + reach) / (2 * reach)) * (size - 1));
    const [around, rings] = [64, 20];
    const [closer, solid] = [1.3, 0.55];
    const place = (i: number, j: number): [number, number] => {
      const out = far * (j / (rings - 1)) ** closer;
      const turn = (-2 * Math.PI * (i % around)) / around;
      return [out * Math.cos(turn), out * Math.sin(turn)];
    };
    const sheet = new GroundMesh();
    sheet.sheet(
      around + 1,
      rings,
      (i, j) => {
        const [x, z] = place(i, j);
        return [x, this.height(x, z) + 0.004, z];
      },
      (i, j) => {
        const [x, z] = place(i, j);
        const k = (pixel(z) * size + pixel(x)) * 4;
        const [r = 0, g = 0, b = 0] = pixels?.subarray(k, k + 3) ?? [];
        return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
      },
    );
    const mesh = sheet.mesh();
    const [at, paint] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('color')];
    const [uv, colors] = [new Float32Array(at.count * 2), new Float32Array(at.count * 4)];
    for (let k = 0; k < at.count; k++) {
      const [x, z] = [at.getX(k), at.getZ(k)];
      uv.set([x * BLADES, z * BLADES], k * 2);
      const alpha = Math.min(1, Math.max(0, (1 - Math.hypot(x, z) / far) / (1 - solid) + 1e-6));
      colors.set([paint.getX(k), paint.getY(k), paint.getZ(k), alpha], k * 4);
    }
    mesh.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    if (worn) {
      const once = new Float32Array(at.count * 2);
      for (let k = 0; k < at.count; k++) once.set([(at.getX(k) / far + 1) / 2, (1 - at.getZ(k) / far) / 2], k * 2);
      mesh.geometry.setAttribute('uv1', new BufferAttribute(once, 2));
      worn.channel = 1;
    }
    mesh.geometry.setAttribute('color', new BufferAttribute(colors, 4));
    mesh.material.dispose();
    const blades = grass();
    const gentle = rough.clone();
    gentle.repeat.setScalar(often / BLADES);
    const whole = new MeshLambertMaterial({
      map: blades,
      color: new Color(...tint).multiplyScalar(worn ? 1.55 : 1.75),
      lightMap: worn ?? null,
      lightMapIntensity: 4,
      vertexColors: true,
      normalMap: gentle,
      normalScale: new Vector2(turf, turf),
    });
    if (worn) showing(whole, worn);
    const fading = whole.clone();
    Object.assign(fading, { transparent: true, depthWrite: false });
    const row = around * 6;
    const inner = row * Math.floor((rings - 1) * solid ** (1 / closer));
    const outer = mesh.geometry.clone();
    outer.setDrawRange(inner, row * (rings - 1) - inner);
    mesh.geometry.setDrawRange(0, inner);
    const parts: [Mesh, Mesh] = [
      new Mesh(mesh.geometry, showing(showing(whole, blades), gentle)),
      new Mesh(outer, fading),
    ];
    for (const part of parts) part.receiveShadow = true;
    parts[0].renderOrder = GROUND - 0.1;
    parts[1].renderOrder = -1;
    return parts;
  }

  /** From now on `bend` moves these trees. */
  private sway(trees: InstancedMesh, list: readonly Tree[]): void {
    const feet = Float32Array.from(list, ([x, z]) => this.height(x, z));
    this.leafy.push({ trees, still: Float32Array.from(trees.instanceMatrix.array), feet });
  }

  /**
   * Trees near the lab have leaves on cards, the first ones on the hills are simpler, and the rest are crossed pictures. The
   * shade of all of them is in the picture of the land. Only the near ones throw a shadow in the sun of the lab.
   */
  private plant(
    { trees: kinds, woods, look, notes: { trees, grove } }: LandModel,
    shadows: boolean,
    day: number,
    simple: number,
    free: (x: number, z: number) => boolean,
    apart?: Spot,
  ): void {
    const isTree = ([, , tall]: Tree) => tall * this.unit > look.bush;
    const [close, middling, pictures] = look.trees.light.map((light) => dim(light, look.leaves ?? 1)) as Trees['light'];
    const all: Tree[] = [];
    for (let k = 0; k < trees.length; k += 3) {
      const [x = 0, z = 0, tall = 0] = trees.slice(k, k + 3).map((v) => v / 10 / this.unit);
      all.push([x, z, tall, k / 3]);
    }
    const may = ([x, z]: Tree) => free(x, z);
    const [near, hills] = [
      all.slice(0, grove).filter((one) => isTree(one) && may(one)),
      all.slice(grove).filter((one) => isTree(one) && may(one)),
    ];
    hills.sort(([a, b], [c, d]) => Math.hypot(a, b) - Math.hypot(c, d));
    const [middle, far] = [hills.slice(0, simple), hills.slice(simple)];
    const every = (list: Tree[], of: number, rest: number) => list.filter(([, , , n]) => n % of === rest);
    const bushes = all.filter((one) => !isTree(one) && may(one));
    const [wide, high, third] = kinds as Kinds;
    // The near trees also stand on the hills if the third shape is only a bush, which is on the ground.
    const { bushy } = look.trees;
    const lists: [Kinds[number], Tree[], hilly: boolean, Light][] = [
      [wide, every(near, 2, 0), false, close],
      [high, every(near, 2, 1), false, close],
      [wide, bushy ? every(middle, 2, 0) : [], true, close],
      [high, bushy ? every(middle, 2, 1) : [], true, close],
      [third, bushy ? bushes : [...middle, ...bushes], true, middling],
    ];
    const stands = bushy ? () => true : isTree;
    for (const [{ leaves, stem }, list, hilly, light] of lists) {
      if (!list.length) continue;
      const [crowns, bark] = [leafy(green(), leaves, light), green()];
      for (const some of directions(list, apart)) {
        const parts = [row(some, leaves, crowns, this.height, stands)];
        if (stem) {
          const stems = row(some, stem, bark, this.height, isTree);
          stems.castShadow = shadows && !hilly;
          parts.push(stems);
        }
        this.add(...parts);
        for (const trees of parts) this.sway(trees, some);
        // Hills far away are lower in a flat view, and nothing may float above them.
        if (hilly) this.onHills.push(...parts);
      }
    }
    const { fromAbove = 0 } = look;
    const isClose = ([x, z]: Tree) => Math.hypot(x, z) * this.unit < fromAbove;
    for (const [i, picture] of woods.entries()) {
      const list = every(far, 3, i);
      if (!list.length) continue;
      const material = leafy(new MeshBasicMaterial({ side: DoubleSide }), picture, dim(pictures, day));
      const close = list.filter(isClose);
      const crowned = fromAbove ? [...every(near, 3, i), ...every(middle, 3, i), ...close] : [];
      // The close ones bend in the wind, and their crowns with them.
      for (const [some, shape, bends] of [
        [list.filter((one) => !isClose(one)), picture, false],
        [close, picture, true],
        [crowned, flatCrown(picture), true],
      ] as const) {
        if (!some.length) continue;
        const wood = row(some, shape, material, this.height, isTree);
        this.add(wood);
        this.onHills.push(wood);
        if (bends) this.sway(wood, some);
      }
    }
    if (!shadows) return;
    // Shadows of single leaves cost a lot and flicker. An uneven crown that nobody sees throws one instead.
    const crown = new IcosahedronGeometry(0.36, 1);
    const corners = crown.getAttribute('position');
    for (let k = 0; k < corners.count; k++) {
      const corner = new Vector3().fromBufferAttribute(corners, k);
      const [a, b, c] = corner.toArray().map((v) => Math.round(v * 50)) as [number, number, number];
      corner.multiplyScalar(0.72 + 0.55 * scatter(a + 41 * b + 97 * c, 9)); // the same for all faces that meet there
      corners.setXYZ(k, corner.x, corner.y, corner.z);
    }
    const crowns = new InstancedMesh(
      crown.translate(0, 0.62, 0),
      new MeshLambertMaterial({ colorWrite: false, depthWrite: false }),
      near.length,
    );
    const [at, turn] = [new Matrix4(), new Matrix4()];
    for (const [k, [x, z, tall, n]] of near.entries()) {
      at.makeScale(tall * 1.1, tall * 1.15, tall * 1.1).setPosition(x, this.height(x, z), z);
      crowns.setMatrixAt(k, at.multiply(turn.makeRotationY(6.3 * scatter(n, 6))));
    }
    crowns.castShadow = true;
    // They are only there for the shadow, so in the picture itself none of them is drawn.
    crowns.onBeforeShadow = () => {
      crowns.count = near.length;
    };
    crowns.onBeforeRender = () => {
      crowns.count = 0;
    };
    this.add(crowns);
  }
}

/**
 * Trees and bushes for a lab that draws the ground itself. A place is x, z and how tall, in scene units, and what is lower than
 * `bush` has its stem in the ground.
 */
export function plants(
  { trees: kinds, look }: Plants,
  places: readonly (readonly [x: number, z: number, tall: number])[],
  height: (x: number, z: number) => number,
  bush: number,
  day = 1,
  apart?: Spot,
): Group {
  const isTree = ([, , tall]: Tree) => tall > bush;
  const all = places.map(([x, z, tall], n): Tree => [x, z, tall, n]);
  const [trees, bushes] = [all.filter(isTree), all.filter((one) => !isTree(one))];
  const lists = [trees.filter(([, , , n]) => n % 2 === 0), trees.filter(([, , , n]) => n % 2 === 1), bushes];
  const group = new Group();
  for (const [i, { leaves, stem }] of kinds.entries()) {
    const list = lists[i] ?? [];
    if (!list.length) continue;
    const light = dim(look.trees.light[i < 2 ? 0 : 1], day * (look.leaves ?? 1));
    // A bush that sits on the ground is no tree with its stem in it.
    const stands = look.trees.whole ? () => true : isTree;
    const [crowns, bark] = [leafy(green(), leaves, light), green()];
    for (const some of directions(list, apart)) {
      group.add(row(some, leaves, crowns, height, stands));
      if (i < 2 && stem) group.add(row(some, stem, bark, height, isTree));
    }
  }
  return group;
}

/** The crown in a picture of a whole tree, lying flat like a low tent. From above, the upright pictures are only thin stars. */
function flatCrown({ geometry, matrixWorld }: Shape): Shape {
  const [at, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
  // The first upright picture: where its corners are, and what they show.
  const corners = [0, 1, 2, 3].map((k) => ({
    y: new Vector3().fromBufferAttribute(at, k).applyMatrix4(matrixWorld).y,
    u: uv.getX(k),
    v: uv.getY(k),
  }));
  const [low, high] = [corners.reduce((a, b) => (b.y < a.y ? b : a)), corners.reduce((a, b) => (b.y > a.y ? b : a))];
  const [left, right] = [Math.min(...corners.map(({ u }) => u)), Math.max(...corners.map(({ u }) => u))];
  // The lowest part of the picture shows the stem.
  const v = (share: number) => low.v + (high.v - low.v) * (0.22 + 0.78 * share);
  const [wide, middle] = [0.4, (left + right) / 2];
  const flat = new BufferGeometry();
  const places = [0, 0.7, 0, -wide, 0.56, -wide, wide, 0.56, -wide, wide, 0.56, wide, -wide, 0.56, wide];
  const shown = [middle, v(0.5), left, v(0), right, v(0), right, v(1), left, v(1)];
  flat.setAttribute('position', new Float32BufferAttribute(places, 3));
  flat.setAttribute('uv', new Float32BufferAttribute(shown, 2));
  flat.setIndex([0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4]);
  return new Mesh(flat);
}

const dim = ([r, g, b]: Light, day: number): Light => [r * day, g * day, b * day];
const green = () => new MeshLambertMaterial({ vertexColors: true });

type Spot = readonly [x: number, z: number];
/** The trees in eight directions from a place, or all of them together without one. */
function directions(list: Tree[], from?: Spot): Tree[][] {
  if (!from) return [list];
  const groups = Array.from({ length: 8 }, (): Tree[] => []);
  for (const tree of list) {
    const turn = Math.atan2(tree[1] - from[1], tree[0] - from[0]) / (2 * Math.PI);
    groups[Math.floor(turns(turn) * 8) % 8]?.push(tree);
  }
  return groups.filter(({ length }) => length);
}

/** Many trees of one kind in one draw. */
function row(
  list: readonly Tree[],
  source: Shape,
  material: Material,
  height: (x: number, z: number) => number,
  isTree: (tree: Tree) => boolean,
): InstancedMesh {
  const row = new InstancedMesh(source.geometry, material, list.length);
  const [at, turn, up, color] = [new Matrix4(), new Quaternion(), new Vector3(0, 1, 0), new Color()];
  const picture = material instanceof MeshBasicMaterial;
  for (const [k, [x, z, tall, n]] of list.entries()) {
    const high = tall * (picture ? 1.2 : 1.15);
    const bush = !isTree([x, z, tall, n]);
    const wide = picture ? high : high * (0.9 + 0.3 * scatter(n, 5)) * (bush ? 1.5 : 1);
    turn.setFromAxisAngle(up, scatter(n, 6) * 6.3);
    at.compose(new Vector3(x, height(x, z) - high * (bush ? 0.32 : 0.02), z), turn, new Vector3(wide, high, wide));
    row.setMatrixAt(k, at.multiply(source.matrixWorld));
    row.setColorAt(k, color.setScalar(0.85 + 0.3 * scatter(n, 7)));
  }
  return row;
}

/** Drawn grass on a sheet of ground that has the colour in its points. The blades start again `often` times in a unit. */
export function lawn(ground: Mesh<BufferGeometry, Material>, often = BLADES): Mesh {
  const at = ground.geometry.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  for (let k = 0; k < at.count; k++) uv.set([at.getX(k) * often, at.getZ(k) * often], k * 2);
  ground.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  ground.material.dispose();
  const blades = grass();
  const look = new MeshLambertMaterial({ map: blades, color: new Color().setScalar(1.4), vertexColors: true });
  const drawn = new Mesh(ground.geometry, showing(look, blades));
  drawn.receiveShadow = ground.receiveShadow;
  return drawn;
}

/** The ground is drawn after everything that hides it, so nothing is worked out for the hidden part. */
const GROUND = 1;
/** How often the drawn blades start again in one unit of the scene. */
const BLADES = 0.7;
/** How high hills are in a flat view, as a share. */
const LOW = 0.3;

/** What is left of a number after its whole turns, from 0 to 1. */
const turns = (v: number) => ((v % 1) + 1) % 1;

function leafy(
  material: MeshLambertMaterial | MeshBasicMaterial,
  { material: { map } }: Pictured,
  light: Light,
): Material {
  map.anisotropy = 1;
  map.wrapS = map.wrapT = ClampToEdgeWrapping; // or a tree would show its lowest branches over its top too
  material.map = map;
  material.alphaTest = 0.4;
  material.color.setRGB(...light);
  return showing(material, map);
}

/** Blades of grass that lie on each other, without a colour of their own. The picture goes on at its edges. */
function grass(size = 512): Texture {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = '#dcdcdc';
    pen.fillRect(0, 0, size, size);
    for (let i = 0; i < 9000; i++) {
      const light = 175 + 80 * scatter(i, 3);
      pen.strokeStyle = `rgba(${light},${light},${light * 0.95},.5)`;
      pen.lineWidth = 1 + scatter(i, 4);
      const [x, y, turn] = [scatter(i, 1) * size, scatter(i, 2) * size, scatter(i, 5) * 6.3];
      const long = 4 + 9 * scatter(i, 6);
      for (const [dx, dy] of [
        [0, 0],
        [-size, 0],
        [0, -size],
      ] as const) {
        pen.beginPath();
        pen.moveTo(x + dx, y + dy);
        pen.lineTo(x + dx + long * Math.cos(turn), y + dy + long * Math.sin(turn));
        pen.stroke();
      }
    }
  }
  const picture = new CanvasTexture(canvas);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 2;
  return picture;
}
