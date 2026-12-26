import type { SceneMaker } from '@nablara/lab/kit';
import { limb } from '@nablara/scene/pieces';
import { type LoopParams, type LoopState, layTrack, type Track } from '@nablara/sim/loop';
import { BoxGeometry, SphereGeometry } from 'three';
import { onTrack, rails } from './rails.ts';

/** One scene unit is 9 m. */
const UNIT = 9;
const CARS = 5;
/** From one car to the next, m. */
const COUPLED = 2.7;
/** Cars and people are drawn this much bigger. */
const BIGGER = 1.35;

const world: SceneMaker<LoopParams, LoopState> = (kit) => {
  kit.outdoors(-0.35, 7, { share: 0.25, light: [-3, 5, 5] });
  kit.stars(500);
  const lay = rails(kit, UNIT, 0.17, 0.14);
  const posts = kit.moving(160, 'line');
  const cars = Array.from({ length: CARS }, (_, i) => {
    const rider = (x: number, z: number) => [
      new SphereGeometry(0.17, 12, 9).translate(x, 1.15, z),
      limb([x, 0.45, z], [x - 0.02, 0.85, z], 0.17),
    ];
    const car = kit.solid(
      {
        lit: [
          new BoxGeometry(2.2, 0.45, 1.25).translate(0, 0.35, 0),
          new BoxGeometry(0.2, 0.75, 1.2).translate(-0.95, 0.75, 0),
        ],
        ink: [-0.45, 0.4].flatMap((x) => [-0.3, 0.3].flatMap((z) => rider(x, z))),
        ...(i === 0 && { soft: [new BoxGeometry(0.35, 0.3, 1.1).translate(1.2, 0.3, 0)] }),
      },
      { edge: null },
    );
    car.scale.setScalar(BIGGER / UNIT);
    return car;
  });
  const push = kit.arrow('push', 0.07);
  const going = kit.arrow('going', 0.05);
  let track: Track;
  return {
    begin(_, p) {
      track = layTrack(p);
      lay(track);
      posts.wipe();
      for (let n = 0; n < track.x.length; n += Math.round(3.2 / track.gap)) {
        const [x, y, z] = [track.x[n], track.y[n], track.z[n]].map((v) => (v ?? 0) / UNIT) as [number, number, number];
        const along = n * track.gap;
        if (along < track.from || along > track.to) posts.line(x, -0.35, z, x, y, z);
        else if (Math.cos(track.slope[n] ?? 0) > 0.2 && y < 0.4) posts.line(x, -0.35, z, x, y, z);
      }
      // Two tall legs hold the loop at its top.
      const top = track.y.indexOf(
        Math.max(...track.y.slice(Math.round(track.from / track.gap), Math.round(track.to / track.gap))),
        Math.round(track.from / track.gap),
      );
      const [x, y, z] = [track.x[top], track.y[top], track.z[top]].map((v) => (v ?? 0) / UNIT) as [
        number,
        number,
        number,
      ];
      for (const side of [-1, 1])
        for (const lean of [-0.5, 0.5]) posts.line(x, y, z + side * 0.09, x + lean, -0.35, z + side * 0.75);
      posts.show();
    },
    draw(s) {
      for (const [i, car] of cars.entries()) {
        const back = (i - (CARS - 1) / 2) * COUPLED * BIGGER;
        const { x, y, z, slope } = onTrack(track, s.along - back);
        car.position.set(x / UNIT, y / UNIT, z / UNIT);
        car.rotation.z = slope;
        car.visible = true;
        if (s.stage === 3) {
          // Off the track, every car falls as the middle one does.
          const middle = onTrack(track, s.along);
          car.position.x += ((s.at[0] ?? 0) - middle.x) / UNIT;
          car.position.y = Math.max(-0.3, car.position.y + ((s.at[1] ?? 0) - middle.y) / UNIT);
        }
      }
      const [x = 0, y = 0, z = 0] = s.at.map((v) => v / UNIT);
      const [u = 0, v = 0] = s.up;
      const at = [x + u * 0.12, y + v * 0.12, z] as const;
      push.set(...at, u, v, 0, Math.max(0, s.feel) * 0.16, 0.12);
      going.set(...at, s.going[0] ?? 0, s.going[1] ?? 0, 0, 0.028, 0.12);
    },
  };
};
export default world;
