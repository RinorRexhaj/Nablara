import type { SceneMaker } from '@nablara/lab/kit';
import { person, scatter, solid } from '@nablara/scene/pieces';
import { type PassParams, type PassState, SIREN, SOUND } from '@nablara/sim/sound';
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group } from 'three';
import { rings } from '../shared/rings.ts';

/** One scene unit is 7 m. */
const UNIT = 7;
/** Every sixteenth wave is drawn. */
const SOME = 16 / SIREN;
const WAVES = 9;

const world: SceneMaker<PassParams, PassState> = (kit) => {
  kit.outdoors(0, 8, { share: 0.34, light: [-3, 5, 5] });
  kit.stars(500);
  kit.solid({ body: [new BoxGeometry(14, 0.01, 1.05).translate(0, 0.006, 0)] }, { edge: null });
  kit.solid(
    {
      line: Array.from({ length: 16 }, (_, i) =>
        new BoxGeometry(0.42, 0.012, 0.03).translate(-6.4 + i * 0.86, 0.008, 0),
      ),
    },
    { edge: null },
  );
  // Houses behind the road, with some windows lit.
  const houses = Array.from({ length: 11 }, (_, i) => ({
    x: -5.6 + i * 1.12,
    wide: 0.75 + 0.3 * scatter(i, 1),
    high: 0.7 + 0.8 * scatter(i, 2),
  }));
  kit.solid(
    { shade: houses.map(({ x, wide, high }) => new BoxGeometry(wide, high, 0.7).translate(x, high / 2, -1.75)) },
    { edge: 'line', edgeOpacity: 0.5 },
  );
  const windows = houses.flatMap(({ x, wide, high }, n) =>
    Array.from({ length: 6 }, (_, i) => i)
      .filter((i) => scatter(n * 7 + i, 3) > 0.62 && 0.25 + Math.floor(i / 3) * 0.4 < high - 0.1)
      .map((i) =>
        new BoxGeometry(0.1, 0.14, 0.01).translate(
          x + ((i % 3) - 1) * wide * 0.28,
          0.25 + Math.floor(i / 3) * 0.4,
          -1.39,
        ),
      ),
  );
  kit.add(solid([[new Color('#ffd9a0'), windows]], null));
  const van = kit.add(new Group());
  van.add(
    kit.solid(
      {
        ink: [
          new BoxGeometry(0.62, 0.34, 0.3).translate(-0.12, 0.25, 0),
          new BoxGeometry(0.24, 0.22, 0.29).translate(0.31, 0.19, 0),
        ],
        shade: [
          new BoxGeometry(0.1, 0.1, 0.3).translate(0.37, 0.25, 0),
          ...[-0.27, 0.27].flatMap((x) =>
            [-0.13, 0.13].map((z) =>
              new CylinderGeometry(0.065, 0.065, 0.05, 18).rotateX(Math.PI / 2).translate(x, 0.065, z),
            ),
          ),
        ],
        push: [new BoxGeometry(0.62, 0.05, 0.305).translate(-0.12, 0.2, 0)],
      },
      { edge: null },
    ),
  );
  const lamp = kit.shine(1, new Color('#5a86ff'), 0.9);
  van.add(lamp);
  lamp.position.set(0.02, 0.47, 0);
  const you = kit.solid({ ink: person() }, { edge: null });
  you.scale.setScalar(0.26);
  you.rotation.y = Math.PI / 2;
  kit.solid(
    {
      shade: Array.from({ length: 9 }, (_, i) =>
        new ConeGeometry(0.14, 0.55, 9).translate(-5 + i * 1.25, 0.27, 3 + scatter(i, 5) * 0.8),
      ),
    },
    { edge: null },
  );
  const waves = rings(kit, WAVES, true, 0.9);
  const [near, far] = [kit.color('field'), kit.color('ground')];
  return {
    draw(s, p, time) {
      van.position.x = s.x / UNIT;
      lamp.material.opacity = 0.25 + 0.7 * Math.max(0, Math.sin(time * 34));
      you.position.set(0, 0, p.away / UNIT);
      waves.wipe();
      // As if a lamp flashed in time with the waves: you see others each time, a little further on.
      const drift = (time * 4) % 1;
      for (let i = 0; i < WAVES; i++) {
        const age = (i + drift) * SOME;
        const r = (age * SOUND) / UNIT;
        waves.ring(
          (s.x - p.speed * age) / UNIT,
          0.25,
          0,
          r,
          near.clone().lerp(far, Math.min(0.85, r / 11)),
          (x, z) => z > -1.3 && z < 4.6 && Math.abs(x) < 7,
        );
      }
      waves.show();
    },
  };
};
export default world;
