import type { Kit } from '@nablara/lab/kit';
import {
  AdditiveBlending,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  type MeshLambertMaterial,
  type Object3D,
  SphereGeometry,
  Vector2,
} from 'three';
import { loadPieces } from '../shared/pieces.ts';
import { HULL, hull, PIECES, WINGS } from '../shared/station.ts';

/** Made in Blender: `build_station.py … light` in assets/station. */
const FILE = new URL('../../../../assets/station/light.glb', import.meta.url).href;
/** The beam is one unit long here, and in the file this many metres. It lies along x, the rooms along z, and Earth is below. */
const BEAM = 111.3;
/** What is in the shade still shows a little, as the light that Earth gives back would do. */
const SHADE = new Color('#20262c');

type Model = Record<(typeof HULL)[number], BufferGeometry>;
export type StationMaker = (kit: Kit) => Object3D;

let load: Promise<Model | null> | null = null;
/** Loads the station once. If the file is lost, a simpler one is drawn. */
export async function makeStation(): Promise<StationMaker> {
  load ??= loadPieces(FILE, HULL, PIECES).catch((error) => {
    console.warn('The station did not load, so a simpler one is drawn.', error);
    load = null;
    return null;
  });
  const model = await load;
  return (kit) => (model ? shaded(hull(model, BEAM)) : simple(kit));
}

function shaded<T extends Object3D>(thing: T): T {
  thing.traverse((part) =>
    (part as Partial<Mesh<BufferGeometry, MeshLambertMaterial>>).material?.emissive?.copy(SHADE),
  );
  return thing;
}

/** Plain shapes in the same places. */
function simple(kit: Kit): Object3D {
  const room = (radius: number, length: number) => new CylinderGeometry(radius, radius, length, 12);
  const wings = WINGS.flatMap((x) =>
    [-1, 1].map((side) =>
      new CylinderGeometry(0.05, 0.05, 0.29, 4, 1)
        .rotateY(Math.PI / 4)
        .scale(1.4, 1, 0.06)
        .rotateX(Math.PI / 2)
        .translate(x / BEAM, 0, side * 0.19),
    ),
  );
  return shaded(
    kit.solid(
      {
        lit: wings,
        soft: [room(0.015, 1).rotateZ(Math.PI / 2)],
        ink: [
          room(0.02, 0.55)
            .rotateX(Math.PI / 2)
            .translate(0, -0.04, -0.03),
          room(0.02, 0.2)
            .rotateZ(Math.PI / 2)
            .translate(0.02, -0.04, 0.16),
        ],
      },
      { edge: null },
    ),
  );
}

export interface Capsule {
  /** Its nose points to +y. It is two units long, and what follows is in the same units. */
  body: Group;
  /** Shows how strong the flame is, from 0 to 1. */
  burn(strength: number): void;
  /** Behind Earth it is drawn on top of it, and faint. */
  hide(hidden: boolean): void;
}
/** Where the nose ends. */
export const NOSE = 0.86;
const ENGINE = -1.16;

/** A capsule for people in front, and behind it the part with the engine, which is left behind before it lands. */
export function makeCapsule(kit: Kit): Capsule {
  const round = (...rows: [radius: number, y: number][]) =>
    new LatheGeometry(
      rows.map(([radius, y]) => new Vector2(radius, y)),
      24,
    );
  const window = (angle: number) =>
    new SphereGeometry(0.085, 10, 8).scale(1, 1.35, 0.5).rotateX(-0.28).translate(0, 0.14, 0.405).rotateY(angle);
  const panel = (side: number) =>
    new CylinderGeometry(0.515, 0.515, 0.5, 6, 1, true, side - 0.6, 1.2).translate(0, -0.66, 0);
  const shape = shaded(
    kit.solid(
      {
        ink: [
          round([0.52, -0.32], [0.53, -0.27], [0.29, 0.52], [0.27, 0.58]),
          round([0.27, 0.58], [0.2, 0.74], [0.09, 0.84], [0, NOSE]),
        ],
        soft: [round([0, -0.98], [0.46, -0.97], [0.5, -0.93], [0.5, -0.36])],
        body: [
          round([0.5, -0.36], [0.52, -0.32]),
          round([0.1, -0.96], [0.13, -1.02], [0.24, ENGINE], [0.22, ENGINE], [0.1, -1]),
          ...[-0.75, 0, 0.75, 2.4, 3.9].map(window),
          panel(Math.PI / 2),
          panel(-Math.PI / 2),
        ],
      },
      { edge: null },
    ),
  );
  // Hot gas shines by itself: nearly white in the middle, and pale at its edge.
  const jet = (radius: number, length: number, color: string, opacity: number) =>
    new Mesh(
      new ConeGeometry(radius, length, 20, 1, true).rotateX(Math.PI).translate(0, -length / 2, 0),
      new MeshBasicMaterial({
        color: new Color(color),
        opacity,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
  const flame = new Group().add(jet(0.34, 2.5, '#ffd9a8', 0.5), jet(0.2, 1.6, '#fff6e6', 0.95));
  const glow = kit.shine(2.4, new Color('#ffe2bd'), 0.8);
  glow.position.y = -0.35;
  flame.add(glow);
  flame.position.y = ENGINE;
  const body = new Group().add(shape, flame);
  // Drawn after Earth. When Earth is in the way, the picture first forgets how near Earth is.
  let hidden = false;
  shape.renderOrder = 7;
  flame.traverse((part) => {
    part.renderOrder = 8;
  });
  shape.material.transparent = true;
  shape.onBeforeRender = (renderer) => {
    if (hidden) renderer.clearDepth();
  };
  return {
    body,
    hide(now) {
      hidden = now;
      shape.material.opacity = now ? 0.5 : 1;
    },
    burn(strength) {
      flame.visible = strength > 0;
      flame.scale.set(0.7 + 0.3 * strength, Math.max(0.01, strength), 0.7 + 0.3 * strength);
    },
  };
}
