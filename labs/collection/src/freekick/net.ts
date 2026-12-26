import { GOAL } from '@nablara/sim/ball-flight';
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, LineBasicMaterial, LineSegments } from 'three';
import { PITCH } from './index.ts';

/** Between two strings of the net, m. Real ones have about 12 cm, which would be a grey veil from here. */
const MESH = 0.244;
/** So far around the ball the net gives way with it, m. */
const ROUND = 0.55;

/** The net of the goal, in metres. It bulges where the ball pushes it, by as much as the physics says. */
export class Net extends LineSegments<BufferGeometry, LineBasicMaterial> {
  private readonly rest: Float32Array;
  /** Which way each point can be pushed: 0 to the back, 1 up, 2 to the side. */
  private readonly way: Uint8Array;
  private bulges = false;

  constructor() {
    const [half, high, deep, front] = [GOAL.width / 2 + GOAL.post, GOAL.height + GOAL.post, GOAL.depth, PITCH.goal];
    const at: number[] = [];
    const way: number[] = [];
    /** One side of the net: `place` puts a point of it into the world. */
    const side = (across: number, down: number, axis: number, place: (u: number, v: number) => number[]) => {
      const [m, n] = [Math.round(across / MESH), Math.round(down / MESH)];
      for (let i = 0; i <= m; i++)
        for (let j = 0; j <= n; j++)
          for (const [k, l] of [
            [i + 1, j],
            [i, j + 1],
          ] as const) {
            if (k > m || l > n) continue;
            at.push(...place(i / m, j / n), ...place(k / m, l / n));
            way.push(axis, axis);
          }
    };
    side(2 * half, high, 0, (u, v) => [front + deep, v * high, (2 * u - 1) * half]);
    side(2 * half, deep, 1, (u, v) => [front + v * deep, high, (2 * u - 1) * half]);
    for (const z of [-half, half]) side(deep, high, 2, (u, v) => [front + u * deep, v * high, z]);
    const rest = new Float32Array(at);
    const geometry = new BufferGeometry();
    const now = new BufferAttribute(rest.slice(), 3);
    now.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', now);
    super(geometry, new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62 }));
    this.rest = rest;
    this.way = new Uint8Array(way);
    this.frustumCulled = false;
  }

  /** `ball` is the middle of the ball, and `from` says whether it came from inside. */
  push([x = 0, y = 0, z = 0]: readonly number[], radius: number, inside: boolean): void {
    const [half, back] = [GOAL.width / 2, PITCH.goal + GOAL.depth];
    const near = x > PITCH.goal && x < back + 1.5 && y < GOAL.height + 1.5 && Math.abs(z) < half + 1.5;
    // How far the ball stands past each side of the net, seen from where it came from.
    const past = inside
      ? [x + radius - back, y + radius - GOAL.height, Math.abs(z) + radius - half]
      : [x - radius - back, y - radius - GOAL.height, Math.abs(z) - radius - half];
    const pushes = near && past.some((p, i) => (inside ? p > 0 : p < 0 && p > -1 && this.alone(past, i)));
    if (!pushes && !this.bulges) return;
    this.bulges = pushes;
    const at = this.geometry.getAttribute('position') as BufferAttribute;
    const array = at.array as Float32Array;
    array.set(this.rest);
    if (pushes)
      for (let i = 0; i < this.way.length; i++) {
        const axis = this.way[i] as number;
        const deep = past[axis] as number;
        if (inside ? deep <= 0 : !(deep < 0 && deep > -1 && this.alone(past, axis))) continue;
        const [px, py, pz] = [this.rest[3 * i], this.rest[3 * i + 1], this.rest[3 * i + 2]] as [number, number, number];
        if (axis === 2 && pz * z < 0) continue;
        const apart = [axis === 0 ? 0 : px - x, axis === 1 ? 0 : py - y, axis === 2 ? 0 : pz - z];
        const share = Math.exp(-(apart.reduce((sum, a) => sum + a * a, 0) / ROUND ** 2));
        const sign = axis === 2 ? Math.sign(z) : 1;
        array[3 * i + axis] = (array[3 * i + axis] as number) + sign * deep * share;
      }
    at.needsUpdate = true;
  }

  /** From outside the ball leans on one side only: the one it is least far through. */
  private alone(past: readonly number[], axis: number): boolean {
    return past.every((p, i) => p < 0 && (i === axis || p <= (past[axis] as number)));
  }
}
