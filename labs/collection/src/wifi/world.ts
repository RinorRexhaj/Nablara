import type { SceneMaker } from '@nablara/lab/kit';
import type { Plants } from '@nablara/scene/land';
import { type Heaven, Sheet } from '@nablara/scene/pieces';
import { ENOUGH, FLAT, type HomeParams, type HomeState, MAP, ROOMS, signalAt, WALLS } from '@nablara/sim/radio';
import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from 'three';
import { Heavens } from '../shared/heavens.ts';
import { painted } from '../shared/shapes.ts';
import { Flat, tops } from './flat.ts';
import { House } from './house.ts';
import { town } from './town.ts';

/** One scene unit is 1.4 m. */
const UNIT = 1.4;
const m = (v: number) => v / UNIT;
/** The router stands at one height, just above the walls where they are cut, m. */
const STANDS = 0.84;
/** The rings: how far apart, how fast they go, m and m/s, and how many pieces each has. */
const [APART, FAST, ROUND, STEPS] = [0.8, 1.2, 120, 64];
const FAR = Math.hypot(2 * FLAT.x, 2 * FLAT.z);
/** The signal is worked out more often for the picture than for the goals. */
const FINE = 3;
/** The sky opposite the sunset. */
const NIGHTFALL = new Color('#34568f');
/** Nothing of a signal is left at this, and all of it at the other, dBm. */
const shareOf = (here: number) => Math.min(1, Math.max(0, (here + 85) / 60));

