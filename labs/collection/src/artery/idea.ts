import type { SceneMaker } from '@nablara/lab/kit';
import { solid } from '@nablara/scene/pieces';
import { CELLS, LAYERS, NORMAL, type PipeParams, type PipeState, RADIUS } from '@nablara/sim/artery';
import {
  Color,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  TorusGeometry,
} from 'three';

/** One unit is 4.5 mm across the pipes, and 5 mm along them. */
const U = 1 / 4.5e-3;
const [LEFT, LONG] = [-2.35, 3.5];
const ROWS = [0.62, -0.62] as const;
const R = RADIUS * U;
/** The jars: place, radius and height. */
const [JAR, WIDE, HIGH] = [1.92, 0.36, 0.95];
/** What fills a jar, m³. */
const FULL = 1.45e-6;
const BLOOD = new Color('#b8323a');

const idea: SceneMaker<PipeParams, PipeState> = (kit) => {
  kit.light([-2, 4, 4]);
  const glass = (opacity: number) =>
    new MeshLambertMaterial({
      color: kit.color('field'),
      transparent: true,
      opacity,
      side: DoubleSide,
      depthWrite: false,
    });
  const pipes = ROWS.map((y) => {
    const pipe = kit.add(new Mesh(new CylinderGeometry(R, R, LONG, 48, 1, true).rotateZ(Math.PI / 2), glass(0.2)));
    pipe.position.set(LEFT + LONG / 2, y, 0);
    pipe.renderOrder = 3;
    return pipe;
  });
  // Rings at both ends of each pipe show how wide it is.
  const rings = ROWS.map((y) =>
    [LEFT, LEFT + LONG].map((x) => {
      const ring = kit.add(
        solid([[kit.color('shade'), [new TorusGeometry(R, 0.012, 8, 48).rotateY(Math.PI / 2)]]], null),
      );
      ring.position.set(x, y, 0);
      return ring;
    }),
  );
  const blood = kit.dots(2 * CELLS, 0.078, BLOOD);
  const profiles = [kit.curve(2 * LAYERS + 1, 'going', 3), kit.curve(2 * LAYERS + 1, 'going', 3)];
  const fills = ROWS.map((y) => {
    const jar = kit.add(new Mesh(new CylinderGeometry(WIDE, WIDE, HIGH, 40, 1, true), glass(0.16)));
    jar.position.set(JAR, y - 0.17, 0);
    jar.renderOrder = 3;
    const rim = kit.add(
      solid([[kit.color('shade'), [new TorusGeometry(WIDE, 0.012, 8, 48).rotateX(Math.PI / 2)]]], null),
    );
    rim.position.set(JAR, y - 0.17 + HIGH / 2, 0);
    const fill = kit.add(
      new Mesh(
        new CylinderGeometry(WIDE * 0.96, WIDE * 0.96, 1, 40),
        new MeshBasicMaterial({ color: BLOOD, transparent: true, opacity: 0.86 }),
      ),
    );
    fill.position.set(JAR, y - 0.17 - HIGH / 2, 0);
    return fill;
  });
  // Thin streams from the pipes into the jars.
  const streams = ROWS.map(() => kit.curve(8, BLOOD, 5));
  return {
    draw(s, p) {
      for (const [row, y] of ROWS.entries()) {
        const wide = row ? p.wide : 1;
        const flow = row ? s.flow : s.flowHealthy;
        const got = row ? s.got : s.gotHealthy;
        pipes[row]?.scale.set(1, wide, wide);
        for (const ring of rings[row] ?? []) ring.scale.set(1, wide, wide);
        for (let i = row * CELLS; i < (row + 1) * CELLS; i++) {
          const r = (s.off[i] ?? 0) * wide * R;
          const angle = s.angle[i] ?? 0;
          blood.put(i, LEFT + (s.along[i] ?? 0) * LONG, y + r * Math.cos(angle), r * Math.sin(angle));
        }
        // The speed from wall to wall, as a curve that bulges in the direction of the flow.
        const u = row ? s.changed : s.healthy;
        const points: number[] = [LEFT + 0.35, y - wide * R, 0.01];
        for (let k = -LAYERS; k < LAYERS; k++) {
          const ring = k < 0 ? -k - 1 : k;
          points.push(LEFT + 0.35 + (u[ring] ?? 0) * 1.9, y + ((k + 0.5) / LAYERS) * wide * R, 0.01);
        }
        points.push(LEFT + 0.35, y + wide * R, 0.01);
        profiles[row]?.through(points);
        const level = Math.min(1, got / FULL);
        const fill = fills[row];
        fill?.scale.set(1, Math.max(0.001, level * HIGH), 1);
        fill?.position.setY(y - 0.17 - HIGH / 2 + (level * HIGH) / 2);
        const end = LEFT + LONG;
        const bottom = y - 0.17 - HIGH / 2 + level * HIGH;
        const stream = streams[row];
        if (stream) stream.visible = flow > 0.02 * NORMAL;
        stream?.through(
          Array.from({ length: 9 }, (_, i) => {
            const t = i / 8;
            return [end + (JAR - end) * Math.min(1, t * 1.7) * 0.85, y - (y - bottom) * t * t, 0];
          }).flat(),
        );
      }
      blood.show();
    },
  };
};
export default idea;
