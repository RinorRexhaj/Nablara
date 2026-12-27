import type { SceneMaker } from '@nablara/lab/kit';
import { ATOMS, energy, FALLS, LAST, type LampParams, type LampState, wavelength } from '@nablara/sim/atoms';
import { pure } from '@nablara/sim/colour';
import { BoxGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Mesh, MeshBasicMaterial } from 'three';

const [LOW, HIGH] = [-1.45, 1.5];
/** Where a level is drawn: its height is its energy. */
const rung = (n: number) => LOW + ((HIGH - LOW) * energy(n)) / energy(LAST);
const LADDER = { x: -0.55, wide: 2.1 };
const TUBE = -2.75;
const SCREEN = { x: 2.55, z: -0.5, wide: 1.9, high: 1.7 };
/** Where a wavelength lands on the screen: violet on the left, red on the right. */
const lands = (nm: number) => SCREEN.x + ((nm - 550) / 320) * SCREEN.wide;

const world: SceneMaker<LampParams, LampState> = (kit) => {
  kit.outdoors(-1.95, 6, { share: 0.26, light: [2, 5, 5] });
  // The tube, with a metal cap at each end.
  const glass = new Mesh(
    new CapsuleGeometry(0.16, 2.6, 8, 24),
    new MeshBasicMaterial({ color: kit.color('field'), transparent: true, opacity: 0.25, depthWrite: false }),
  );
  glass.position.set(TUBE, 0, 0);
  const inside = new Mesh(new CapsuleGeometry(0.075, 2.5, 6, 18), new MeshBasicMaterial({ color: 0x000000 }));
  inside.position.copy(glass.position);
  kit.add(inside, glass);
  kit.solid({
    soft: [-1.5, 1.5].map((y) => new CylinderGeometry(0.2, 0.2, 0.26, 24).translate(TUBE, y, 0)),
    line: [new BoxGeometry(0.9, 0.2, 0.7).translate(TUBE, -1.85, 0)],
    shade: [
      new BoxGeometry(SCREEN.wide + 0.24, SCREEN.high + 0.2, 0.06).translate(SCREEN.x, 0.35, SCREEN.z - 0.05),
      new BoxGeometry(0.1, 1.6, 0.06).translate(SCREEN.x, -1.2, SCREEN.z - 0.05),
    ],
  });
  kit.solid(
    { field: [new CylinderGeometry(0.24, 0.24, 0.6, 3).rotateY(Math.PI / 6).translate(1.05, 0.35, -0.75)] },
    { edge: 'ink' },
  );
  kit.solid({ body: [new ConeGeometry(0.3, 1.6, 20).translate(1.05, -1.1, -0.75)] }, { edge: null });
  const glow = kit.shine(3.6, new Color(1, 1, 1), 0);
  glow.position.set(TUBE, 0, 0.1);
  glow.scale.set(1.9, 5.2, 1);
  // The ladder.
  const levels = Array.from({ length: LAST }, (_, i) => i + 1);
  kit.lines(
    levels.flatMap((n) => [
      [LADDER.x - LADDER.wide / 2, rung(n), 0] as const,
      [LADDER.x + LADDER.wide / 2, rung(n), 0] as const,
    ]),
    'field',
  );
  for (const [n, name] of [
    [1, 'Lowest level'],
    [2, 'Second level'],
    [3, 'Third'],
  ] as const)
    kit.label(name, [LADDER.x - LADDER.wide / 2 + 0.32, rung(n) - 0.17, 0]);
  const atoms = kit.dots(ATOMS, 0.062, 'ink');
  const falls = kit.moving(ATOMS * 8, 'soft');
  const colors = FALLS.map(([from, to]) => {
    const nm = wavelength(from, to);
    return nm > 400 && nm < 700 ? new Color(...pure(nm)) : null;
  });
  const dull = kit.color('soft').multiplyScalar(0.75);
  // The lines on the screen, and the light from the prism to each of them.
  const lines = FALLS.map(([from, to], k) => {
    const color = colors[k];
    if (!color) return null;
    const mark = new Mesh(
      new BoxGeometry(0.035, SCREEN.high, 0.01),
      new MeshBasicMaterial({ color, transparent: true, opacity: 0 }),
    );
    mark.position.set(lands(wavelength(from, to)), 0.35, SCREEN.z);
    return kit.add(mark);
  });
  const rays = kit.moving(8, 'ink');
  const [mix, dark] = [new Color(), kit.color('shade')];
  const place = (i: number) => LADDER.x + (((i * 0.618) % 1) - 0.5) * (LADDER.wide - 0.12);
  return {
    draw(s, _, time) {
      for (let i = 0; i < ATOMS; i++) atoms.put(i, place(i), rung(s.level[i] ?? 1) + 0.035, 0);
      atoms.show(ATOMS);
      falls.wipe();
      for (let i = 0; i < ATOMS; i++) {
        const age = (time - (s.when[i] ?? -1)) / 5e-9;
        const k = s.last[i] ?? -1;
        const fall = FALLS[k];
        if (!fall || age < 0 || age > 1 || (s.when[i] ?? -1) < 0) continue;
        const color = colors[k];
        const [top, low] = [rung(fall[0]), rung(fall[1])];
        const paint = (color ?? dull).clone().lerp(dark, age);
        if (color) falls.line(place(i), top, 0.01, place(i), low, 0.01, paint);
        else
          for (let d = 0; d < 7; d++)
            falls.line(
              place(i),
              top + ((low - top) * d) / 7,
              0.01,
              place(i),
              top + ((low - top) * (d + 0.5)) / 7,
              0.01,
              paint,
            );
      }
      falls.show();
      // The tube shines in the sum of its colours. The rates are per second, summed over all atoms.
      mix.setRGB(0, 0, 0);
      rays.wipe();
      for (const [k, mark] of lines.entries()) {
        const color = colors[k];
        if (!mark || !color) continue;
        const much = Math.min(1, ((s.glow[k] ?? 0) / 9e7) ** 0.45);
        mark.material.opacity = much;
        mix.add(color.clone().multiplyScalar(((s.glow[k] ?? 0) / 5e7) ** 0.7));
        if (much < 0.03) continue;
        rays.line(1.1, 0.35, -0.7, mark.position.x, 0.35, SCREEN.z + 0.02, dark.clone().lerp(color, much));
      }
      const most = Math.max(mix.r, mix.g, mix.b);
      const bright = Math.min(1, most);
      if (most > 0) mix.multiplyScalar(1 / most);
      if (bright > 0.03) rays.line(TUBE + 0.2, 0.35, -0.1, 1, 0.35, -0.72, dark.clone().lerp(mix, 0.7 * bright));
      rays.show();
      glow.material.color.copy(mix);
      glow.material.opacity = 0.85 * bright;
      inside.material.color.copy(dark).lerp(mix.lerp(new Color(1, 1, 1), 0.25), bright);
    },
  };
};
export default world;
