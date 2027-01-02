import type { Force, Kit, SceneMaker } from '@nablara/lab/kit';
import { Orb } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import {
  righting,
  SHIP,
  type ShipParams,
  type ShipState,
  shipAt,
  stackOf,
  swellAt,
  swellSlope,
} from '@nablara/sim/float';
import { roughness } from '@nablara/sim/sea';
import {
  BackSide,
  BufferAttribute,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  type MeshLambertMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';
import { clearSky, sunlightFrom } from '../air.ts';
import { vessel } from './model.ts';
import { BRIDGE, CLEAR_FROM, CLEAR_TO, CUT, DECK, FLOOR, STERN, waterline } from './shape.ts';
import { ALONG, PACE, SMALL, swellNow, UNIT, WIND } from './size.ts';

/** Late in the afternoon the sun is 15° high, so one sees it over the water. */
const SUN: [number, number, number] = [3.1, 1.27, 3.6];
/** The arrows stand here, m. Cut open, that is just behind the cut. */
const ARROWS = CUT - 4;
/** Scene units of an arrow for each kilogram. Both arrows are as long, because the water carries the whole ship. */
const LONG = 1.25 / 265e6;
/** Cut open, the water is a wall of this many strips, behind the ship. */
const STRIPS = 96;
/** And of so many rows: the light fades quickly at first, and then ever more slowly. */
const ROWS = 14;
/** The lid on the hold has so many places along it, and lies this far above the water, m: more than the small waves are high. */
const [STATIONS, DRY] = [40, 1.8];
const DASHES = 24;
const [WALL_WIDE, WALL_DEEP] = [9, 3.2];

/** An arrow that shows through whatever is in front of it, but a little paler there. Its name stands at its end. */
function through(kit: Kit, name: string): (x: number, y: number, up: 1 | -1, long: number) => void {
  const solid = kit.arrow('push', 0.05);
  const ghost = kit.arrow('push', 0.05);
  ghost.traverse((part) => {
    const { material } = part as Mesh<never, MeshLambertMaterial>;
    if (!material) return;
    // Its white edge would hide the arrow itself.
    if (material.side === BackSide) part.visible = false;
    material.transparent = true;
    material.opacity = 0.8;
    material.depthTest = false;
    part.renderOrder += 6;
  });
  const word = kit.label(name, [0, 0, 0], true);
  return (x, y, up, long) => {
    // The tip is where the force meets the ship.
    const [from, z] = [y - up * long, ARROWS / UNIT];
    const set = (arrow: Force) => arrow.set(x, from, z, 0, up, 0, long);
    set(solid);
    set(ghost);
    word.set(x, from - up * 0.12, z);
  };
}

const world: SceneMaker<ShipParams, ShipState> = (kit) => {
  const haze = kit.color('ground');
  const sky = clearSky(SUN, haze, { whole: true });
  const sunlight = sunlightFrom(SUN);
  kit.daylight({
    sun: SUN,
    high: sky,
    reach: 5.6,
    clear: 40,
    gone: 160,
    exposure: 1.05,
    shine: 4,
    sunlight: sunlight.getHex(),
    fill: 1.7,
    above: 0xc9deff,
    below: 0x3f6a8c,
  });
  const sea = kit.add(
    new Sea({
      unit: UNIT,
      // The wind blows to the right, and so do all waves.
      waves: SMALL,
      roughness: roughness(WIND),
      wind: Math.PI / 2,
      sun: SUN,
      heaven: sky,
      haze,
      // Weaker than the real one: the eye gets used to it, and its road must not turn into one white patch.
      sunlight: sunlight.clone().multiplyScalar(1.15),
      swell: ALONG,
      // Its picture in the water is as long as the ship.
      slim: 0.95,
    }),
  );
  // Drawn after the ship, so that no water is worked out where the ship hides it.
  sea.renderOrder = 1;
  const orb = kit.add(new Orb());
  // It is so bright that eye and film see it nearly white.
  const face = sunlight.clone().lerp(new Color(0xffffff), 0.6);
  const toOrb = new Vector3(...SUN).normalize();
  const { whole, load, section } = vessel();
  whole.scale.setScalar(1 / UNIT);
  const ship = kit.add(new Group().add(whole));

  // No water is in the hold, although one can look into it. An invisible lid lies on it, drawn after the ship and before the sea. So the sea
  // is hidden there, and what is in the hold stays.
  const lid = kit.add(
    new Mesh(new PlaneGeometry(1, 1, 1, STATIONS), new MeshBasicMaterial({ colorWrite: false, side: DoubleSide })),
  );
  lid.renderOrder = 0.5;
  lid.frustumCulled = false;

  // Cut open, the water is cut too, and its edge is the solver's wave alone.
  const sheet = new PlaneGeometry(2 * WALL_WIDE, 1, STRIPS, ROWS);
  const edge = sheet.attributes.position as BufferAttribute;
  const [lit, dim] = [new Color('#2f7390'), new Color('#04182a')];
  // Shafts of light lean away from the sun, and get lost on the way down.
  const shafts = (x: number) =>
    0.5 + 0.22 * Math.sin(2.1 * x) + 0.16 * Math.sin(5.3 * x + 1) + 0.12 * Math.sin(9.7 * x + 2.4);
  const wet = (n: number) => {
    const [i, deep] = [n % (STRIPS + 1), Math.floor(n / (STRIPS + 1)) / ROWS];
    const x = (i / STRIPS - 0.5) * 2 * WALL_WIDE;
    const left = Math.exp(-3.2 * deep ** 1.5);
    return dim.clone().lerp(lit, left * (0.72 + 0.5 * shafts(x + 1.4 * deep * WALL_DEEP) * (1 - 0.4 * deep)));
  };
  sheet.setAttribute(
    'color',
    new BufferAttribute(new Float32Array([...Array(edge.count).keys()].flatMap((n) => wet(n).toArray())), 3),
  );
  const wall = kit.add(new Mesh(sheet, new MeshBasicMaterial({ vertexColors: true })));
  wall.position.z = (STERN - 20) / UNIT;
  wall.frustumCulled = false;
  const rim = kit.curve(STRIPS, 'lit', 2);

  const line = new Float32Array(3 * (STRIPS + 1));

  const [down, up] = [through(kit, 'Weight'), through(kit, 'Push of the water')];
  // Two upright dashed lines, one through each arrow. When the ship leans, one sees that they are not the same any more.
  const plumb = kit.moving(2 * DASHES, 'push');
  plumb.material.depthTest = false;
  plumb.renderOrder = 9;
  const dash = (x: number, from: number, to: number) => {
    for (let i = 0; i < DASHES; i++) {
      const y = (n: number) => from + ((to - from) * n) / DASHES;
      plumb.line(x, y(i), ARROWS / UNIT, x, y(i + 0.55), ARROWS / UNIT);
    }
  };
  const corners = Array.from({ length: 12 }, () => new Vector3());
  return {
    draw(s, p, time) {
      const { draught, middle, steady, mass } = shipAt(p);
      load.show(p.boxes, p.top);
      const { camera } = kit;
      const open = kit.view === 1 && camera.type === 'OrthographicCamera';
      sea.visible = lid.visible = orb.visible = !open;
      orb.show(camera.position, toOrb, face, (14 * Math.PI) / 180, 0.9);
      wall.visible = rim.visible = section.visible = open;
      const near = open ? camera.position.z - CUT / UNIT : 0.05;
      if (camera.near !== near) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }

      // It rides on the wave: the water in the middle of its width always reaches as high up its hull. It leans about that place.
      const [sin, cos] = [Math.sin(s.lean), Math.cos(s.lean)];
      const heave = swellAt(0, p.waves, s.wave);
      whole.rotation.z = -s.lean;
      whole.position.set((-draught * sin) / UNIT, (heave - draught * cos) / UNIT, 0);

      const clock = kit.calm ? 0 : time / PACE;
      sea.flow(clock);
      sea.swell(...swellNow(p.waves, s.wave));
      const water = (x: number) => swellAt(x, p.waves, s.wave) - heave;
      const holds = lid.geometry.attributes.position as BufferAttribute;
      for (let i = 0; i <= STATIONS; i++) {
        const z = CLEAR_FROM + ((CLEAR_TO - CLEAR_FROM) * i) / STATIONS;
        for (const [n, x] of waterline(z, s.lean, draught, water).entries())
          holds.setXYZ(2 * i + n, x / UNIT, (heave + water(x) + DRY) / UNIT, z / UNIT);
      }
      holds.needsUpdate = true;
      // Its picture in the water: one sheet along it, and one across at the bridge.
      const top = (y: number) => (heave + y - draught) / UNIT;
      // It begins a little under the water, so that no light comes through at the hull.
      const foot = (heave - 6) / UNIT;
      const lay = (n: number, [ax, az]: [number, number], [bx, bz]: [number, number], high: number) => {
        for (const [i, [x, y, z]] of (
          [
            [ax, foot, az],
            [bx, foot, bz],
            [ax, high, az],
          ] as const
        ).entries())
          corners[n + i]?.set(x, y, z);
      };
      lay(0, [0, STERN / UNIT], [0, 192 / UNIT], top(DECK));
      lay(3, [0, (STERN + 12) / UNIT], [0, 150 / UNIT], top(Math.max(DECK, FLOOR + stackOf(p.boxes))));
      lay(6, [-26 / UNIT, BRIDGE / UNIT], [26 / UNIT, BRIDGE / UNIT], top(63));
      lay(9, [0, (BRIDGE - 7) / UNIT], [0, (BRIDGE + 7) / UNIT], top(63));
      sea.mirror(corners, [-0.3, -0.4, -0.6, -0.6], ship.position, 5.4);

      if (open) {
        for (let i = 0; i <= STRIPS; i++) {
          const x = edge.getX(i);
          const y = swellAt(x * UNIT, p.waves, s.wave) / UNIT;
          for (let row = 0; row <= ROWS; row++)
            edge.setXY(i + row * (STRIPS + 1), x, y - (y + WALL_DEEP) * (row / ROWS) ** 1.5);
          line.set([x, y, wall.position.z + 0.02], 3 * i);
        }
        rim.through(line);
      }
      edge.needsUpdate = open;

      // The weight pulls at the middle of the mass. The water pushes at the middle of the hull that is under water, and how far beside the
      // weight that is comes from the solver.
      const lean = s.lean - swellSlope(p.waves, s.wave);
      const gx = (middle - draught) * sin;
      const gy = heave + (middle - draught) * cos;
      const below = SHIP.wide ** 2 / (12 * draught);
      const [bx, by] = [below * Math.tan(lean), draught / 2 + (below / 2) * Math.tan(lean) ** 2];
      const long = mass * LONG;
      const pushed = [
        (gx + righting(lean, { draught, steady })) / UNIT,
        (heave + (by - draught) * cos - bx * sin) / UNIT,
      ] as const;
      down(gx / UNIT, gy / UNIT, -1, long);
      up(...pushed, 1, long);
      plumb.wipe();
      dash(gx / UNIT, gy / UNIT, pushed[1] - long);
      dash(pushed[0], pushed[1], gy / UNIT + long);
      plumb.show();
    },
  };
};
export default world;