export const world =
  (furniture: BufferGeometry | null, trees: Plants | null): SceneMaker<HomeParams, HomeState> =>
  (kit) => {
    // The Sun has just gone down behind the town.
    const heavens = new Heavens();
    const sun = new Vector3(-0.45, 0, -1).normalize();
    heavens.at(sun.setY(-0.035).normalize(), new Vector3(0, -1, 0), 0);
    const dusk = new Color('#8f7688');
    /** Deeper colours than the eye sees after a whole day of light, as on a photograph. Over the roofs lies haze. */
    const evening: Heaven = (high, round) => {
      const color = heavens.heaven(high, round);
      const { r, g, b } = color;
      const grey = (r + g + b) / 3;
      const deep = (v: number) => Math.max(0, grey + (v - grey) * 1.65);
      // Away from the Sun the sky is a clear blue.
      const away = 0.5 - 0.5 * (Math.cos(round) * sun.x + Math.sin(round) * sun.z);
      return color
        .setRGB(deep(r), deep(g), deep(b))
        .lerp(NIGHTFALL, 0.75 * away * Math.min(1, high / 0.3))
        .lerp(dusk, 0.8 * Math.exp(-high / 0.022));
    };
    kit.daylight({
      sun: [-3, 6, 3.2],
      reach: 5.4,
      clear: 20,
      gone: 84,
      map: 2048,
      low: dusk,
      high: evening,
      shine: 1.15,
      sunlight: 0xfff1dc,
      fill: 2,
      above: 0xe2e6f0,
      below: 0x6c655c,
      soft: 6,
    });
    const place = kit.add(new Group());
    place.scale.setScalar(1 / UNIT);
    const flat = new Flat();
    // From lower down, one would see nothing of the rooms.
    kit.stayAbove((x, z) => 0.17 * Math.hypot(x, z));
    const house = new House();
    place.add(flat, house, town(trees));
    if (furniture) {
      const mesh = new Mesh(furniture, new MeshLambertMaterial({ vertexColors: true }));
      mesh.castShadow = mesh.receiveShadow = true;
      place.add(mesh);
    }
    const top = tops(furniture);

    const [wide, deep] = [MAP.columns * FINE, MAP.rows * FINE];
    const map = new Sheet(wide, deep, m(2 * FLAT.x), m(2 * FLAT.z));
    const shares = new Float32Array(wide * deep);
    map.material.depthWrite = false;
    map.rotation.x = -Math.PI / 2;
    map.position.y = 0.004;
    kit.add(map);
    const shades = kit.range('ground', 'field');
    const weak = kit.dots(MAP.columns * MAP.rows, 0.13, 'hot', { exact: true });
    const rings = kit.strokes(Math.ceil(FAR / APART) * ROUND, new Color('#dbe8ff'), 1.5, false, true);

    const router = kit.add(new Group());
    const body = new Mesh(
      painted([
        ['#2a2d31', [new BoxGeometry(0.34, 0.05, 0.22).translate(0, 0.035, 0)]],
        ['#3a3e43', [new BoxGeometry(0.3, 0.012, 0.18).translate(0, 0.065, 0)]],
        ['#1b1d20', [-0.14, 0, 0.14].map((x) => new CylinderGeometry(0.011, 0.014, 0.3, 10).translate(x, 0.2, -0.1))],
        ['#e9e8e2', [-0.08, -0.04, 0].map((x) => new BoxGeometry(0.014, 0.008, 0.004).translate(x, 0.04, 0.111))],
        ['#b08f66', [new CylinderGeometry(0.24, 0.24, 0.022, 28).translate(0, -0.002, 0)]],
      ]),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    // A slim stand that begins on whatever is below.
    const stand = new Mesh(
      painted([['#33373c', [new CylinderGeometry(0.018, 0.018, 1, 12).translate(0, -0.5, 0)]]]),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    const foot = new Mesh(new CylinderGeometry(0.15, 0.16, 0.02, 24), new MeshLambertMaterial({ color: '#33373c' }));
    router.add(body, stand, foot);
    router.scale.setScalar(1 / UNIT);
    router.traverse((part) => {
      part.castShadow = true;
    });
    const glow = kit.shine(0.75, kit.color('field'), 0.7);
    const hand = kit.handle({
      at: new Vector3(),
      reach: 0.3,
      track: { plane: [0, 1, 0] },
      set: ({ x, z }) => ({ x: x * UNIT, z: z * UNIT }),
    });
    for (const { name, from, to } of ROOMS)
      kit.label(name, [m((from[0] + to[0]) / 2), 0.66, m((from[1] + to[1]) / 2) + (name === 'Living room' ? 0.35 : 0)]);

    /** How strong each ring is: for each turn, outward in steps. 0 outside the flat. */
    const strong = new Float32Array(ROUND * (STEPS + 1));
    const turns = Array.from({ length: ROUND + 1 }, (_, i) => {
      const turn = (2 * Math.PI * i) / ROUND;
      return [Math.cos(turn), Math.sin(turn)] as const;
    });
    const eye = new Vector3();
    let shown = '';
    return {
      draw(s, p, time) {
        // On a phone, the numbers and the buttons cover more of the picture.
        kit.standBack(kit.room.wide < 520 ? 1.22 : 1, 1);
        house.look(kit.camera.getWorldDirection(eye).y * -1);
        const now = `${p.x} ${p.z} ${p.walls}`;
        if (now !== shown) {
          shown = now;
          router.position.set(m(p.x), m(STANDS), m(p.z));
          // On a wall the router lies on the cut, and needs no stand.
          const walled = WALLS.some(
            ([ax, az, bx, bz]) => p.x > ax - 0.15 && p.x < bx + 0.15 && p.z > az - 0.15 && p.z < bz + 0.15,
          );
          stand.visible = foot.visible = !walled;
          const below = Math.min(STANDS - 0.03, top(p.x, p.z));
          stand.scale.y = STANDS - below;
          foot.position.y = below - STANDS + 0.01;
          glow.position.set(m(p.x), m(STANDS + 0.1), m(p.z));
          hand.at.set(m(p.x), m(STANDS + 0.06), m(p.z));
          flat.show(p.walls);
          for (let j = 0, k = 0; j < deep; j++)
            for (let i = 0; i < wide; i++, k++) {
              const [x, z] = [((i + 0.5) / wide - 0.5) * 2 * FLAT.x, (0.5 - (j + 0.5) / deep) * 2 * FLAT.z];
              shares[k] = shareOf(signalAt(x, z, p));
            }
          // Each spot takes some of its neighbours, so that the edges behind the walls aren't stairs.
          map.show((i, j) => {
            let sum = 0;
            for (let b = -1; b <= 1; b++)
              for (let a = -1; a <= 1; a++) {
                const [u, v] = [Math.min(wide - 1, Math.max(0, i + a)), Math.min(deep - 1, Math.max(0, j + b))];
                sum += shares[v * wide + u] as number;
              }
            return [shades(Math.max(0.03, sum / 9)), 0.64];
          });
          let n = 0;
          for (let j = 0; j < MAP.rows; j += 2)
            for (let i = 0; i < MAP.columns; i += 2) {
              if ((s.signal[j * MAP.columns + i] ?? 0) >= ENOUGH) continue;
              const [x, z] = [((i + 0.5) / MAP.columns - 0.5) * 2 * FLAT.x, ((j + 0.5) / MAP.rows - 0.5) * 2 * FLAT.z];
              weak.put(n++, m(x), m(top(x, z)) + 0.03, m(z));
            }
          weak.show(n);
          for (let i = 0; i < ROUND; i++)
            for (let k = 0; k <= STEPS; k++) {
              const r = (FAR * k) / STEPS;
              const [x, z] = [p.x + r * (turns[i]?.[0] ?? 0), p.z + r * (turns[i]?.[1] ?? 0)];
              const inside = Math.abs(x) < FLAT.x && Math.abs(z) < FLAT.z;
              strong[i * (STEPS + 1) + k] = inside ? shareOf(signalAt(x, z, p)) : 0;
            }
          kit.shading = true;
        }
        // The rings always fill the flat, so they also show while nothing moves.
        rings.wipe();
        const y = m(STANDS + 0.12);
        for (let r = ((time * FAST) % APART) + 0.25; r < FAR; r += APART)
          for (let i = 0; i < ROUND; i++) {
            const here = strong[i * (STEPS + 1) + Math.min(STEPS, Math.round((r / FAR) * STEPS))] as number;
            if (here < 0.03) continue;
            const [[ax, az], [bx, bz]] = [turns[i], turns[i + 1]] as [
              readonly [number, number],
              readonly [number, number],
            ];
            rings.line(m(p.x + r * ax), y, m(p.z + r * az), m(p.x + r * bx), y, m(p.z + r * bz), here ** 1.5 * 0.85);
          }
        rings.done();
      },
    };
  };
