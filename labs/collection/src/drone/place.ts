import type { Kit } from '@nablara/lab/kit';
import { Land, type LandModel } from '@nablara/scene/land';
import { clouds, limb, ridges, type Shapes, soil, solid, terrain } from '@nablara/scene/pieces';
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  MeshPhongMaterial,
  RingGeometry,
} from 'three';
import { throughAir } from '../air.ts';
import { ROOF } from './index.ts';

/** One scene unit is 8 m. */
export const UNIT = 8;
/** Where in the roller coaster's valley the drone starts, m: on level ground, with the lake behind it. */
export const SPOT = [-60, -60] as const;
/** The way that the drone can take, with some room beside it, m from its start. No tree stands there. */
export const WAY = { from: -45, to: 65, wide: 14 };
/** Whether a tree of the valley may stand at a place, m from the start of the drone. */
export const stands = (x: number, z: number): boolean => x < WAY.from || x > WAY.to || Math.abs(z) > WAY.wide;
/** How far the house reaches to each side of the drone's way, m. */
export const DEEP = 4.5;
/** Far hills without the air in front of them. */
const WOODS = new Color('#5c7f45');

/** The land around the drone's way. Without the valley from Blender it is a plain meadow with low hills. */
export function country(kit: Kit, valley: LandModel | null, haze: Color): Land | null {
  const [x, z] = SPOT.map((v) => -v / UNIT) as [number, number];
  const far = ridges(
    [
      { out: 62, high: 10, color: throughAir(WOODS, haze, 1.5) },
      { out: 54, high: 7, color: throughAir(WOODS, haze, 0.95) },
      { out: 46, high: 4.4, color: throughAir(WOODS, haze, 0.5) },
    ],
    0,
  );
  kit.add(
    far,
    clouds([
      [-30, 14, -46, 24],
      [6, 18, -50, 28],
      [40, 13, -34, 22],
      [-50, 15, 8, 24],
      [30, 16, 44, 24],
      [-24, 17, 46, 24],
    ]),
    soil(-0.01, 6, 120, 0x6f6350),
  );
  if (!valley) {
    kit.add(terrain((a, b) => 2 * Math.min(1, Math.max(0, Math.hypot(a, b) - 9) / 20) ** 2 - 0.004, { radius: 44 }));
    return null;
  }
  const free = (a: number, b: number) => stands(a * UNIT - SPOT[0], b * UNIT - SPOT[1]);
  const land = kit.add(new Land(valley, { unit: UNIT, grass: 17, shadows: true, free }));
  land.position.set(x, -land.height(-x, -z) - 0.004, z);
  far.position.set(x, 0, z);
  return land;
}

const box = (wide: number, high: number, deep: number, x: number, y: number, z: number) =>
  new BoxGeometry(wide, high, deep).translate(x, y, z);
const tint = (hex: string) => new Color(hex);

