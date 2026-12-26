import type { SceneMaker } from '@nablara/lab/kit';
import {
  bumps,
  clouds,
  GRASS,
  GRASS_DARK,
  GroundMesh,
  meadow,
  ridges,
  scatter,
  terrain,
  trees,
} from '@nablara/scene/pieces';
import { type LoopParams, type LoopState, layTrack, onTrack, type Track } from '@nablara/sim/loop';
import { Color, Group, Mesh, MeshLambertMaterial, PlaneGeometry, Vector3 } from 'three';
import { LINKS, links } from './rails.ts';
import { BigWheel, GROUND, Steel, station, Train } from './ride.ts';

/** One scene unit is 9 m. */
const UNIT = 9;

/** Level where the ride stands, and low hills around the park. */
const FLOOR = GROUND / UNIT;
const height = (x: number, z: number) => {
  const far = Math.max(0, Math.hypot(x * 0.75, z + 1) - 9);
  return FLOOR + Math.min(1, far / 14) ** 1.5 * 2.6 * bumps(x / 7, z / 7, 5) - 0.02 * Math.min(1, far);
};

const world: SceneMaker<LoopParams, LoopState> = (kit) => {
  kit.daylight({ sun: [-3.5, 5, 4.5], middle: [-0.6, 1.6, -0.8], reach: 6.5, clear: 16, gone: 80, map: 2048 });
  kit.add(
    ridges(
      [
        { out: 58, high: 9, color: new Color('#a9c4d3') },
        { out: 48, high: 6.4, color: new Color('#8fb0ae') },
        { out: 40, high: 4, color: new Color('#7c9f7d') },
      ],
      FLOOR,
    ),
    clouds([
      [-30, 14, -46, 24],
      [6, 18, -50, 28],
      [40, 13, -34, 22],
      [-50, 15, 8, 24],
      [30, 16, 44, 24],
      [-24, 17, 46, 24],
    ]),
    terrain(height, { radius: 42, color: (x, z) => meadow(x, z, 1.7) }),
    paths(),
    soil(),
  );
  const wheel = new BigWheel();
  wheel.position.set(7.5, FLOOR + 2.95, -14);
  wheel.rotation.y = 0.35;
  kit.add(wheel);
  // Trees where the track never runs, however high the hill is.
  const wood = Array.from({ length: 230 }, (_, i) => {
    const turn = scatter(i, 11) * 2 * Math.PI;
    const out = 5 + 17 * scatter(i, 12);
    return [-3 + out * 1.25 * Math.cos(turn), -1 + out * Math.sin(turn), 0.75 + 0.6 * scatter(i, 13)] as const;
  }).filter(
    ([x, z]) =>
      (z < -4.2 && Math.hypot(x - 12, (z + 8) * 1.7) > 5 && Math.hypot(x - 7.5, z + 13) > 2.6) ||
      x > 12.5 ||
      (z > 3.4 && z < 5 && scatter(x * 7, 14) > 0.75) ||
      x < -19,
  );
  // Only the ones near the ride throw a shadow that anyone sees.
  const near = (x: number, z: number) => x > -9 && x < 8 && z > -8;
  const grove = trees(
    wood.filter(([x, z]) => near(x, z)),
    0,
    height,
  );
  for (const part of grove.children) part.castShadow = true;
  const beyond = wood.filter(([x, z]) => !near(x, z)).slice(0, 80);
  kit.add(grove, trees(beyond, 0, height));

  // Everything that is measured in metres.
  const ride = kit.add(new Group());
  ride.scale.setScalar(1 / UNIT);
  const steel = new Steel();
  const train = new Train(5);
  const house = station();
  ride.add(steel, house, train);
  const chain = kit.strokes(LINKS, 'ink', 2.5, false);
  const push = kit.arrow('push', 0.09);
  const going = kit.arrow('going', 0.065);
  const fall = new Vector3();
  let track: Track;
  let laid = '';
  return {
    begin(_, p) {
      const now = `${p.height} ${p.drop}`;
      if (now === laid) return;
      laid = now;
      track = layTrack(p);
      steel.lay(track);
      // On the level piece behind the loop, just before the chain.
      house.position.fromArray(onTrack(track, track.lift - 13).at);
      house.rotation.y = 0;
    },
    draw(s, _, time) {
      wheel.turn(time * 0.12);
      const off = s.stage === 3;
      const middle = onTrack(track, s.along).at;
      if (off) fall.fromArray(s.at.map((v, i) => v - (middle[i] ?? 0)));
      train.put(track, s.along, off ? fall : null);
      const [x = 0, y = 0, z = 0] = s.at.map((v) => v / UNIT);
      const [u = 0, v = 0, w = 0] = s.up;
      const at = [x + u * 0.16, y + v * 0.16, z + w * 0.16] as const;
      push.set(...at, u, v, w, Math.max(0, s.feel) * 0.2, 0.14);
      const [a = 0, b = 0, c = 0] = s.going;
      going.set(...at, a, b, c, 0.034, 0.14);
      // The chain always runs, whether there is a train on it or not.
      links(chain, track, UNIT, time);
    },
  };
};
export default world;

