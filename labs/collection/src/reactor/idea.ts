import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import { type ChainParams, type ChainState, FLASHES, MOST } from '@nablara/sim/chain';
import { CylinderGeometry, Mesh, MeshLambertMaterial, SphereGeometry } from 'three';

/** One flight of a neutron in scene units. */
const FLIGHT = 0.4;
const ATOMS = 900;
const RODS = 6;
/** Atoms of the largest ball, in no order. The first number says how large the ball must be to hold it. */
const PLACES = Array.from({ length: ATOMS }, (_, i) => {
  const r = 4 * Math.cbrt((i + 0.5) / ATOMS);
  const up = 2 * scatter(i, 1) - 1;
  const turn = 2 * Math.PI * scatter(i, 2);
  const out = Math.sqrt(1 - up * up);
  return [r, r * out * Math.cos(turn), r * up, r * out * Math.sin(turn)] as const;
});

const idea: SceneMaker<ChainParams, ChainState> = (kit) => {
  kit.bench(-1.75, 2.4, 1.6, 0.4);
  const skin = new Mesh(
    new SphereGeometry(1, 48, 32),
    new MeshLambertMaterial({ color: kit.color('body'), transparent: true, opacity: 0.3, depthWrite: false }),
  );
  kit.add(skin);
  const atoms = kit.dots(ATOMS, 0.05, 'line');
  const neutrons = kit.dots(MOST, 0.095, 'ink');
  const flashes = kit.dots(FLASHES, 0.2, 'push');
  // One rod after the other comes in as more neutrons are to be caught.
  const rods = Array.from({ length: RODS }, (_, i) => {
    const turn = (i * 2 * Math.PI) / RODS;
    return kit.solid(
      {
        shade: [new CylinderGeometry(0.055, 0.055, 3.6, 16).translate(0.62 * Math.cos(turn), 0, 0.62 * Math.sin(turn))],
      },
      { edge: null },
    );
  });
  return {
    draw(s, p, time) {
      skin.scale.setScalar(p.size * FLIGHT);
      let n = 0;
      for (const [r, x, y, z] of PLACES) if (r < p.size) atoms.put(n++, x * FLIGHT, y * FLIGHT, z * FLIGHT);
      atoms.show(n);
      for (const [i, rod] of rods.entries()) rod.visible = i < Math.round(p.catch * 10);
      n = 0;
      for (let i = 0; i < s.now; i++) {
        const at = (k: number) => s.neutrons[i * 7 + k] ?? 0;
        // Between two steps this place can hold two different neutrons. Then its direction is a blend, shorter than one.
        if (at(3) ** 2 + at(4) ** 2 + at(5) ** 2 < 0.999) continue;
        neutrons.put(n++, at(0) * FLIGHT, at(1) * FLIGHT, at(2) * FLIGHT);
      }
      neutrons.show(n);
      n = 0;
      for (let i = 0; i < FLASHES; i++) {
        if (time - (s.flash[i * 4 + 3] ?? -9) > 0.35) continue;
        flashes.put(
          n++,
          (s.flash[i * 4] ?? 0) * FLIGHT,
          (s.flash[i * 4 + 1] ?? 0) * FLIGHT,
          (s.flash[i * 4 + 2] ?? 0) * FLIGHT,
        );
      }
      flashes.show(n);
    },
  };
};
export default idea;