/** A house by the lake with a flat roof. Its outline is exactly what the drone can touch. All in metres, with the middle of its floor at 0. */
export function house(): Group {
  const { half, high } = ROOF;
  const roof = 0.42;
  const wall = high - roof;
  const [w, d] = [half - 0.3, DEEP - 0.35];
  const boards: BufferGeometry[] = [];
  const gaps: BufferGeometry[] = [];
  // Upright boards on the left part of the front and around the corner.
  for (let i = 0; i < 9; i++) {
    boards.push(box(0.235, wall - 0.25, 0.06, -w + 0.13 + i * 0.25, wall / 2 + 0.12, d + 0.03));
    gaps.push(box(0.02, wall - 0.25, 0.05, -w + 0.255 + i * 0.25, wall / 2 + 0.12, d + 0.02));
  }
  const frames: BufferGeometry[] = [];
  const panes: BufferGeometry[] = [];
  /** A window with its frame, on the front, on the back or at a side. */
  const window = (x: number, y: number, wide: number, tall: number, side: 'front' | 'back' | 'left' | 'right') => {
    const out = side === 'front' || side === 'back' ? d : w;
    const place = (shape: BufferGeometry) =>
      shape
        .translate(x, y, out)
        .rotateY({ front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 }[side] as number);
    panes.push(place(box(wide, tall, 0.05, 0, 0, 0)));
    for (const [a, b, c, e] of [
      [wide + 0.16, 0.08, 0, tall / 2 + 0.04],
      [wide + 0.16, 0.08, 0, -tall / 2 - 0.04],
      [0.08, tall, -wide / 2 - 0.04, 0],
      [0.08, tall, wide / 2 + 0.04, 0],
    ] as const)
      frames.push(place(box(a, b, 0.14, c, e, 0.02)));
  };
  // Glass doors to the terrace, and a door in the boards.
  for (const x of [0.32, 1.34, 2.2]) window(x - 0.02, 1.4, x > 2 ? 0.62 : 0.92, 2.5, 'front');
  window(-1.55, 1.2, 0.95, 2.2, 'front');
  for (const x of [-1.9, 0, 1.9]) {
    window(x, 1.75, 1.05, 1.5, 'back');
    window(x * 1.35, 1.75, 1.2, 1.5, 'left');
    window(x * 1.35, 1.75, 1.2, 1.5, 'right');
  }
  const shapes: Shapes = [
    [tint('#e9e6df'), [box(2 * w, wall, 2 * d, 0, wall / 2, 0)]],
    [tint('#8f8d88'), [box(2 * w + 0.06, 0.25, 2 * d + 0.06, 0, 0.12, 0)]],
    [tint('#a88262'), boards],
    [tint('#5b4636'), gaps],
    [tint('#3d444a'), [box(2 * half, roof, 2 * DEEP, 0, high - roof / 2 - 0.02, 0), ...frames]],
    // Gravel on the roof, inside its dark edge.
    [tint('#b3b0a8'), [box(2 * half - 0.3, 0.02, 2 * DEEP - 0.3, 0, high - 0.01, 0)]],
    [
      tint('#b49a7c'),
      Array.from({ length: 14 }, (_, i) => box(2 * half + 0.6, 0.14, 0.2, 0, 0.13, DEEP + 0.05 + i * 0.22)),
    ],
    [
      tint('#8d7355'),
      [-0.62, 0.62].flatMap((x) => [
        box(0.9, 0.07, 0.5, x * 1.4, 0.62, DEEP + 1.9),
        box(0.9, 0.5, 0.07, x * 1.4, 0.95, DEEP + 1.65),
        box(0.07, 0.42, 0.46, x * 1.4 - 0.4, 0.41, DEEP + 1.9),
        box(0.07, 0.42, 0.46, x * 1.4 + 0.4, 0.41, DEEP + 1.9),
      ]),
    ],
    [
      tint('#f4f6f4'),
      [
        new RingGeometry(1.75, 2.05, 48).rotateX(-Math.PI / 2).translate(0, high + 0.012, 0),
        ...[-0.5, 0.5].map((z) => box(1.5, 0.006, 0.24, 0, high + 0.008, z * 1.5)),
        box(0.24, 0.006, 1.5, 0, high + 0.008, 0),
      ],
    ],
  ];
  const walls = solid(shapes, null);
  const glass = solid([[tint('#22323e'), panes]], null);
  glass.material.dispose();
  const shiny = new Mesh(
    glass.geometry,
    new MeshPhongMaterial({ vertexColors: true, specular: 0x9fb4c4, shininess: 60 }),
  );
  walls.castShadow = walls.receiveShadow = shiny.receiveShadow = true;
  const all = new Group().add(walls, shiny);
  all.position.x = ROOF.along;
  return all;
}

/** The mat that the drone started from, m. */
export function mat(): Mesh {
  const flat = (shape: BufferGeometry, y: number) => shape.rotateX(-Math.PI / 2).translate(0, y, 0);
  const made = solid(
    [
      [tint('#3b464e'), [new CylinderGeometry(1.6, 1.6, 0.04, 40).translate(0, 0.02, 0)]],
      [tint('#f4f6f4'), [flat(new RingGeometry(1.25, 1.42, 40), 0.05), flat(new RingGeometry(0, 0.28, 24), 0.05)]],
    ],
    null,
  );
  made.receiveShadow = true;
  return made;
}

/** A sock of cloth on a pole. It hangs down when it is calm, and the wind lifts it. In metres. */
export class Windsock extends Group {
  private readonly pieces: Group[] = [];

  constructor() {
    super();
    const tall = 5;
    const pole = solid(
      [
        [
          tint('#cfd4d6'),
          [
            new CylinderGeometry(0.05, 0.08, tall, 10).translate(0, tall / 2, 0),
            limb([0, tall - 0.12, 0], [-0.25, tall - 0.12, 0], 0.03),
          ],
        ],
      ],
      null,
    );
    pole.castShadow = true;
    this.add(pole);
    const [many, long] = [5, 0.5];
    let from: Group = this;
    for (let i = 0; i < many; i++) {
      const radius = (k: number) => 0.34 - 0.036 * k;
      const cloth = new Mesh(
        new CylinderGeometry(radius(i), radius(i + 1), long * 1.04, 14, 1, true).translate(0, -long / 2, 0),
        new MeshLambertMaterial({ color: i % 2 ? '#3a5168' : '#f1f2ef', side: 2 }),
      );
      cloth.castShadow = true;
      const piece = new Group().add(cloth);
      piece.position.set(i ? 0 : -0.25, i ? -long : tall - 0.12, 0);
      from.add(piece);
      this.pieces.push(piece);
      from = piece;
    }
  }

  /** The wind comes from +x. Its push grows with the square of its speed, against the weight of the cloth. */
  blow(wind: number, time: number): void {
    let before = 0;
    for (const [i, piece] of this.pieces.entries()) {
      // How far this piece is lifted, from hanging straight down.
      const lift = Math.atan2(wind * wind, 7 + 2.2 * i);
      const flutter = 0.012 * wind * Math.sin((3 + 0.5 * wind) * time - 0.9 * i) * (i / 4);
      piece.rotation.z = -(lift - before) + flutter;
      piece.rotation.x = 0.6 * flutter;
      before = lift;
    }
  }
}
