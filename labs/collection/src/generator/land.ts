import { Land, type LandModel } from '@nablara/scene/land';
import { bumps, clouds, GRASS, GRASS_DARK, GroundMesh, type House, Houses, trees } from '@nablara/scene/pieces';
import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Place, River } from './river.ts';
import { GUST_SIZE, gustPicture } from './wind.ts';

/** How far the land reaches from the turbine, m. The mist is thick before that. */
export const REACH = 1100;
/** Where the mist hides everything, in units of 40 m. */
export const MIST = 26;
type Height = (x: number, z: number) => number;

/** The river where the land from Blender is missing. */
const COURSE = new CatmullRomCurve3(
  [
    [-230, -REACH],
    [-190, -640],
    [-128, -345],
    [-66, -160],
    [4, -88],
    [68, -42],
    [126, 28],
    [240, 104],
    [500, 270],
    [REACH, 550],
  ].map(([x, z]) => new Vector3(x, 0, z)),
);
const STREAM = COURSE.getPoints(206);
const toStream = (x: number, z: number) => Math.sqrt(Math.min(...STREAM.map((p) => (p.x - x) ** 2 + (p.z - z) ** 2)));
/** The height of the grass there, m. It is level by the water, which has no bed: the points are too far apart for one. */
function plain(x: number, z: number): number {
  const near = toStream(x, z);
  const away = Math.min(1, Math.hypot(x, z) / 400);
  const hills = away ** 1.5 * 46 * bumps(x / 130, z / 130, 7);
  return hills * (1 - Math.exp(-((near / 110) ** 2)));
}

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

/** Everything on the ground. `houses` can switch lamps on, and power runs along `way`. */
export function country(model: LandModel | null): {
  all: Group;
  land: Land | null;
  river: River;
  houses: Houses;
  height: Height;
  way: CatmullRomCurve3;
} {
  const land = model
    ? new Land(model, { unit: 1, shadows: true, light: { picture: gustPicture(), size: GUST_SIZE } })
    : null;
  const height = land?.height ?? plain;
  const houses = new Houses(
    village.map(([x, z, turn, size, floors]): House => ({ x, z, y: height(x, z), turn, size, floors })),
  );
  const river = new River(model ? placesIn(model) : stream());
  const { way, poles } = powerLine(height);
  const all = new Group().add(land ?? meadow(), river, houses, poles);
  return { all, land, river, houses, height, way };
}

/** The land without Blender: grass and a few trees. */
function meadow(): Group {
  const many = 61;
  // Closer together near the turbine.
  const at = (i: number) => {
    const share = (2 * i) / (many - 1) - 1;
    return REACH * share * Math.abs(share) ** 1.2;
  };
  const sheet = new GroundMesh();
  sheet.sheet(
    many,
    many,
    (i, j) => [at(i), plain(at(i), at(j)), at(j)],
    (i, j) => GRASS_DARK.clone().lerp(GRASS, bumps(i / 2, j / 2, 3)),
  );
  const top = sheet.mesh();
  top.receiveShadow = true;
  const wood = STREAM.slice(54, 106).map(
    ({ x, z }, i) => [x - 14 - 9 * bumps(i, 0, 4), z - 16, 9 + 5 * bumps(i, 0, 5)] as const,
  );
  return new Group().add(top, trees(wood, 0, plain));
}

const stream = (): Place[] => STREAM.map(({ x, z }) => ({ at: new Vector3(x, plain(x, z) + 1.2, z), wide: 4.2 }));

/** The river that Blender cut into its land. It comes out of the mist and runs off into it. */
function placesIn({ notes: { river = [] } }: LandModel): Place[] {
  const places: Place[] = [];
  for (let k = 0; k < river.length; k += 4) {
    const [x = 0, y = 0, z = 0, half = 0] = river.slice(k, k + 4).map((v) => v / 10);
    // A little wider than the water is, so that its edge is always the land.
    places.push({ at: new Vector3(x, y, z), wide: half + 0.9 });
  }
  return places;
}

/** Where the poles stand beside the track, m. */
export const POLES = [
  [-7, 12],
  [-24, 17],
  [-44, 12.5],
  [-64, 8],
  [-85, 0],
] as const;
const TALL = 10;
/** The way of the power: up the first pole, from one pole to the next, and down in the village. */
function powerLine(height: Height): { way: CatmullRomCurve3; poles: Mesh } {
  const points = [new Vector3(-1.5, height(0, 3) + 0.5, 3)];
  const wood = POLES.map(([x, z], i) => {
    const y = height(x, z);
    const before = points.at(-1) as Vector3;
    const top = new Vector3(x, y + TALL - 0.6, z);
    // A wire hangs down a little between two poles.
    if (i)
      points.push(
        before
          .clone()
          .lerp(top, 0.5)
          .setY((before.y + top.y) / 2 - 1.1),
      );
    points.push(top);
    return new CylinderGeometry(0.3, 0.42, TALL + 1, 7).translate(x, y + TALL / 2 - 0.5, z);
  });
  const way = new CatmullRomCurve3(points, false, 'catmullrom', 0.3);
  const poles = new Mesh(mergeGeometries(wood), new MeshLambertMaterial({ color: 0x6d5743 }));
  for (const pole of wood) pole.dispose();
  poles.castShadow = true;
  return { way, poles };
}

/** Clouds all around, above the mist. */
export const around = (): Mesh =>
  clouds([
    [-27, 4.5, -34, 16],
    [2, 6.4, -40, 20],
    [27, 5, -30, 15],
    [-40, 5.4, -8, 17],
    [42, 5.6, 6, 18],
    [-34, 5, 22, 16],
    [26, 6, 32, 18],
    [-6, 5.2, 40, 19],
  ]);
