import type { Kit } from '@nablara/lab/kit';
import type { Strokes } from '@nablara/scene/pieces';
import { onTrack, type Track } from '@nablara/sim/loop';

/** Two rails and the ties between them. Lay them anew whenever the track changes. */
export function rails(kit: Kit, unit: number, width: number, tie: number): (track: Track) => void {
  const both = [kit.curve(900, 'soft', 2.5), kit.curve(900, 'soft', 2.5)];
  const ties = kit.moving(500, 'line');
  /** Where the rail on one side is, in scene units. */
  const rail = (track: Track, along: number, side: number): [number, number, number] => {
    const { at, way, up } = onTrack(track, along);
    const out = (side * width) / 2;
    const [ax = 0, ay = 0, az = 0] = way;
    const [ux = 0, uy = 0, uz = 0] = up;
    const [x = 0, y = 0, z = 0] = at;
    return [
      x / unit + (ay * uz - az * uy) * out,
      y / unit + (az * ux - ax * uz) * out,
      z / unit + (ax * uy - ay * ux) * out,
    ];
  };
  return (track) => {
    for (const [i, side] of [-1, 1].entries()) {
      const points: number[] = [];
      for (let n = 0; n <= 880; n++) points.push(...rail(track, (n / 880) * track.long * 0.999999, side));
      both[i]?.through(points);
    }
    ties.wipe();
    const count = Math.round(track.long / (tie * unit));
    for (let n = 0; n < count; n++) {
      const along = (n / count) * track.long;
      ties.line(...rail(track, along, -1), ...rail(track, along, 1));
    }
    ties.show();
  };
}

/** How many links of the chain are drawn. */
export const LINKS = 64;
/** The chain that pulls everything up again. It runs all the time. */
export function links(chain: Strokes, track: Track, unit: number, time: number): void {
  const long = track.crest - track.lift;
  const point = (along: number) => {
    const { at, up } = onTrack(track, along);
    return at.map((v, i) => v / unit + (up[i] ?? 0) * 0.012) as [number, number, number];
  };
  chain.wipe();
  for (let i = 0; i < LINKS; i++) {
    const from = track.lift + (((i / LINKS) * long + time * track.slow) % long);
    chain.line(...point(from), ...point(Math.min(track.crest, from + long / LINKS / 2)));
  }
  chain.done();
}
