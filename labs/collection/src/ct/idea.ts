import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet } from '@nablara/scene/pieces';
import { type BoxParams, type BoxState, EYES, SIDE } from '@nablara/sim/ct';
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';

/** One unit of the slice, and where the box and the picture lie. */
const U = 0.86;
const [BOX, PICTURE] = [-1.42, 1.36];
/** How far the lamp and the detector are from the middle, and how high the rays run. */
const [FAR, HIGH] = [1.12, 0.3];
const RAYS = 23;

const idea: SceneMaker<BoxParams, BoxState> = (kit) => {
  kit.bench(-0.02, 2.75, 1.5, 0.25);
  const things = kit.add(new Group());
  things.position.set(BOX, 0, 0);
  // The slice has its x to the right and its y away from you.
  const at = (x: number, y: number) => [x * U, HIGH, -y * U] as const;
  things.add(
    kit.solid(
      {
        plus: [
          new TorusGeometry(0.21 * U, 0.06 * U, 16, 48).rotateX(Math.PI / 2).translate(...at(-0.34, 0.3)),
          new SphereGeometry(0.1 * U, 24, 16).translate(...at(0.36, 0.34)),
          new SphereGeometry(0.06 * U, 20, 14).translate(...at(0.52, 0.06)),
          new SphereGeometry(1, 32, 20)
            .scale(0.42 * U, 0.085 * U, 0.085 * U)
            .rotateY(0.3)
            .translate(...at(0.08, -0.42)),
        ],
      },
      { edge: null },
    ),
  );
  const cover = new MeshLambertMaterial({ color: kit.color('body'), transparent: true, side: DoubleSide });
  const box = kit.add(new Mesh(new CylinderGeometry(0.8 * U, 0.8 * U, 2 * HIGH, 64), cover));
  box.position.set(BOX, HIGH, 0);
  box.renderOrder = 2;
  const machine = kit.add(new Group());
  machine.position.set(BOX, 0, 0);
  machine.add(
    kit.solid(
      {
        shade: [new BoxGeometry(1.5, 0.22, 0.12).translate(0, HIGH, FAR + 0.06)],
        ink: [new BoxGeometry(1.7, 0.3, 0.06).translate(0, HIGH, -FAR - 0.03)],
      },
      { edge: null },
    ),
  );
  const rays = kit.moving(2 * RAYS, 'push', 0.85);
  rays.position.set(BOX, HIGH, 0);
  const curve = kit.curve(EYES, 'field', 4);
  curve.position.set(BOX, HIGH, 0);
  const picture = kit.add(new Sheet(SIDE, SIDE, 2 * U * 1.24, 2 * U * 1.24));
  picture.rotation.x = -Math.PI / 2;
  picture.position.set(PICTURE, 0.02, 0);
  kit.label('Box', [BOX, 2 * HIGH + 0.14, 0]);
  kit.label('Picture', [PICTURE, 0.05, 2 * U * 0.62 + 0.14]);
  const paint = kit.range('ground', 'ink', 120);
  let shown = '';
  return {
    draw(s, p) {
      cover.opacity = p.open ? 0.16 : 1;
      cover.depthWrite = !p.open;
      // The eyes of the detector lie along (cos, sin) of the turn, and the rays run across it.
      machine.rotation.y = s.turn;
      const [c, n] = [Math.cos(s.turn), Math.sin(s.turn)];
      const spot = (off: number, along: number): [number, number, number] => [
        off * c - along * n,
        0,
        -(off * n + along * c),
      ];
      rays.wipe();
      for (let i = 0; i < RAYS; i++) {
        const off = ((i - (RAYS - 1) / 2) / ((RAYS - 1) / 2)) * 0.72;
        const [a, b] = [spot(off, -FAR), spot(off, FAR)];
        rays.line(...a, ...b);
      }
      rays.show();
      // The shadow is a hill on the detector.
      const points: number[] = [];
      for (let i = 0; i <= EYES; i++) {
        const off = (((i - EYES / 2) * 2) / SIDE) * U * 0.8;
        if (Math.abs(off) > 0.84) continue;
        points.push(...spot(off, FAR + 0.09 + (s.shadow[Math.min(i, EYES - 1)] ?? 0) * 0.42));
      }
      curve.through(points);
      const now = `${s.taken} ${p.directions} ${p.sharp}`;
      if (now === shown) return;
      shown = now;
      const part = Math.max(1, s.taken) / p.directions;
      let most = 1e-9;
      if (!p.sharp) for (const v of s.picture) most = Math.max(most, v);
      picture.show((i, j) => [paint((s.picture[j * SIDE + i] ?? 0) / (p.sharp ? Math.max(0.35, part) : most)), 1]);
    },
  };
};
export default idea;
