import type { SceneMaker } from '@nablara/lab/kit';
import { Balls } from '@nablara/scene/pieces';
import { KINDS, LAYERS, type StackParams, type StackState } from '@nablara/sim/carbon';
import { Bonds } from '../shared/bonds.ts';

/** Scene units for each metre: one ångström is 0.132 units. */
const SCALE = 1.32e9;
const [ACROSS, DEEP] = [6, 4];

type Atom = { x: number; y: number; z: number; near: number[]; up: boolean };
/** One layer: a net of hexagons. In diamond, every second atom stands a little higher and has a bond upward. */
function net(kind: number): Atom[] {
  const { step, bond } = KINDS[kind] ?? KINDS[0];
  const flat = step / Math.sqrt(3);
  const rise = kind ? Math.sqrt(bond ** 2 - flat ** 2) : 0;
  const atoms: (Atom & { i: number; j: number; b: number })[] = [];
  for (let j = 0; j < DEEP; j++)
    for (let i = 0; i < ACROSS; i++)
      for (const b of [0, 1])
        atoms.push({
          i,
          j,
          b,
          near: [],
          up: b === 1,
          x: (i + (j % 2) / 2) * step,
          y: b * rise,
          z: j * 1.5 * flat + b * flat,
        });
  for (const one of atoms)
    for (const [n, other] of atoms.entries())
      if (one.b === 0 && other.b === 1 && Math.hypot(one.x - other.x, one.z - other.z) < 1.05 * flat) one.near.push(n);
  const [x, z] = [((ACROSS - 0.5) * step) / 2, ((DEEP * 1.5 - 0.5) * flat) / 2];
  return atoms.map((a) => ({ x: a.x - x, y: a.y, z: a.z - z, near: a.near, up: a.up }));
}

const idea: SceneMaker<StackParams, StackState> = (kit) => {
  kit.bench(-1.62, 2.4, 1.4, 0.4);
  const nets = [net(0), net(1)];
  const most = LAYERS * ACROSS * DEEP * 2;
  const balls = kit.add(new Balls(most, kit.color('ink'), 14));
  const bonds = kit.add(new Bonds(most * 2, 0.021, kit.color('shade')));
  const push = kit.arrow('push', 0.12);
  return {
    draw(s, p) {
      const { apart, step, bond } = KINDS[p.kind] ?? KINDS[0];
      const layer = nets[p.kind] ?? [];
      const flat = step / Math.sqrt(3);
      const middle = ((LAYERS - 1) * apart) / 2;
      let [n, m] = [0, 0];
      const at = (l: number, a: Atom): [number, number, number] => {
        // Graphite: every second layer is moved by one bond. Diamond: each layer by one bond more than the last.
        const z = p.kind ? ((l + 1) % 3) - 1 : (l % 2) - 0.5;
        return [(a.x + (s.moved[l] ?? 0)) * SCALE, (a.y + l * apart - middle) * SCALE, (a.z + z * flat) * SCALE];
      };
      for (let l = 0; l < LAYERS; l++)
        for (const atom of layer) {
          const [x, y, z] = at(l, atom);
          balls.put(n++, x, y, z, 0.05);
          for (const other of atom.near) {
            const next = layer[other];
            if (next) bonds.put(m++, x, y, z, ...at(l, next));
          }
          if (!p.kind || !atom.up || l + 1 >= LAYERS) continue;
          // The bond upward ends at the atom of the next layer that stood right above.
          const [ux, , uz] = at(l + 1, atom);
          const moved = ux - (s.moved[l + 1] ?? 0) * SCALE + (s.moved[l] ?? 0) * SCALE;
          if (Math.abs(moved - x) < 1e-6 && Math.abs(uz - z) < 9)
            bonds.put(m++, x, y, z, x + ((s.moved[l + 1] ?? 0) - (s.moved[l] ?? 0)) * SCALE, y + bond * SCALE, z);
        }
      balls.show(n);
      bonds.show(m);
      const top = (middle + 0.4e-10) * SCALE;
      const left = -((ACROSS * step) / 2) * SCALE + (s.moved[LAYERS - 1] ?? 0) * SCALE;
      const long = (p.push / 2e9) * 0.8;
      push.set(left - 0.16 - long, top, 0, long, 0, 0);
    },
  };
};
export default idea;
