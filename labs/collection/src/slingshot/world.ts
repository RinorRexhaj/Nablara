import type { SceneMaker } from '@nablara/lab/kit';
import { solid } from '@nablara/scene/pieces';
import { type PolesParams, PolesSolver, type PolesState, THEN } from '@nablara/sim/slingshot';
import { Color, ConeGeometry, CylinderGeometry, Group, SphereGeometry } from 'three';

const R = 7.1492e7;
/** Left, the pass: one radius of Jupiter in scene units, and where it stands. */
const [CLOSE, LEFT] = [0.086, -1.4];
/** Right, the solar system: Jupiter's round has this radius. */
const [ROUND, RIGHT] = [1.02, 1.93];
const MODEL = ROUND / THEN.far;
const AU = 1.495979e11;
/** Distances of three of its large moons in radii of Jupiter. */
const MOONS = [5.9, 9.39, 14.97];
/** The way is drawn as far as this from the Sun. */
const EDGE = 1.55;

const world: SceneMaker<PolesParams, PolesState> = (kit) => {
  kit.stars(900);
  kit.light([4, 1.2, 2.5]);
  // Seen with north up. Away from the Sun is left, and Jupiter goes toward the viewer.
  const bands = [
    [-1, '#6f6a63'],
    [-0.62, '#8f877a'],
    [-0.36, '#c3b8a4'],
    [-0.2, '#8d7560'],
    [-0.06, '#ded5c2'],
    [0.1, '#8d7560'],
    [0.26, '#c3b8a4'],
    [0.45, '#a39a8b'],
    [0.7, '#7b766e'],
  ] as const;
  const planet = solid(
    bands.map(([from, color], i) => {
      const to = bands[i + 1]?.[0] ?? 1;
      const [a, b] = [Math.acos(to), Math.acos(from)];
      return [
        new Color(color),
        [new SphereGeometry(CLOSE, 48, 6, 0, 2 * Math.PI, a, b - a).scale(1, 0.935, 1)],
      ] as const;
    }),
    null,
  );
  planet.position.x = LEFT;
  kit.add(planet);
  const ring = (x: number, radius: number, pieces = 96) =>
    Array.from({ length: pieces * 2 }, (_, i) => {
      const turn = (Math.ceil(i / 2) * 2 * Math.PI) / pieces;
      return [x + radius * Math.cos(turn), 0, radius * Math.sin(turn)] as const;
    });
  for (const far of MOONS) kit.lines(ring(LEFT, far * CLOSE), 'line');
  // The Sun with the rounds of Earth and Jupiter.
  const gold = new Color('#ffd27a');
  const sun = kit.ball(0.055, gold, { lit: false });
  sun.position.x = RIGHT;
  kit.shine(0.7, gold, 0.75).position.set(RIGHT, 0, 0);
  kit.lines(ring(RIGHT, AU * MODEL), 'line');
  kit.lines(ring(RIGHT, ROUND), 'line');
  kit.lines(
    [
      [RIGHT, 0.09, 0],
      [RIGHT, 0.26, 0],
      [RIGHT, -0.09, 0],
      [RIGHT, -0.26, 0],
    ],
    'soft',
  );
  const small = kit.ball(0.034, new Color('#c3b8a4'));
  small.position.x = RIGHT - ROUND;
  kit.label('Sun', [RIGHT + 0.17, -0.12, 0]);
  kit.label('Jupiter', [LEFT, -0.24, 0]);
  // A dish that looks back to Earth, a box behind it, and a long boom.
  const craft = new Group();
  const body = kit.solid(
    {
      soft: [new ConeGeometry(0.075, 0.03, 24, 1, true).rotateZ(Math.PI / 2).translate(0.02, 0, 0)],
      lit: [new CylinderGeometry(0.04, 0.04, 0.05, 6).rotateZ(Math.PI / 2).translate(-0.02, 0, 0)],
      ink: [new CylinderGeometry(0.005, 0.005, 0.24, 6).translate(-0.02, 0.12, 0)],
    },
    { edge: null },
  );
  craft.add(body);
  kit.add(craft);
  const flown = kit.path('plus', { spacing: 0.012 });
  const way = kit.curve(240, 'plus', 2.5);
  const traveller = kit.dots(1, 0.17, 'plus');
  const place = (at: readonly number[], x: number, scale: number) =>
    [x - (at[0] ?? 0) * scale, (at[2] ?? 0) * scale, (at[1] ?? 0) * scale] as const;
  const near = CLOSE / R;
  const points: number[] = [];
  let drawn = '';
  return {
    begin: () => flown.restart(),
    step: (s) => {
      if (!s.past) flown.grow(...place(s.at, LEFT, near));
    },
    draw(s, p) {
      const here = place(s.at, LEFT, near);
      craft.position.set(...here);
      craft.visible = !s.hit && !s.past;
      flown.reach(...here);
      // The way around the Sun from Jupiter on. It only depends on where the probe passes.
      const now = `${p.north} ${p.ahead}`;
      if (now !== drawn) {
        drawn = now;
        const { toward, onward, near: closest, stretch } = PolesSolver.way(s.at, s.going);
        const wide = closest * (1 + stretch);
        const from = Math.atan2(onward[0], toward[0]);
        points.length = 0;
        for (let i = 0; i <= 239; i++) {
          // Points lie closer where the way bends sharply, near the Sun.
          const t = i / 239;
          const angle = from + 2 * Math.PI * t;
          const r = wide / (1 + stretch * Math.cos(angle));
          if (r < 0 || r * MODEL > EDGE) break;
          const [c, z] = [r * Math.cos(angle), r * Math.sin(angle)];
          points.push(
            ...place(
              [0, 1, 2].map((k) => (toward[k] ?? 0) * c + (onward[k] ?? 0) * z),
              RIGHT,
              MODEL,
            ),
          );
        }
        way.through(points);
      }
      way.visible = !s.hit;
      const there = place(s.place, RIGHT, MODEL);
      traveller.put(0, ...there);
      traveller.show(s.hit || s.burnt || Math.hypot(...s.place) * MODEL > EDGE ? 0 : 1);
    },
  };
};
export default world;
