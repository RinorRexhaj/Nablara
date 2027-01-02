import type { SceneMaker } from '@nablara/lab/kit';
import { Balls, type Point, scatter } from '@nablara/scene/pieces';
import { FREEZING, type FridgeParams, type FridgeState, ROOM } from '@nablara/sim/heat-engines';
import {
  type BufferGeometry,
  Color,
  Group,
  type Material,
  Mesh,
  MeshLambertMaterial,
  MeshPhongMaterial,
  Vector3,
} from 'three';
import { pipe } from '../shared/shapes.ts';
import { BEHIND, HIGH as CEILING, room, SIZE } from './room.ts';

/** One scene unit is 50 cm. The front of the fridge is toward +x, and its near side is cut away. */
const UNIT = 0.5;
const [DEEP, WIDE] = [1.25, 1.2];
const [BACK, FRONT] = [-DEEP / 2, DEEP / 2];
/** How high the top of the fridge is. */
const HIGH = 3.6;
const DROPS = 26;

/** The same way with its corners cut in small steps, as the pipes have them. */
function rounded(way: readonly Point[], radius: number): Point[] {
  const mix = (a: Point, b: Point, t: number): Point => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  return way.flatMap((at, i) => {
    const [before, after] = [way[i - 1], way[i + 1]];
    if (!before || !after) return [at];
    const near = (to: Point) =>
      mix(at, to, Math.min(0.5, radius / Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2])));
    const [a, b] = [near(before), near(after)];
    return [0, 0.25, 0.5, 0.75, 1].map((t) => mix(mix(a, at, t), mix(at, b, t), t));
  });
}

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

export type Home = Record<'still' | 'near' | 'far' | 'side' | 'pump' | 'clear' | 'door', BufferGeometry>;

