import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet } from '@nablara/scene/pieces';
import { pure, sunSeen } from '@nablara/sim/colour';
import { scattered, straight, TANK, type TankParams, type TankState } from '@nablara/sim/sky';
import { BoxGeometry, Color, CylinderGeometry, Mesh, MeshLambertMaterial } from 'three';

/** One scene unit is 20 cm. The light goes from left to right. */
const UNIT = 0.2;
const LONG = TANK.long / UNIT;
const HALF = TANK.half / UNIT;

const idea: SceneMaker<TankParams, TankState> = (kit) => {
  kit.light([-2, 4, 4]);
  // It is dark behind the tank, or you wouldn't see its faint light.
  const wall = kit.solid({ ink: [new BoxGeometry(LONG + 0.9, 2.9, 0.06).translate(0.1, 0, -1.25)] }, { edge: null });
  wall.material.transparent = true;
  kit.solid(
    {
      ink: [new BoxGeometry(LONG + 0.9, 0.06, 2.4).translate(0.1, -0.98, -0.05)],
      body: [new BoxGeometry(0.5, 0.62, 0.62).translate(-LONG / 2 - 0.42, 0, 0)],
      soft: [new CylinderGeometry(0.27, 0.27, 0.1, 32).rotateZ(Math.PI / 2).translate(-LONG / 2 - 0.13, 0, 0)],
    },
    { edge: null },
  );
  const water = new Mesh(
    new BoxGeometry(LONG, 2 * HALF, 2 * HALF),
    new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity: 0.12, depthWrite: false }),
  );
  kit.add(water);
  const [x, y] = [LONG / 2, HALF];
  const corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => [a * y, b * y] as const));
  kit.lines(
    [
      ...corners.flatMap(
        ([b, c]) =>
          [
            [-x, b, c],
            [x, b, c],
          ] as [number, number, number][],
      ),
      ...[-x, x].flatMap((a) =>
        [
          [-y, -y],
          [-y, y],
          [y, y],
          [y, -y],
        ].flatMap(
          ([b = 0, c = 0], i, all) =>
            [
              [a, b, c],
              [a, all[(i + 1) % 4]?.[0] ?? 0, all[(i + 1) % 4]?.[1] ?? 0],
            ] as [number, number, number][],
        ),
      ),
    ],
    'line',
  );
  // The glow of the water, and the light that falls on the card at the end.
  const glow = new Sheet(60, 24, LONG, 2 * HALF, { opacity: 0.9 });
  glow.material.depthWrite = false;
  glow.position.z = -0.02;
  kit.add(glow);
  kit.solid({ ink: [new BoxGeometry(0.06, 1.7, 1.7).translate(LONG / 2 + 0.55, 0, 0)] }, { edge: null });
  const spot = new Mesh(
    new CylinderGeometry(0.62, 0.62, 0.02, 48).rotateZ(Math.PI / 2),
    new MeshLambertMaterial({ color: 0, emissive: 0xffffff }),
  );
  spot.position.set(LONG / 2 + 0.51, 0, 0);
  kit.add(spot);
  const count = 420;
  const packets = kit.dots(count, 0.062, 'ink');
  const colour = new Color();
  let shown = -1;
  return {
    draw(s, p) {
      // Who goes round to the back looks through the wall.
      const front = Math.min(1, Math.max(0, kit.camera.position.z + 1.9));
      wall.material.opacity = 0.14 + 0.86 * front;
      wall.material.depthWrite = front === 1;
      for (let i = 0; i < count; i++) {
        packets.put(
          i,
          ((s.at[i * 3] ?? 0) - TANK.long / 2) / UNIT,
          (s.at[i * 3 + 1] ?? 0) / UNIT,
          (s.at[i * 3 + 2] ?? 0) / UNIT,
        );
        packets.color(i, colour.setRGB(...pure(s.nm[i] ?? 550)));
      }
      packets.show();
      if (shown === p.milk) return;
      shown = p.milk;
      const end = sunSeen((nm) => straight(p.milk, nm));
      // Weak light looks brighter to an eye that got used to the dark.
      const most = Math.max(...end, 1e-9);
      const bright = most ** 0.45 / most;
      spot.material.emissive.setRGB(...(end.map((v) => v * bright) as [number, number, number]));
      const row = Array.from({ length: 60 }, (_, i) => {
        const long = ((i + 0.5) / 60) * TANK.long;
        const here = sunSeen((nm) => 0.09 * p.milk * scattered(nm) * straight(p.milk, nm, long));
        const top = Math.max(...here, 1e-9);
        return {
          color: new Color().setRGB(here[0] / top, here[1] / top, here[2] / top),
          much: Math.min(0.85, 0.62 * Math.sqrt(top)),
        };
      });
      glow.show((i, j) => {
        const { color, much } = row[i] ?? { color: colour, much: 0 };
        const off = Math.abs((j + 0.5) / 12 - 1);
        return [color, much * (1 - 0.75 * off ** 2)];
      });
    },
  };
};
export default idea;
