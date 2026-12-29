import type { Kit } from '@nablara/lab/kit';
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhongMaterial,
  type Object3D,
} from 'three';
import { loadPieces } from '../shared/pieces.ts';
import { hull, joined, PIECES, WINGS } from '../shared/station.ts';
import { HALF, HOUSING, plainWheels, type WheelShapes } from './wheels.ts';

/** Made in Blender: assets/station/build_station.py. */
const FILE = new URL('../../../../assets/station/station.glb', import.meta.url).href;
const PARTS = ['body', 'cells', 'beam', 'wing', 'wingcells', 'ring', 'wheel'] as const;
type Model = Record<(typeof PARTS)[number], BufferGeometry>;
/** One unit of the scene, m. */
const UNIT = 20;

/** The station, and what its wheels are drawn with. */
export interface Station {
  hull: Object3D;
  wheels: WheelShapes;
  /** How high its rooms lie, and where the first of them ends in front. */
  rooms: number;
  front: number;
}
export type StationMaker = (kit: Kit) => Station;

let load: Promise<Model | null> | null = null;
/** Loads the station once. If the file is lost, a simpler one is drawn. */
export async function makeStation(): Promise<StationMaker> {
  load ??= loadPieces(FILE, PARTS, PIECES).catch((error) => {
    console.warn('The station did not load, so a simpler one is drawn.', error);
    load = null;
    return null;
  });
  const model = await load;
  return model ? () => real(model) : simple;
}

/** The station from Blender. */
function real(model: Model): Station {
  // The wheels are bare steel. On the hull the same shine turned the dark floor grey, and the arrows need it dark.
  const steel = new MeshPhongMaterial({ vertexColors: true, specular: new Color('#7f868c'), shininess: 16 });
  const [ring, wheel] = [joined([model.ring.clone()], UNIT), joined([model.wheel.clone()], UNIT)];
  return {
    hull: hull(model, UNIT),
    wheels: { housing: new Group(), ring: () => new Mesh(ring, steel), wheel: () => new Mesh(wheel, steel) },
    rooms: -6.6 / UNIT,
    front: 29.95 / UNIT,
  };
}

/** Plain shapes: the truss lies along x, and the rooms along z. */
function simple(kit: Kit): Station {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    new BoxGeometry(w, h, d).translate(x, y, z);
  const rooms = HOUSING.floor - 0.15;
  const room = (radius: number, length: number, x: number, z: number, along: 'x' | 'z') => {
    const tube = new CylinderGeometry(radius, radius, length, 18);
    return (along === 'x' ? tube.rotateZ(Math.PI / 2) : tube.rotateX(Math.PI / 2)).translate(x, rooms, z);
  };
  const both = [-1, 1];
  const wings = WINGS.flatMap((x) =>
    both.flatMap((side) => [
      box(0.54, 0.012, 1.62, x / UNIT, 0, side * 1.02),
      box(0.04, 0.03, 1.85, x / UNIT, 0, side * 0.92),
    ]),
  );
  return {
    hull: kit.solid(
      {
        body: wings,
        soft: both.map((side) => box(END - HALF, 0.2, 0.2, (side * (END + HALF)) / 2, 0, 0)),
        ink: [
          room(0.12, 0.95, 0, 0.45, 'z'),
          room(0.11, 0.45, -0.33, 0.85, 'x'),
          room(0.12, 0.65, 0.42, 0.85, 'x'),
          room(0.11, 1.5, 0, -0.7, 'z'),
          ...both.map((side) => box(0.28, 0.012, 1.1, side * 0.96, HOUSING.floor - 0.02, -0.75)),
        ],
      },
      { edge: null },
    ),
    wheels: plainWheels(kit),
    rooms,
    front: 0.92,
  };
}
/** How far the beam reaches to each side. */
const END = 2.75;
