import type { SceneMaker } from '@nablara/lab/kit';
import { type ElectronParams, type ElectronState, MOST } from '@nablara/sim/slits';
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Mesh, MeshLambertMaterial } from 'three';

/** The gun is at the left, and the screen stands at x = SCREEN. */
const [GUN, WALL, SCREEN] = [-2.55, -0.75, 1.75];
const [HALF_Z, HALF_Y] = [1.75, 0.95];
const BARS = 70;

const world: SceneMaker<ElectronParams, ElectronState> = (kit) => {
  kit.light([2, 4, 4]);
  kit.solid(
    {
      soft: [
        new CylinderGeometry(0.2, 0.2, 0.55, 28).rotateZ(Math.PI / 2).translate(GUN, 0, 0),
        new CylinderGeometry(0.1, 0.18, 0.3, 28).rotateZ(-Math.PI / 2).translate(GUN + 0.42, 0, 0),
      ],
      line: [
        new BoxGeometry(0.05, 1.5, 0.92).translate(WALL, 0, -0.62),
        new BoxGeometry(0.05, 1.5, 0.92).translate(WALL, 0, 0.62),
        new BoxGeometry(0.05, 1.5, 0.12).translate(WALL, 0, 0),
        new BoxGeometry(0.05, 0.4, 2.16).translate(WALL, 0.6, 0),
        new BoxGeometry(0.05, 0.4, 2.16).translate(WALL, -0.6, 0),
      ],
    },
    { edge: null },
  );
  const plug = kit.solid({ shade: [new BoxGeometry(0.07, 0.84, 0.12).translate(WALL, 0, 0.11)] }, { edge: null });
  const glass = new Mesh(
    new BoxGeometry(0.02, 2 * HALF_Y + 0.1, 2 * HALF_Z + 0.1).translate(SCREEN - 0.02, 0, 0),
    new MeshLambertMaterial({ color: kit.color('body'), transparent: true, opacity: 0.85 }),
  );
  kit.add(glass);
  const frame = (y: number, z: number, high: number, wide: number) =>
    new BoxGeometry(0.06, high, wide).translate(SCREEN, y, z);
  kit.solid(
    {
      line: [
        frame(HALF_Y + 0.07, 0, 0.04, 2 * HALF_Z + 0.18),
        frame(-HALF_Y - 0.07, 0, 0.04, 2 * HALF_Z + 0.18),
        frame(0, HALF_Z + 0.07, 2 * HALF_Y + 0.18, 0.04),
        frame(0, -HALF_Z - 0.07, 2 * HALF_Y + 0.18, 0.04),
      ],
    },
    { edge: null },
  );
  const lamp = kit.solid({ soft: [new ConeGeometry(0.12, 0.22, 20).translate(WALL + 0.35, 0.95, 0)] }, { edge: null });
  const beam = new Mesh(
    new ConeGeometry(0.42, 1.0, 28, 1, true).translate(WALL + 0.35, 0.36, 0),
    new MeshLambertMaterial({
      color: kit.color('glow'),
      emissive: kit.color('glow'),
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    }),
  );
  kit.add(beam);
  const hits = kit.dots(MOST, 0.045, 'glow');
  const fresh = kit.shine(0.3, kit.color('glow'), 0);
  const seen = kit.shine(0.4, new Color(1, 1, 1), 0);
  const bars = kit.curve(BARS * 2 + 2, 'ink', 2);
  const counts = new Float64Array(BARS);
  const wave = kit.moving(90, 'line', 0.75);
  return {
    draw(s, p, time) {
      plug.visible = p.open < 2;
      lamp.visible = beam.visible = p.watch > 0;
      counts.fill(0);
      for (let i = 0; i < s.count; i++) {
        const [across, up] = [s.hits[i * 2] ?? 0, s.hits[i * 2 + 1] ?? 0];
        hits.put(i, SCREEN, up * HALF_Y, across * HALF_Z);
        const bin = Math.min(BARS - 1, Math.floor(((across + 1) / 2) * BARS));
        counts[bin] = (counts[bin] ?? 0) + 1;
      }
      hits.show(s.count);
      const last = s.count - 1;
      const flash = Math.exp(-(1 / p.rate - Math.min(1 / p.rate, Math.max(0, s.next))) * 8);
      fresh.visible = last >= 0;
      if (fresh.visible) {
        fresh.position.set(SCREEN + 0.02, (s.hits[last * 2 + 1] ?? 0) * HALF_Y, (s.hits[last * 2] ?? 0) * HALF_Z);
        fresh.material.opacity = flash;
      }
      seen.visible = p.watch > 0 && last >= 0;
      if (seen.visible) {
        // Which slit: chance decided that too, and here the last digits of its hit tell.
        const side = p.open > 1 && ((s.hits[last * 2 + 1] ?? 0) * 1000) % 1 > 0 ? 1 : -1;
        seen.position.set(WALL + 0.08, 0, side * 0.11);
        seen.material.opacity = flash;
      }
      // How many hits there are across the screen, drawn above it.
      const most = Math.max(12, ...counts);
      const way: number[] = [];
      for (let i = 0; i < BARS; i++) {
        const y = HALF_Y + 0.16 + (0.5 * (counts[i] ?? 0)) / most;
        way.push(SCREEN, y, ((i / BARS) * 2 - 1) * HALF_Z, SCREEN, y, (((i + 1) / BARS) * 2 - 1) * HALF_Z);
      }
      bars.through(way);
      // Its wave, as circles that spread from each open slit. Nobody can see it.
      wave.wipe();
      if (!p.watch)
        for (const z of p.open > 1 ? [-0.11, 0.11] : [-0.11])
          for (let ring = 0; ring < 4; ring++) {
            const r = 0.25 + ((time * 0.35 + ring * 0.55) % 2.2);
            for (let i = 0; i < 10; i++) {
              const [a, b] = [-0.62 + i * 0.124, -0.62 + (i + 1) * 0.124];
              wave.line(WALL + r * Math.cos(a), 0, z + r * Math.sin(a), WALL + r * Math.cos(b), 0, z + r * Math.sin(b));
            }
          }
      wave.show();
    },
  };
};
export default world;