export const world =
  (home: Home | null): SceneMaker<FridgeParams, FridgeState> =>
  (kit) => {
    const wall = new Color('#d9d3c7');
    kit.daylight({
      sun: [3.2, 5.4, 4.6],
      middle: [0, 1.2, 0.8],
      reach: 9.5,
      clear: 16,
      gone: 46,
      map: 2048,
      low: wall,
      high: new Color('#ece8df'),
      shine: 1.7,
      fill: 2.1,
      above: 0xffffff,
      below: 0xb9ad9c,
      soft: 3,
    });
    const place = kit.add(new Group());
    place.scale.setScalar(1 / UNIT);
    const { group, behind } = room();
    place.add(group);
    // Only small things shine. A whole room that does costs a third more time.
    const shiny = () => new MeshPhongMaterial({ vertexColors: true, specular: 0x333333, shininess: 50 });
    const metres = <M extends Material>(shape: BufferGeometry, into: Group, look: M) => {
      const mesh = new Mesh(shape, look);
      mesh.castShadow = mesh.receiveShadow = true;
      into.add(mesh);
      return mesh;
    };
    // The door hangs on the far side.
    const door = new Group();
    door.position.set((FRONT + 0.05) * UNIT, 0, (-WIDE / 2) * UNIT);
    place.add(door);
    // The camera never leaves the room. Something that hangs right before it is left out.
    const { left, right, far: back, near } = SIZE;
    kit.stayWithin(
      [(left + 0.15) / UNIT, 0, (back + 0.35) / UNIT],
      [(right - 0.15) / UNIT, (CEILING - 0.1) / UNIT, (near - 0.15) / UNIT],
      0.42,
    );
    const inFront = () => kit.camera.position.z * UNIT > back + 0.7;
    // From behind the fridge, one looks through the wall there from both sides.
    const inKitchen = () => {
      const { x, z } = kit.camera.position;
      return x * UNIT > (z * UNIT > BEHIND.end ? BEHIND.from : 0.35);
    };
    const beside = () => inKitchen() && (kit.camera.position.x * UNIT > 0 || kit.camera.position.z * UNIT > BEHIND.end);
    const hung: [Mesh, () => boolean][] = behind.map((mesh) => [mesh, inKitchen]);
    let pump: Mesh<BufferGeometry, MeshPhongMaterial> | null = null;
    if (home) {
      const plain = new MeshLambertMaterial({ vertexColors: true });
      metres(home.still, place, plain);
      hung.push([metres(home.near, place, plain), () => kit.camera.position.z * UNIT < near - 0.6]);
      hung.push([metres(home.far, place, plain), inFront]);
      hung.push([metres(home.side, place, plain), beside]);
      metres(home.door, door, shiny());
      pump = metres(home.pump, place, shiny());
      const clear = new Mesh(
        home.clear,
        new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.34, depthWrite: false }),
      );
      clear.renderOrder = 2;
      place.add(clear);
    }

    // The round way: up the hot pipes behind, through a narrow place, down the cold pipes inside, and back to the pump.
    const [out, inside] = [BACK - 0.24, BACK + 0.16];
    const hotWay: Point[] = [
      [-0.3, 0.3, 0],
      [-0.3, 0.36, 0],
      [out, 0.36, 0],
      [out, 0.62, 0],
      ...winding(out, 0.62, 3.05, 7).slice(1),
    ];
    const top = hotWay.at(-1) as Point;
    const coldWay: Point[] = [
      [inside, 3.3, top[2]],
      ...winding(inside, 3.05, 0.75, 7).map(([x, y, z]): Point => [x, y, top[2] < 0 ? z : -z]),
      [inside, 0.62, 0],
      [inside, 0.3, 0],
    ];
    const metal = (shape: BufferGeometry, color?: Color) => {
      const mesh = new Mesh(shape, new MeshPhongMaterial({ color, specular: 0x333333, shininess: 50 }));
      mesh.castShadow = true;
      return kit.add(mesh);
    };
    const hot = metal(pipe(hotWay, 0.035, 0.1));
    const cold = metal(pipe(coldWay, 0.035, 0.1));
    metal(pipe([top, [out, 3.3, top[2]], [inside, 3.3, top[2]]], 0.014, 0.05), new Color('#b87f4f'));
    const way = rounded([...hotWay, [out, 3.3, top[2]], ...coldWay, hotWay[0] as Point], 0.1);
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
    // Beads a little thicker than the pipes, so that one sees them go round.
    const drops = kit.add(new Balls(DROPS, kit.color('ink'), 12));
    // The lamp inside is on while the door is open.
    const glow = kit.shine(0.9, new Color('#fff3cf'), 0.8);
    glow.position.set(0.1, HIGH - 0.16, -0.1);
    const pale = new Color('#e4e2dc');
    /** Pale at the warmth of the room, and soon blue or red. The pipes should be read at a glance. */
    const tint = (coldest: number, hottest: number) => {
      const [blue, red, out] = [kit.color('field'), kit.color('hot'), new Color()];
      return (kelvin: number) => {
        const share = kelvin < ROOM ? (ROOM - kelvin) / (ROOM - coldest) : (kelvin - ROOM) / (hottest - ROOM);
        return out.lerpColors(pale, kelvin < ROOM ? blue : red, Math.min(1, share));
      };
    };
    const color = tint(FREEZING + 6, ROOM + 12);
    const paint = (mesh: typeof hot, kelvin: number) => {
      mesh.material.color.copy(color(kelvin));
      // Its own colour also where no light falls.
      mesh.material.emissive.copy(mesh.material.color).multiplyScalar(0.12);
    };
    kit.label('Pump', [-0.1, 0.02, 0.7], true);

    // The door can be pulled open at its edge.
    const hinge = new Vector3(FRONT + 0.05, 1.9, -WIDE / 2);
    const edge = kit.handle({
      at: new Vector3(),
      reach: 0.42,
      track: { line: [1, 0, 0] },
      set: ({ x }) => ({ door: x - hinge.x > 0.5 ? 1 : 0 }),
    });

    // Cold air falls out of the open door, and spreads over the floor.
    const AIR = 70;
    const air = kit.dots(AIR, 0.045, 'field', { exact: true });
    const spill = (i: number, time: number): Point => {
      const share = (scatter(i, 1) + time * 0.0016) % 1;
      const from = 0.6 + 2.7 * scatter(i, 2);
      const down = Math.min(1, share * 1.9);
      const on = Math.max(0, share - 0.35);
      return [
        FRONT - 0.3 + 0.5 * down + 2.6 * on,
        Math.max(0.06, from * (1 - down * down)),
        (scatter(i, 3) - 0.5) * (1 + 2.4 * on),
      ];
    };
    /** How far the door is open, from 0 to 1. Below 0 nothing was drawn yet. In each picture it moves on by this much. */
    let swing = -1;
    const SWING = 1 / 22;
    return {
      draw(s, p, time) {
        // The door swings for about a third of a second, also while the lab is paused.
        const ajar = swing < 0 || kit.calm ? p.door : swing + Math.min(SWING, Math.max(-SWING, p.door - swing));
        if (ajar !== p.door) kit.redraw();
        swing = ajar;
        door.rotation.y = 1.75 * ajar * ajar * (3 - 2 * ajar);
        const turn = door.rotation.y;
        // From behind, the fridge itself is in the way of the hand. From the front, the door would come straight at the viewer.
        const { x, z } = kit.camera.position;
        edge.reach = x > -0.5 && Math.abs(z) > 0.5 * x ? 0.42 : 0;
        edge.at.copy(hinge).add(new Vector3(Math.sin(turn) * 1.1, 0, Math.cos(turn) * 1.1));
        paint(hot, s.hot);
        paint(cold, s.cold);
        pump?.material.emissive.setScalar(s.power > 0 ? 0.02 : 0);
        for (let i = 0; i < DROPS; i++) drops.put(i, ...at(i / DROPS + s.round * 0.012), 0.054);
        for (const [mesh, seen] of hung) mesh.visible = seen();
        glow.visible = ajar > 0.1 && p.on === 1;
        drops.show();
        air.visible = ajar === 1 && s.inside < ROOM - 1.5;
        if (air.visible) for (let i = 0; i < AIR; i++) air.put(i, ...spill(i, time));
        air.show();
      },
    };
  };
