import type { SceneMaker } from '@nablara/lab/kit';
import { type CloudParams, type CloudState, LOOKS } from '@nablara/sim/atoms';

/** Bohr radii to scene units. Higher levels are drawn smaller, so that they fit in. The ring shows by how much. */
const SCALE = [0.36, 0.13, 0.066] as const;
const FLOOR = -1.75;
const ROUND = 64;

const idea: SceneMaker<CloudParams, CloudState> = (kit) => {
  kit.bench(FLOOR, 2.4, 1.6, 0.4);
  const cloud = kit.dots(LOOKS, 0.06, 'minus');
  kit.ball(0.05, 'plus');
  const ring = kit.moving(ROUND, 'shade');
  const seen = { from: 0, level: 0 };
  return {
    draw(s, p) {
      const scale = SCALE[p.level - 1] ?? SCALE[0];
      // Between two steps the count is a broken number.
      const found = Math.floor(s.found);
      if (found < seen.from || p.level !== seen.level) seen.from = 0;
      seen.level = p.level;
      // Only the new dots have to be put into place.
      for (let i = Math.max(seen.from, found - LOOKS); i < found; i++) {
        const k = (i % LOOKS) * 3;
        cloud.put(i % LOOKS, (s.at[k] ?? 0) * scale, (s.at[k + 1] ?? 0) * scale, (s.at[k + 2] ?? 0) * scale);
      }
      seen.from = found;
      cloud.show(Math.min(LOOKS, found));
      ring.wipe();
      const r = 1.5 * scale;
      for (let i = 0; i < ROUND; i++) {
        const [a, b] = [(i * 2 * Math.PI) / ROUND, ((i + 1) * 2 * Math.PI) / ROUND];
        ring.line(r * Math.cos(a), r * Math.sin(a), 0, r * Math.cos(b), r * Math.sin(b), 0);
      }
      ring.show();
    },
  };
};
export default idea;
