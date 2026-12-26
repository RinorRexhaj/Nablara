import type { SceneMaker } from '@nablara/lab/kit';
import { person, Sheet, scatter } from '@nablara/scene/pieces';
import { type BowParams, type BowState, bowAngle, bowLight } from '@nablara/sim/rainbow';
import { Color, ConeGeometry } from 'three';

/** One scene unit is 5 m. You look toward +x, the sun is behind you, and the drawn rain falls 20 m in front of you. */
const UNIT = 5;
const YOU = -2.6;
const EYE = 1.63 / UNIT;
const CURTAIN = 1.4;
const [WIDE, HIGH] = [9, 4.6];
const DROPS = 5200;
const TREES = 26;
const FIELD = 14;

const world: SceneMaker<BowParams, BowState> = (kit) => {
  kit.outdoors(0, 7.5, { share: 0.34, light: [-4, 3, 2] });
  const light = bowLight();
  /** The colour of a drop seen from the eye, as a share of the brightest place. */
  const shows = (angle: number, into: Color): number => {
    const n = Math.min(599, Math.round((angle * 1800) / Math.PI)) * 3;
    const [r, g, b] = [light[n] ?? 0, light[n + 1] ?? 0, light[n + 2] ?? 0];
    const most = Math.max(r, g, b, 1e-6);
    into.setRGB(r / most, g / most, b / most);
    return most;
  };
  const curtain = new Sheet(300, 154, WIDE, HIGH, { opacity: 0.85 });
  curtain.material.depthWrite = false;
  curtain.position.set(CURTAIN, HIGH / 2, 0);
  curtain.rotation.y = -Math.PI / 2;
  kit.add(curtain);
  const drops = kit.dots(DROPS, 0.075, 'line', { soft: true });
  const places = Array.from(
    { length: DROPS },
    (_, i) => [(scatter(i, 1) - 0.5) * 1.1, scatter(i, 2), (scatter(i, 3) - 0.5) * WIDE] as const,
  );
  const you = kit.solid(
    { ink: person({ rightFoot: [0.12, 0.05, 0.1], leftFoot: [-0.1, 0.05, -0.1] }) },
    { edge: null },
  );
  you.scale.setScalar(1 / UNIT);
  const trees = Array.from({ length: TREES }, (_, i) => {
    const tree = kit.solid({ shade: [new ConeGeometry(0.17, 0.95, 9).translate(0, 0.47, 0)] }, { edge: null });
    tree.scale.setScalar(0.75 + 0.6 * scatter(i, 5));
    return { tree, x: scatter(i, 4) * FIELD, z: (i % 2 ? 1 : -1) * (1.3 + 2.6 * scatter(i, 6)) };
  });
  const ground = kit.moving(40, 'line', 0.7);
  const sunlight = kit.moving(3, 'ink');
  const cone = kit.moving(200, 'soft', 0.75);
  const [dim, colour, dull] = [kit.color('line'), new Color(), new Color()];
  dull.copy(dim).multiplyScalar(0.55);
  let shown = Number.NaN;
  const bow = bowAngle(620);
  return {
    draw(s, p, time) {
      const gone = s.place / UNIT;
      const [cos, sin] = [Math.cos(p.sun), Math.sin(p.sun)];
      /** The angle at the eye between a place and the point opposite the sun, which lies below the horizon. */
      const angle = (x: number, y: number, z: number) => {
        const [dx, dy] = [x - YOU, y - EYE];
        return Math.acos(Math.min(1, (dx * cos - dy * sin) / Math.hypot(dx, dy, z)));
      };
      if (shown !== p.sun) {
        shown = p.sun;
        const clear = new Color();
        curtain.show((i, j) => {
          const z = (i / 299 - 0.5) * WIDE;
          const much = shows(angle(CURTAIN, (j / 153) * HIGH, z), clear);
          // It fades out at the top and at the sides.
          const edge = Math.min(1, (4 * (0.5 - Math.abs(i / 299 - 0.5))) / 0.6, (1 - j / 153) / 0.15);
          return [clear, Math.min(1, much ** 0.8 * 0.95 + 0.03) * edge];
        });
      }
      for (const [i, [x, y, z]] of places.entries()) {
        // Rain falls at about 7 m a second.
        const high = ((((y - (time * 7) / UNIT / HIGH) % 1) + 1) % 1) * HIGH;
        const at = CURTAIN + x;
        drops.put(i, at, high, z);
        const much = shows(angle(at, high, z), colour);
        drops.color(i, dull.clone().lerp(colour, Math.min(1, much * 1.6)));
      }
      drops.show();
      const step = s.place === p.place ? 0 : Math.abs(Math.sin(time * 9)) * 0.02;
      you.position.set(YOU, step, 0);
      for (const { tree, x, z } of trees) {
        const at = ((((x - gone) % FIELD) + FIELD) % FIELD) - FIELD / 2;
        tree.position.set(at, 0, z);
        tree.visible = Math.hypot(at, z) < 5.6;
      }
      ground.wipe();
      for (let i = 0; i < 6; i++) {
        const x = ((((i * 2 - gone) % 12) + 12) % 12) - 6;
        const half = Math.sqrt(Math.max(0, 5.6 ** 2 - x * x));
        ground.line(x, 0.01, -half, x, 0.01, half);
      }
      ground.show();
      sunlight.wipe();
      // From the sun past the head to its shadow on the ground, or on into the rain when the sun is low.
      const far = Math.min(sin > 0.01 ? EYE / sin : 99, (CURTAIN - YOU) / cos);
      sunlight.line(YOU - 1.6 * cos, EYE + 1.6 * sin, 0, YOU + far * cos, EYE - far * sin, 0);
      sunlight.show();
      cone.wipe();
      const long = (CURTAIN - YOU) / Math.cos(0.9 * bow);
      for (const turn of [-1.15, -0.55, 0, 0.55, 1.15]) {
        // Up, and across: square to the way of the sunlight.
        const [up, across] = [Math.sin(bow) * Math.cos(turn), Math.sin(bow) * Math.sin(turn)];
        const [dx, dy] = [Math.cos(bow) * cos + up * sin, -Math.cos(bow) * sin + up * cos];
        const reach = Math.min(long * 1.3, (CURTAIN - YOU) / dx);
        for (let i = 0; i < 26; i++) {
          const [a, b] = [(reach * i) / 26, (reach * (i + 0.5)) / 26];
          if (EYE + b * dy < 0) break;
          cone.line(YOU + a * dx, EYE + a * dy, a * across, YOU + b * dx, EYE + b * dy, b * across);
        }
      }
      cone.show();
    },
  };
};
export default world;
