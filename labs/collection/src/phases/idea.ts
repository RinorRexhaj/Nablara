import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import type { PhaseParams, PhaseState } from '@nablara/sim/moon';
import { CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { MoonFace } from '../shared/moon-face.ts';

const X = -0.75;
const [WAY, EARTH, MOON] = [1.3, 0.36, 0.19];
const BOARD = { x: 2.05, y: 0.35, z: -0.1, size: 0.86 };

const idea: SceneMaker<PhaseParams, PhaseState> = (kit) => {
  kit.bench(-0.5, 3, 1.8, 0.4);
  const gold = new Color('#e8a21c');
  const rays = kit.moving(24, 'ink');
  for (const z of [-1.4, -0.95, -0.5, 0, 0.5, 0.95, 1.4]) {
    rays.line(-3.1, 0, z, -2.45, 0, z, gold);
    for (const side of [-1, 1]) rays.line(-2.45, 0, z, -2.55, 0, z + side * 0.055, gold);
  }
  rays.show();
  const globe = earth(kit, { sun: null });
  globe.scale.setScalar(EARTH);
  globe.position.x = X;
  const night = (radius: number) => {
    // The half that faces right, away from the Sun.
    const shape = new SphereGeometry(radius, 48, 28, 0, Math.PI).rotateY(Math.PI / 2);
    return kit.add(
      new Mesh(
        shape,
        new MeshBasicMaterial({ color: kit.color('ink'), transparent: true, opacity: 0.6, depthWrite: false }),
      ),
    );
  };
  night(EARTH * 1.015).position.x = X;
  const moon = kit.ball(MOON, new Color('#f6f7f2'), { detail: 40 });
  const dark = night(MOON * 1.01);
  dark.material.opacity = 0.9;
  const turns = Array.from({ length: 97 }, (_, i) => (i * 2 * Math.PI) / 96);
  kit.lines(
    turns
      .slice(1)
      .flatMap((b, i) => [turns[i] ?? 0, b].map((t) => [X - WAY * Math.cos(t), 0, WAY * Math.sin(t)] as const)),
    'shade',
  );
  // Earth's shadow gets narrower only very slowly.
  const shadow = new Mesh(
    new CylinderGeometry(EARTH * 0.93, EARTH, 2.05, 40, 1, true).rotateZ(-Math.PI / 2).translate(X + 1.025, 0, 0),
    new MeshBasicMaterial({ color: kit.color('ink'), transparent: true, opacity: 0.3, depthWrite: false }),
  );
  kit.add(shadow);
  const sight = kit.moving(40, 'field');
  // The view from Earth, on a dark board that always faces you.
  const board = kit.add(new Group());
  board.position.set(BOARD.x, BOARD.y, BOARD.z);
  const face = new MoonFace(kit, 0.62);
  face.position.z = 0.02;
  board.add(new Mesh(new CircleGeometry(BOARD.size, 64), new MeshBasicMaterial({ color: kit.color('ink') })), face);
  kit.label('From Earth', [BOARD.x, BOARD.y + BOARD.size + 0.34, BOARD.z]);
  return {
    draw(s, p) {
      const [x, z] = [-Math.cos(s.angle), Math.sin(s.angle)];
      moon.position.set(X + WAY * x, 0, WAY * z);
      dark.position.copy(moon.position);
      shadow.visible = p.shadow === 1;
      board.quaternion.copy(kit.camera.quaternion);
      face.show(s.angle);
      sight.wipe();
      const [from, to] = [EARTH + 0.04, WAY - MOON - 0.04];
      for (let i = 0; i < 9; i++) {
        const [a, b] = [from + ((to - from) * i) / 9, from + ((to - from) * (i + 0.55)) / 9];
        sight.line(X + a * x, 0, a * z, X + b * x, 0, b * z);
      }
      sight.show();
    },
  };
};
export default idea;
