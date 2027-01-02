import type { Kit } from '@nablara/lab/kit';
import { Vector3 } from 'three';

type Spot = readonly [number, number, number];

/**
 * Takes the middle of the picture along: it is `middle` at first, and who zooms in comes to the galaxy that is nearer to the camera. That
 * is chosen once, so the picture doesn't jump from one to the other. `start` is how far away the camera stands at first, and
 * `near(n)` how close it can come to galaxy `n`. Gives back how much of the way in the learner has zoomed, from 0 to 1.
 */
export function closer(kit: Kit) {
  const [target, spot] = [new Vector3(), new Vector3()];
  let from = -1;
  return (middle: Spot, places: readonly Spot[], start: number, near: (n: number) => number): number => {
    target.set(...middle);
    const last = near(Math.max(0, from));
    kit.keepOff(last);
    const share = Math.min(1, Math.max(0, (start * 0.98 - kit.distance) / (start * 0.98 - last * 1.5)));
    if (share === 0) from = -1;
    else if (from < 0) {
      const away = places.map((at) => spot.set(...at).distanceTo(kit.camera.position));
      from = away.indexOf(Math.min(...away));
    }
    const place = places[from];
    if (place) target.lerp(spot.set(...place), share * share * (3 - 2 * share));
    kit.follow(target.x, target.y, target.z);
    return share;
  };
}
