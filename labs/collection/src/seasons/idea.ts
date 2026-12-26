import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { NORTH, onItsWay, STRETCH, YEAR, type YearParams, type YearState } from '@nablara/sim/sunpath';
import { Color, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';

const [FAR, SIZE, SUN] = [1.95, 0.44, 0.3];
const PIECES = 60;
/** Where Earth stands for an angle since the start of spring. In June it is on the left, and its axis leans to the right. */
const stands = (angle: number, far: number, out: Vector3) =>
  out.set(-Math.sin(angle), 0, -Math.cos(angle)).multiplyScalar(FAR * far);

const idea: SceneMaker<YearParams, YearState> = (kit) => {
  kit.bench(-0.75, 3.2, 2.4, 0.4);
  const gold = new Color('#f0a81c');
  kit.ball(SUN, gold, { lit: false });
  const ball = earth(kit, { sun: null });
  ball.scale.setScalar(SIZE);
  // The side that is turned away from the Sun is dark.
  const night = new Mesh(
    new SphereGeometry(SIZE * 1.02, 56, 32, 0, Math.PI),
    new MeshBasicMaterial({ color: kit.color('ink'), transparent: true, opacity: 0.42, depthWrite: false }),
  );
  kit.add(night);
  const axis = kit.rod(0.012, 'ink');
  const way = kit.moving(120, 'shade');
  const rays = kit.moving(5, 'ink');
  const days = [kit.curve(PIECES, 'plus', 4), kit.curve(PIECES, 'plus', 4)] as const;
  const nights = kit.moving(PIECES * 2, 'soft');
  const spot = new Vector3();
  for (const [name, angle, x, z] of [
    ['March', 0, 0.62, -0.05],
    ['June', 90, 0.02, 0.86],
    ['September', 180, 0.8, 0.05],
    ['December', 270, -0.02, 0.86],
  ] as const) {
    stands((angle * Math.PI) / 180, 1, spot);
    kit.label(name, [spot.x + x, 0, spot.z + z]);
  }
  const [place, sun, up, side, noon, point] = Array.from({ length: 6 }, () => new Vector3()) as [
    Vector3,
    Vector3,
    Vector3,
    Vector3,
    Vector3,
    Vector3,
  ];
  return {
    draw(s, p) {
      stands(s.angle, s.far, place);
      sun.copy(place).normalize().negate();
      ball.position.copy(place);
      ball.rotation.z = -p.tilt;
      night.position.copy(place);
      night.rotation.y = Math.atan2(-sun.x, -sun.z);
      up.set(Math.sin(p.tilt), Math.cos(p.tilt), 0);
      const tip = up.clone().multiplyScalar(SIZE * 1.45);
      axis.between(place.clone().sub(tip).toArray(), place.clone().add(tip).toArray());
      way.wipe();
      for (let i = 0; i < 120; i++) {
        const [a, b] = [
          onItsWay((i * YEAR) / 120, p.real ? STRETCH : 0),
          onItsWay(((i + 1) * YEAR) / 120, p.real ? STRETCH : 0),
        ];
        stands(a.angle, a.far, spot);
        stands(b.angle, b.far, point);
        way.line(spot.x, 0, spot.z, point.x, 0, point.z);
      }
      way.show();
      rays.wipe();
      for (const i of [-1, -0.5, 0, 0.5, 1]) {
        const from = spot.copy(sun).multiplyScalar(-SUN * 1.15);
        const to = point.copy(place).addScaledVector(sun, SIZE * 1.1);
        rays.line(from.x, i * SUN * 0.6, from.z, to.x, i * SIZE * 0.8, to.z, gold);
      }
      rays.show();
      // The way of each place around the axis: the part in the light is drawn thick.
      side.crossVectors(up, sun).normalize();
      noon.crossVectors(side, up).normalize();
      nights.wipe();
      for (const [n, day] of days.entries()) {
        const north = n ? -NORTH : NORTH;
        const half = ((n ? s.south : s.north) / 24) * Math.PI;
        const at = (turn: number, out: Vector3) =>
          out
            .copy(up)
            .multiplyScalar(Math.sin(north))
            .addScaledVector(noon, Math.cos(north) * Math.cos(turn))
            .addScaledVector(side, Math.cos(north) * Math.sin(turn))
            .multiplyScalar(SIZE * 1.035)
            .add(place);
        const points: number[] = [];
        if (half > 0)
          for (let i = 0; i <= PIECES; i++) points.push(...at(-half + (2 * half * i) / PIECES, spot).toArray());
        day.visible = half > 0;
        if (half > 0) day.through(points);
        for (let i = 0; i < PIECES; i++) {
          const dark = 2 * (Math.PI - half);
          at(half + (dark * i) / PIECES, spot);
          at(half + (dark * (i + 1)) / PIECES, point);
          nights.line(spot.x, spot.y, spot.z, point.x, point.y, point.z);
        }
      }
      nights.show();
    },
  };
};
export default idea;
