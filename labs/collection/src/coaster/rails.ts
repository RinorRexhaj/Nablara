import type { Kit } from '@nablara/lab/kit';
import type { Track } from '@nablara/sim/loop';

/** Two rails and the ties between them. Lay them anew whenever the track changes. */
export function rails(kit: Kit, unit: number, width: number, tie: number): (track: Track) => void {
  const both = [kit.curve(700, 'soft', 2.5), kit.curve(700, 'soft', 2.5)];
  const ties = kit.moving(400, kit.ground === 'bench' ? 'line' : 'line');
  return (track) => {
    const every = Math.max(1, Math.floor(track.x.length / 640));
    for (const [i, side] of [-1, 1].entries()) {
      const points: number[] = [];
      for (let n = 0; n < track.x.length; n += every)
        points.push(
          (track.x[n] as number) / unit,
          (track.y[n] as number) / unit,
          (track.z[n] as number) / unit + (side * width) / 2,
        );
      both[i]?.through(points);
    }
    ties.wipe();
    const gap = Math.max(1, Math.round((tie * unit) / track.gap));
    for (let n = 0; n < track.x.length; n += gap) {
      const [x, y, z] = [(track.x[n] as number) / unit, (track.y[n] as number) / unit, (track.z[n] as number) / unit];
      ties.line(x, y, z - width / 2, x, y, z + width / 2);
    }
    ties.show();
  };
}

/** Where a track is and which way it goes, at a distance along it. */
export function onTrack(track: Track, along: number) {
  const at = Math.min(track.x.length - 1.001, Math.max(0, along / track.gap));
  const i = Math.floor(at);
  const mix = (list: Float64Array) => (list[i] as number) + ((list[i + 1] as number) - (list[i] as number)) * (at - i);
  return { x: mix(track.x), y: mix(track.y), z: mix(track.z), slope: mix(track.slope) };
}
