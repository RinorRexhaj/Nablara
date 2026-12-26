import type { SceneMaker } from '@nablara/lab/kit';
import { type Point, person, scatter } from '@nablara/scene/pieces';
import { FREEZING, type FridgeParams, type FridgeState, ROOM } from '@nablara/sim/heat-engines';
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, SphereGeometry } from 'three';
import { pipe, warmth } from '../shared/shapes.ts';

/** One scene unit is 50 cm. The front of the fridge is toward +x, and its near side is cut away. */
const [DEEP, HIGH, WIDE] = [1.25, 3.6, 1.2];
const WALL = 0.09;
const [BACK, FRONT] = [-DEEP / 2, DEEP / 2];
const DROPS = 46;

/** A pipe that goes to and fro on its way up or down. */
function winding(x: number, from: number, to: number, rows: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = from + ((to - from) * i) / rows;
    const z = i % 2 ? 0.4 : -0.4;
    points.push([x, y, z]);
    if (i < rows) points.push([x, y, -z]);
  }
  return points;
}

const world: SceneMaker<FridgeParams, FridgeState> = (kit) => {
  kit.outdoors(0, 6, { share: 0.3, light: [3, 5, 6] });
  const box = (x: number, y: number, z: number, at: Point) => new BoxGeometry(x, y, z).translate(...at);
  kit.solid({
    soft: [
      box(DEEP, WALL, WIDE, [0, 0.42, 0]),
      box(DEEP, WALL, WIDE, [0, HIGH, 0]),
      box(DEEP, HIGH - 0.42, WALL, [0, (HIGH + 0.42) / 2, -WIDE / 2]),
      box(WALL, HIGH - 0.42, WIDE, [BACK, (HIGH + 0.42) / 2, 0]),
    ],
    line: [0.95, 1.5, 2.05, 2.6, 3.1].map((y) => box(DEEP - 0.3, 0.025, WIDE - 0.14, [0.08, y, 0.02])),
    shade: [box(DEEP * 0.75, 0.36, WIDE * 0.96, [0.17, 0.19, 0])],
  });
  // Something to eat and to drink.
  kit.solid(
    {
      lit: [
        box(0.34, 0.24, 0.5, [0.1, 1.09, -0.1]),
        new CylinderGeometry(0.1, 0.1, 0.3, 18).translate(0.3, 1.66, 0.25),
        new CylinderGeometry(0.1, 0.1, 0.3, 18).translate(0.02, 1.66, 0.3),
      ],
      ink: [
        new CapsuleGeometry(0.09, 0.26, 6, 14).translate(0.32, 0.72, 0.2),
        new CapsuleGeometry(0.09, 0.26, 6, 14).translate(0.32, 0.72, -0.1),
        box(0.4, 0.1, 0.4, [0.12, 2.12, 0.1]),
      ],
      land: [
        new SphereGeometry(0.13, 18, 12).translate(0.25, 2.74, 0.2),
        new SphereGeometry(0.13, 18, 12).translate(-0.05, 2.74, 0.28),
        new SphereGeometry(0.13, 18, 12).translate(0.1, 2.74, -0.05),
      ],
    },
    { edge: null },
  );
  // The door hangs on the far side.
  const door = kit.add(new Group());
  door.position.set(FRONT + 0.05, 0, -WIDE / 2);
  door.add(
    kit.solid({
      soft: [box(0.1, HIGH - 0.4, WIDE, [0, (HIGH + 0.44) / 2, WIDE / 2])],
      line: [box(0.05, 0.7, 0.05, [0.08, 2.3, WIDE - 0.12])],
    }),
  );
  const figure = kit.solid({ shade: person({ right: [0.3, 1.1, 0.25] }) }, { edge: null });
  figure.scale.setScalar(2);
  figure.rotation.y = Math.PI;
  figure.position.set(2.55, 0, -0.45);
  figure.material.color.setScalar(1.9);

  // The round way: up the hot pipes behind, through a narrow place, down the cold pipes inside, and back to the pump.
  const [out, inside] = [BACK - 0.24, BACK + 0.16];
  const hotWay: Point[] = [[out, 0.3, 0], [out, 0.62, 0], ...winding(out, 0.62, 3.05, 7)];
  const top = hotWay.at(-1) as Point;
  const coldWay: Point[] = [
    [inside, 3.3, top[2]],
    ...winding(inside, 3.05, 0.75, 7).map(([x, y, z]): Point => [x, y, top[2] < 0 ? z : -z]),
    [inside, 0.62, 0],
    [out + 0.18, 0.3, 0],
  ];
  const hot = kit.solid({ ink: [pipe(hotWay, 0.035, 0.1)] }, { edge: null });
  const cold = kit.solid({ ink: [pipe(coldWay, 0.035, 0.1)] }, { edge: null });
  kit.solid({ land: [pipe([top, [out, 3.3, top[2]], [inside, 3.3, top[2]]], 0.014, 0.05)] }, { edge: null });
  const pump = kit.solid(
    { line: [new CapsuleGeometry(0.19, 0.12, 8, 24).translate(out + 0.09, 0.22, 0)] },
    { edge: 'soft' },
  );
  const way: Point[] = [...hotWay, [out, 3.3, top[2]], ...coldWay, hotWay[0] as Point];
  const lengths = way.slice(1).map(([x, y, z], i) => {
    const [a, b, c] = way[i] as Point;
    return Math.hypot(x - a, y - b, z - c);
  });
  const whole = lengths.reduce((sum, length) => sum + length, 0);
  const at = (share: number): Point => {
    let left = (((share % 1) + 1) % 1) * whole;
    for (const [i, length] of lengths.entries()) {
      if (left <= length) {
        const [a, b] = [way[i], way[i + 1]] as [Point, Point];
        const t = left / length;
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      }
      left -= length;
    }
    return way[0] as Point;
  };
  const drops = kit.dots(DROPS, 0.1, 'ink');
  const color = warmth(kit, FREEZING - 12, ROOM, FREEZING + 50);

  // Air, coloured by its temperature: in the fridge, and in the kitchen.
  const [AIR, COOL] = [150, 60];
  const air = kit.dots(AIR + COOL, 0.05, 'soft', { opacity: 0.9 });
  for (let i = 0; i < AIR; i++) {
    const [x, y, z] = [scatter(i, 1) * 6 - 2.8, 0.1 + scatter(i, 2) * 4, scatter(i, 3) * 3.2 - 1.6];
    const within = Math.abs(x) < 0.85 && Math.abs(z) < 0.75 && y < 3.7;
    air.put(i, within ? x + 1.9 : x, y, z);
  }
  for (let i = 0; i < COOL; i++)
    air.put(AIR + i, 0.05 + (scatter(i, 4) - 0.5) * 0.9, 0.55 + scatter(i, 5) * 2.9, (scatter(i, 6) - 0.5) * 1.02);
  const kitchenColor = warmth(kit, ROOM - 6, ROOM, ROOM + 6);
  return {
    draw(s, p) {
      door.rotation.y = p.door ? 1.75 : 0;
      hot.material.color.copy(color(s.hot));
      cold.material.color.copy(color(s.cold));
      pump.material.emissive.setScalar(s.power > 0 ? 0.1 : 0);
      for (let i = 0; i < DROPS; i++) drops.put(i, ...at(i / DROPS + s.round * 0.012));
      drops.show();
      const [around, within] = [kitchenColor(s.kitchen), color(s.inside)];
      for (let i = 0; i < AIR + COOL; i++) air.color(i, i < AIR ? around : within);
      air.show();
    },
  };
};
export default world;
