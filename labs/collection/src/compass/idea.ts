import type { SceneMaker } from '@nablara/lab/kit';
import { type TableParams, type TableState, tableField } from '@nablara/sim/magnets';
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  TorusGeometry,
  Vector3,
} from 'three';
import { plate } from '../shared/shapes.ts';
import { SPOTS, UNIT } from './index.ts';
import { compassNeedle } from './needle.ts';

const R = 0.56;
/** Half the length of the bar magnet, and of its width. */
const BAR = [0.46, 0.13] as const;
/** Half the length of a little needle. */
const LITTLE = 0.24;

const idea: SceneMaker<TableParams, TableState> = (kit) => {
  kit.bench(0, 5, 3.5, 0.5);
  kit.solid({
    body: [new CylinderGeometry(R, R, 0.1, 56).translate(0, 0.05, 0)],
    soft: [new TorusGeometry(R, 0.035, 12, 64).rotateX(Math.PI / 2).translate(0, 0.1, 0)],
    ink: [new BoxGeometry(0.03, 0.02, 0.12).translate(0, 0.11, -R + 0.1)],
  });
  kit.label('North', [0, 0.1, -R - 0.2]);
  const needle = compassNeedle(kit, R * 0.86);
  const magnet = kit.add(new Group());
  const [long, wide] = BAR;
  const half = (side: 1 | -1) => new BoxGeometry(long, 0.22, 2 * wide).translate((side * long) / 2, 0.12, 0);
  magnet.add(kit.solid({ ink: [half(1)], shade: [half(-1)] }));

  // Little needles, each on a pin. The north end is long and sharp, and the other one short and blunt.
  const ends = (
    [
      [
        [0, -0.062],
        [LITTLE, 0],
        [0, 0.062],
      ],
      [
        [0, 0.062],
        [-LITTLE * 0.7, 0.045],
        [-LITTLE * 0.7, -0.045],
        [0, -0.062],
      ],
    ] as const
  ).map((shape, i) => {
    const color = i ? kit.color('shade') : 0xffffff;
    const end = new InstancedMesh(
      plate(shape, 0.03).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ color }),
      SPOTS.length,
    );
    end.instanceMatrix.setUsage(DynamicDrawUsage);
    end.frustumCulled = false;
    return kit.add(end);
  });
  // The stronger the field, the darker the blue.
  const strong = kit.range(kit.color('field').lerp(new Color(0xffffff), 0.25), kit.color('field'));

  // The magnet can be taken by its middle and moved, or by its north end and turned.
  const middle = new Vector3();
  const body = kit.handle({
    at: new Vector3(),
    reach: 0.32,
    track: { plane: [0, 1, 0] },
    set: ({ x, z }) => ({ away: Math.hypot(x, z) * UNIT, around: (Math.atan2(x, -z) + 2 * Math.PI) % (2 * Math.PI) }),
  });
  const tip = kit.handle({
    at: new Vector3(),
    reach: 0.2,
    track: { plane: [0, 1, 0] },
    set: ({ x, z }) => ({ turn: Math.atan2(x - middle.x, middle.z - z) }),
  });
  const [place, size] = [new Matrix4(), new Vector3()];
  let drawn = '';
  return {
    draw(s, p) {
      needle.position.set(0, 0.17, 0);
      needle.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - s.angle);
      middle.set((p.away / UNIT) * Math.sin(p.around), 0, (-p.away / UNIT) * Math.cos(p.around));
      magnet.position.copy(middle);
      // Its north end lies along +x at a quarter turn to the east.
      magnet.rotation.y = Math.PI / 2 - p.turn;
      const [toEast, toSouth] = [Math.sin(p.turn), -Math.cos(p.turn)];
      body.at.copy(middle).setY(0.12);
      tip.at.set(middle.x + toEast * long, 0.12, middle.z + toSouth * long);
      const now = `${p.away} ${p.around} ${p.turn}`;
      for (const [i, [east, up]] of SPOTS.entries()) {
        const [x, z] = [east / UNIT, -up / UNIT];
        // A needle gives way to the magnet when that lies on it.
        const [u, v] = [
          (x - middle.x) * toEast + (z - middle.z) * toSouth,
          (z - middle.z) * toEast - (x - middle.x) * toSouth,
        ];
        const clear = Math.max(Math.abs(u) - long, Math.abs(v) - wide);
        const share = Math.min(1, Math.max(0, clear / 0.14));
        place.makeRotationY(Math.PI / 2 - (s.angles[i] as number)).scale(size.setScalar(Math.max(share, 1e-4)));
        place.setPosition(x, 0.05, z);
        for (const end of ends) end.setMatrixAt(i, place);
        if (now !== drawn) ends[0]?.setColorAt(i, strong((Math.hypot(...tableField(p, east, up)) / 80e-6) ** 0.5));
      }
      for (const end of ends) end.instanceMatrix.needsUpdate = true;
      const paint = ends[0]?.instanceColor;
      if (now !== drawn && paint) paint.needsUpdate = true;
      drawn = now;
    },
  };
};
export default idea;
