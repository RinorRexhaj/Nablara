import type { SceneMaker } from '@nablara/lab/kit';
import { pure } from '@nablara/sim/colour';
import { AROUND, GLASS, ROD, type RodParams, type RodState } from '@nablara/sim/fibre';
import { BoxGeometry, Color, CylinderGeometry, Mesh, MeshLambertMaterial } from 'three';

const [X, R] = [-ROD.long / 2, ROD.radius * 1.35];

const idea: SceneMaker<RodParams, RodState> = (kit) => {
  kit.light([-2, 4, 4]);
  const red = new Color().setRGB(...pure(640));
  const clear = (radius: number, opacity: number, long = ROD.long) => {
    const mesh = new Mesh(
      new CylinderGeometry(radius, radius, long, 56, 1).rotateZ(Math.PI / 2),
      new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity, depthWrite: false }),
    );
    return kit.add(mesh);
  };
  clear(R, 0.24);
  const coat = clear(R * 2.1, 0.16, ROD.long * 0.999);
  const rim = (x: number, r: number) =>
    Array.from({ length: 64 }, (_, i) =>
      [i, i + 1].map((n) => [x, r * Math.cos((n * Math.PI) / 32), r * Math.sin((n * Math.PI) / 32)] as const),
    ).flat();
  kit.lines([...rim(X, R), ...rim(-X, R)], 'line');
  kit.solid({ shade: [new BoxGeometry(0.4, 0.3, 0.3).translate(X - 0.42, 0, 0)] });
  // The beam gets thinner as it loses light.
  const beams = [7, 5, 3.5, 2.2, 1.2].map((width) => kit.curve(60, red, width));
  const lost = kit.moving(60, 'ink');
  const pulse = kit.dots(3, 0.17, 'ink');
  return {
    draw(s, p) {
      coat.visible = p.around > 0;
      (coat.material as MeshLambertMaterial).color.copy(kit.color(p.around === 1 ? 'field' : 'shade'));
      const slope = Math.tan(p.tilt);
      const outside = (GLASS / (AROUND[p.around] ?? 1)) * Math.cos(p.tilt);
      // The corners of the way: from the left end up, and then from wall to wall.
      const corners: [number, number][] = [[X, 0]];
      let [x, y, up] = [X, 0, 1];
      lost.wipe();
      let strength = 1;
      const strong: number[] = [];
      for (let i = 0; i < 60; i++) {
        const next = slope > 1e-6 ? x + (up * R - y) / slope / up : Infinity;
        strong.push(strength);
        if (next >= -X) {
          corners.push([-X, y + up * slope * (-X - x)]);
          break;
        }
        [x, y] = [next, up * R];
        corners.push([x, y]);
        if (outside < 1) {
          // It bends away from the wall's upright line.
          const [along, out] = [outside, Math.sqrt(1 - outside * outside)];
          const long = 0.35 + 0.75 * Math.sqrt(strength * (1 - s.keeps));
          const pale = kit.color('ground').lerp(red, Math.min(1, 0.15 + 1.6 * Math.sqrt(strength * (1 - s.keeps))));
          lost.line(x, y, 0, x + along * long, y + up * out * long, 0, pale);
        }
        strength *= s.keeps;
        up = -up;
      }
      lost.show();
      const steps = [0.6, 0.25, 0.08, 0.02, 0];
      for (const [n, beam] of beams.entries()) {
        const [most, least] = [n ? (steps[n - 1] ?? 1) : 2, steps[n] ?? 0];
        const way: number[] = [];
        for (const [i, share] of strong.entries()) {
          if (share > most || share <= least) continue;
          const [from, to] = [corners[i], corners[i + 1]];
          if (!from || !to) continue;
          if (!way.length) way.push(...from, 0);
          way.push(...to, 0);
        }
        beam.visible = way.length > 3;
        if (beam.visible) beam.through(way);
      }
      // Light packets on their way.
      const whole = ROD.long / Math.cos(p.tilt);
      for (let i = 0; i < 3; i++) {
        let left = ((s.gone * 2.2 + i / 3) % 1) * whole;
        let at: [number, number] = [X, 0];
        let much = 1;
        for (let n = 1; n < corners.length; n++) {
          const [a, b] = [corners[n - 1] ?? at, corners[n] ?? at];
          const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
          much = strong[n - 1] ?? 0;
          if (left <= long) {
            at = [a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long];
            break;
          }
          left -= long;
        }
        pulse.put(i, at[0], at[1], 0.03);
        pulse.color(i, kit.color('ground').lerp(red, much ** 0.4));
      }
      pulse.show();
    },
  };
};
export default idea;
