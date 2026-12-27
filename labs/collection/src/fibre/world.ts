import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import { BIT, BITS, CABLE, type CableParams, type CableState, noiseAt } from '@nablara/sim/fibre';
import { BoxGeometry, Color, ConeGeometry, Mesh, MeshLambertMaterial } from 'three';
import { plate } from '../shared/shapes.ts';

/** The cable is 6.4 units long: one unit is about 940 km. */
const HALF = 3.2;
const FLOOR = 0.25;
const SEA = 1.75;
const POINTS = 900;

const world: SceneMaker<CableParams, CableState> = (kit) => {
  kit.stars(500);
  kit.light([-2, 5, 5]);
  // The ground, cut open: two coasts, and the deep floor between them.
  const [low, high] = [-0.35, SEA + 0.12];
  const ground: [number, number][] = [
    [-4.4, low],
    [4.4, low],
    [4.4, high],
    [HALF + 0.35, high],
    [HALF - 0.15, SEA - 0.25],
    [HALF - 0.55, FLOOR + 0.18],
  ];
  for (let i = 0; i <= 40; i++)
    ground.push([HALF - 0.7 - (i * (2 * HALF - 1.4)) / 40, FLOOR - 0.03 - 0.09 * scatter(i, 2)]);
  ground.push([-HALF + 0.55, FLOOR + 0.18], [-HALF + 0.15, SEA - 0.25], [-HALF - 0.35, high], [-4.4, high]);
  kit.solid({ land: [plate(ground, 1.1)] }, { edge: null });
  const water = new Mesh(
    new BoxGeometry(2 * HALF + 0.5, SEA - FLOOR, 1.08).translate(0, (SEA + FLOOR) / 2, 0),
    new MeshLambertMaterial({ color: kit.color('line'), transparent: true, opacity: 0.3, depthWrite: false }),
  );
  kit.add(water);
  const house = (x: number) => [
    new BoxGeometry(0.22, 0.2, 0.2).translate(x, high + 0.1, 0.2),
    new BoxGeometry(0.12, 0.42, 0.14).translate(x + 0.24, high + 0.21, 0),
  ];
  kit.solid(
    {
      soft: [...house(-3.95), ...house(3.75)],
      line: [
        plate(
          [
            [-0.32, 0],
            [-0.42, 0.13],
            [0.42, 0.13],
            [0.3, 0],
          ],
          0.2,
        ).translate(-0.9, SEA - 0.03, 0.1),
        new BoxGeometry(0.16, 0.16, 0.12).translate(-1.05, SEA + 0.17, 0.1),
      ],
      shade: [-3.62, 3.55].map((x) => new ConeGeometry(0.07, 0.24, 8).translate(x, high + 0.12, -0.2)),
    },
    { edge: null },
  );
  kit.label('Europe', [-3.75, high + 0.62, 0.2]);
  kit.label('America', [3.6, high + 0.62, 0.2]);
  /** Where the cable lies, for a share of its way. */
  const cable = (share: number): [number, number] => {
    const x = -HALF + 2 * HALF * share;
    const edge = Math.min(1, (HALF - Math.abs(x)) / 0.62);
    return [x, FLOOR + 0.05 + (SEA + 0.05 - FLOOR) * (1 - edge) ** 1.7];
  };
  const line = kit.curve(120, 'soft', 3);
  line.through(Array.from({ length: 121 }, (_, i) => [...cable(i / 120), 0.56]).flat());
  const boxes = kit.dots(160, 0.11, 'ink');
  // The same red as in part 1. The light in real cables has longer waves, and nobody can see it.
  const colour = new Color('#ff4a45');
  const light = kit.curve(POINTS, colour, 2);
  const packets = kit.dots(BITS.length, 0.16, 'ink', { soft: true });
  const black = kit.color('ground');
  return {
    draw(s, p) {
      const spans = Math.max(1, Math.round(CABLE.long / p.apart));
      const span = CABLE.long / spans;
      for (let i = 1; i < spans; i++) boxes.put(i - 1, ...cable(i / spans), 0.6);
      boxes.show(spans - 1);
      const noise = Math.sqrt(noiseAt(p) / 2);
      /** The size of the light wave at a place: the pulse, weaker toward the next amplifier, and all noise so far. */
      const size = (km: number): number => {
        const n = (s.gone - km) / BIT;
        const bit = Math.floor(n);
        const inside = n - bit - 0.5;
        const pulse = (BITS[bit] ?? 0) * Math.exp(-((inside / 0.26) ** 2));
        const cell = Math.floor(km / 14);
        const passed = Math.sqrt(Math.floor(km / span) / spans);
        const wild = (scatter(cell, Math.floor(s.gone / 260) + 3) + scatter(cell, 7) - 1) * 2.4;
        // Noise is added at every amplifier, so it starts at zero.
        const sum = Math.abs(pulse + (bit >= -1 ? wild * noise * passed : 0));
        return sum * 10 ** ((-CABLE.loses * (km % span)) / 20);
      };
      const way: number[] = [];
      for (let i = 0; i <= POINTS; i++) {
        const share = i / POINTS;
        const [x, y] = cable(share);
        way.push(x, y + 0.06 + 0.62 * Math.min(1.6, size(share * CABLE.long)), 0.58);
      }
      light.through(way);
      let shown = 0;
      for (const [i, bit] of BITS.entries()) {
        const km = s.gone - (i + 0.5) * BIT;
        if (!bit || km < 0 || km > CABLE.long) continue;
        packets.put(shown, ...cable(km / CABLE.long), 0.62);
        packets.color(shown, black.clone().lerp(colour, 0.25 + 0.75 * 10 ** ((-CABLE.loses * (km % span)) / 20)));
        shown++;
      }
      packets.show(shown);
    },
  };
};
export default world;
