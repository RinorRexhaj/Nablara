import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { Arrows, type Point } from '@nablara/scene/pieces';
import type { NeedleState, PlaceParams } from '@nablara/sim/magnets';
import { TorusGeometry, Vector3 } from 'three';
import { compassNeedle } from './needle.ts';

const RING = 0.3;
/** How far from the middle of Earth the compass is, in Earth's radii. */
const OUT = 1.42;
const X = new Vector3(1, 0, 0);
/** The way that the compass can go: from the south end to the north end. */
const WAY = Array.from({ length: 97 }, (_, i): Point => {
  const turn = (Math.PI * i) / 96 - Math.PI / 2;
  return [OUT * Math.cos(turn), OUT * Math.sin(turn), 0];
});
/**
 * So near to the middle or to an end, the compass that is carried goes there. A finger can't aim at one degree. And seen a little
 * from above, the way comes back up before its south end, so nobody could get there by pulling down.
 */
const [LEVEL, POLE] = [(4 * Math.PI) / 180, (12 * Math.PI) / 180];
/** How far one mark on a field line is from the next, and how far it runs in a second. */
const [GAP, FAST] = [0.42, 0.32];
const LINES = [1.35, 2, 3.4];
const TURNS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/** A line of the field: r = L cos² of the angle from the equator. */
class FieldLine {
  readonly size: number;
  readonly end: number;
  /** How long the line is up to each of these angles, from its south end. */
  private readonly far: number[] = [0];
  private static readonly PARTS = 96;

  constructor(size: number) {
    this.size = size;
    this.end = Math.acos(Math.sqrt(1 / size));
    for (let i = 1; i <= FieldLine.PARTS; i++) {
      const [[x0, y0], [x1, y1]] = [this.at(this.angle(i - 1)), this.at(this.angle(i))];
      this.far.push((this.far[i - 1] as number) + Math.hypot(x1 - x0, y1 - y0));
    }
  }
  get long(): number {
    return this.far[FieldLine.PARTS] as number;
  }
  /** Out from the axis, and up. */
  at(angle: number): [number, number] {
    const r = this.size * Math.cos(angle) ** 2;
    return [r * Math.cos(angle), r * Math.sin(angle)];
  }
  /** The angle at a length along the line. */
  after(length: number): number {
    let i = 1;
    while (i < FieldLine.PARTS && (this.far[i] as number) < length) i++;
    const [from, to] = [this.far[i - 1] as number, this.far[i] as number];
    return this.angle(i - 1 + (length - from) / (to - from));
  }
  private angle(i: number): number {
    return this.end * ((2 * i) / FieldLine.PARTS - 1);
  }
}

const world: SceneMaker<PlaceParams, NeedleState> = (kit) => {
  kit.stars(900);
  // Europe and Africa lie on the right edge, under the compass.
  const globe = earth(kit, { up: 'magnet', facing: -75, sun: [1.5, 2, 4] });
  globe.scale.setScalar(0.98);
  const field = LINES.map((size) => new FieldLine(size));
  const ends: Point[] = [];
  for (const turn of TURNS)
    for (const line of field) {
      const at = (i: number): Point => {
        const [out, up] = line.at(line.end * (i / 24 - 1));
        return [out * Math.cos(turn), up, out * Math.sin(turn)];
      };
      for (let i = 0; i < 48; i++) ends.push(at(i), at(i + 1));
    }
  kit.lines(ends, 'field', 0.6);
  const counts = field.map(({ long }) => Math.max(2, Math.round(long / GAP)));
  const marks = kit.add(new Arrows(TURNS.length * counts.reduce((a, b) => a + b, 0), kit.color('field'), 1.5));

  // On the night side they would be black.
  marks.material.emissive.copy(kit.color('field')).multiplyScalar(0.55);

  const needle = compassNeedle(kit, RING * 0.88, 'land');
  const ring = kit.solid({ ink: [new TorusGeometry(RING, 0.018, 12, 56)] }, { edge: null });
  const foot = kit.moving(1, 'ink');
  const way = new Vector3();
  // The compass can be carried along the edge of the globe.
  const hold = kit.handle(
    {
      at: new Vector3(),
      reach: RING,
      track: { path: WAY },
      set: ({ x, y }) => {
        const latitude = Math.atan2(y, x);
        if (Math.abs(latitude) < LEVEL) return { latitude: 0 };
        if (Math.abs(latitude) > Math.PI / 2 - POLE) return { latitude: (Math.sign(latitude) * Math.PI) / 2 };
        return { latitude };
      },
    },
    WAY.slice(1).flatMap((to, i) => [WAY[i] as Point, to]),
  );
  // How far the marks have run, and which way they run now: from −1 to 1.
  let [run, speed, last] = [0, 1, 0];
  return {
    begin(_, p) {
      [run, speed, last] = [0, p.way, 0];
    },
    draw(s, p, time) {
      const [cos, sin] = [Math.cos(p.latitude), Math.sin(p.latitude)];
      needle.position.set(OUT * cos, OUT * sin, 0);
      ring.position.copy(needle.position);
      hold.at.copy(needle.position);
      foot.wipe();
      foot.line(cos, sin, 0, (OUT - RING) * cos, (OUT - RING) * sin, 0);
      foot.show();
      // Angle 0 is north along the ground, and a quarter turn is straight down.
      const [north, down] = [Math.cos(s.angle), Math.sin(s.angle)];
      way.set(-north * sin - down * cos, north * cos - down * sin, 0);
      needle.quaternion.setFromUnitVectors(X, way);

      const passed = Math.max(0, time - last);
      last = time;
      // While time stands still, the marks point the new way at once. Otherwise they slow down first and turn round.
      speed = passed ? speed + (p.way - speed) * (1 - Math.exp(-passed / 0.35)) : p.way;
      run += speed * FAST * passed;
      marks.wipe();
      for (const [n, line] of field.entries()) {
        const count = counts[n] as number;
        const gap = line.long / count;
        for (let i = 0; i < count; i++) {
          const length = (((i * gap + run) % line.long) + line.long) % line.long;
          const angle = line.after(length);
          const [out, up] = line.at(angle);
          const [out2, up2] = line.at(angle + 0.01);
          // Marks grow at one end of the line and shrink at the other. While they turn round, they shrink to nothing.
          const size = Math.min(1, length / 0.12, (line.long - length) / 0.12) * Math.min(1, Math.abs(speed) * 1.6);
          const sign = Math.sign(speed);
          for (const turn of TURNS) {
            const [c, z] = [Math.cos(turn), Math.sin(turn)];
            marks.put(
              out * c,
              up,
              out * z,
              sign * (out2 - out) * c,
              sign * (up2 - up),
              sign * (out2 - out) * z,
              0.17 * size,
            );
          }
        }
      }
      marks.done();
    },
  };
};
export default world;