/** What the view from the side sees under the ground. */
function soil() {
  const cut = new Mesh(new PlaneGeometry(120, 24), new MeshLambertMaterial({ color: 0x8b7a5a }));
  cut.position.set(0, FLOOR - 12.01, 7);
  return cut;
}

/** Ways of sand through the park, and lighter lawn where the ride stands. */
function paths() {
  const flat = new GroundMesh();
  const sand = new Color('#d8c9a2');
  const strip = (points: readonly (readonly [number, number])[], wide: number, color: Color, y: number) => {
    const side = (i: number, s: number): [number, number] => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]] as [number, number][];
      const [dx, dz] = [
        (b as [number, number])[0] - (a as [number, number])[0],
        (b as [number, number])[1] - (a as [number, number])[1],
      ];
      const long = Math.hypot(dx, dz) || 1;
      const [x, z] = points[i] as [number, number];
      return [x - ((dz / long) * wide * s) / 2, z + ((dx / long) * wide * s) / 2];
    };
    flat.sheet(
      points.length,
      2,
      (i, j) => {
        const [x, z] = side(i, j ? 1 : -1);
        return [x, y, z];
      },
      (i) => color.clone().multiplyScalar(0.95 + 0.08 * scatter(i, 3)),
    );
  };
  const winding = (from: number, to: number, z: number, swing: number, salt: number) =>
    Array.from({ length: 60 }, (_, i): [number, number] => {
      const x = from + ((to - from) * i) / 59;
      return [x, z + swing * (bumps(x / 3.2, salt, 2) - 0.5)];
    });
  strip(winding(-17, 12, 2.9, 1.1, 1), 0.42, GRASS_DARK.clone().lerp(GRASS, 0.3), FLOOR + 0.006);
  strip(winding(-17, 12, 2.9, 1.1, 1), 0.34, sand, FLOOR + 0.012);
  strip(winding(-17, 12, -3.7, 0.8, 4), 0.42, sand, FLOOR + 0.012);
  const pond = (grow: number, color: Color, y: number) => {
    const n = 40;
    const edge = (i: number): [number, number] => {
      const turn = (2 * Math.PI * (i % n)) / n;
      const out = grow * (0.86 + 0.28 * bumps(2 + 1.6 * Math.cos(turn), 2 + 1.6 * Math.sin(turn), 6));
      return [12 + 3.9 * out * Math.cos(turn), -8 + 1.9 * out * Math.sin(turn)];
    };
    for (let i = 0; i < n; i++) flat.piece([[12, -8], edge(i + 1), edge(i), [12, -8]], color, y);
  };
  pond(1.1, sand, FLOOR + 0.012);
  pond(1, new Color('#6aa7c8'), FLOOR + 0.02);
  return flat.mesh();
}
