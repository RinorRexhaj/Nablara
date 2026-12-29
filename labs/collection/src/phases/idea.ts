import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import type { PhaseParams, PhaseState } from '@nablara/sim/moon';
import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { MoonFace } from '../shared/moon-face.ts';
import { BOARD, boardAt, daysAt, EARTH, MOON, moonAt, NAME, ROUND, SHADOW, WAY } from './layout.ts';

const FULL = Math.PI;
/** About half the width of a name, px. */
const HALF = 32;

const idea: SceneMaker<PhaseParams, PhaseState> = (kit) => {
  kit.bench(-0.5, 2.4, 1.8, 0.4);
  const gold = new Color('#e8a21c');
  const rays = kit.moving(24, 'ink');
  for (const z of [-1.4, -0.95, -0.5, 0, 0.5, 0.95, 1.4]) {
    rays.line(-2.35, 0, z, -1.7, 0, z, gold);
    for (const side of [-1, 1]) rays.line(-1.7, 0, z, -1.8, 0, z + side * 0.055, gold);
  }
  rays.show();
  earth(kit, { sun: null }).scale.setScalar(EARTH);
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
  night(EARTH * 1.015);
  const moon = kit.ball(MOON, new Color('#f6f7f2'), { detail: 40 });
  const dark = night(MOON * 1.01);
  dark.material.opacity = 0.9;
  // The Moon's way: thin on the side of the Sun, and thick over the night side of Earth.
  kit.lines(
    ROUND.slice(1).flatMap((to, i) => ((ROUND[i] ?? to)[0] + to[0] < 0 ? [ROUND[i] ?? to, to] : [])),
    'shade',
  );
  const thick = Array.from({ length: 49 }, (_, i) => moonAt(FULL / 2 + (i * Math.PI) / 48));
  kit.curve(48, 'ink', 3).through(thick.flat());
  const names = [
    { angle: 0, text: 'New moon' },
    { angle: FULL, text: 'Full moon' },
    { angle: 1.25 * FULL, text: 'Night side' },
  ].map(({ angle, text }) => ({
    at: new Vector3(...moonAt(angle)),
    inside: angle % FULL === 0,
    label: kit.label(text, [0, 0, 0]),
  }));
  const hidden = new Set<Vector3>();
  kit.names.isHidden = (at) => hidden.has(at);
  for (const angle of [0, FULL]) kit.ball(0.045, 'ink', { lit: false, detail: 16 }).position.set(...moonAt(angle));

  // Earth's shadow gets narrower only very slowly.
  const shadow = new Mesh(
    new CylinderGeometry(EARTH * 0.93, EARTH, SHADOW, 40, 1, true).rotateZ(-Math.PI / 2).translate(SHADOW / 2, 0, 0),
    new MeshBasicMaterial({ color: kit.color('ink'), transparent: true, opacity: 0.3, depthWrite: false }),
  );
  kit.add(shadow);
  const sight = kit.moving(40, 'field');
  // The view from Earth, on a dark board. It always faces you and stands to the right of the rest, from wherever you look. So
  // neither the Moon nor the shadow ever comes near it.
  const board = kit.add(new Group());
  const face = new MoonFace(kit, 0.62);
  face.position.z = 0.02;
  board.add(new Mesh(new CircleGeometry(BOARD.size, 64), new MeshBasicMaterial({ color: kit.color('ink') })), face);
  board.traverse((part) => {
    // Nothing is drawn over it, not even the lines of the floor.
    const { material } = part as { material?: Material };
    if (!material) return;
    Object.assign(material, { depthTest: false, transparent: true });
    part.renderOrder = 5 + part.position.z;
  });
  const title = kit.label('From Earth', [0, 0, 0]);
  const hand = kit.handle({
    at: new Vector3(),
    reach: MOON,
    track: { path: ROUND },
    set: (at) => ({ age: daysAt(at) }),
  });
  const [right, up, off] = [new Vector3(), new Vector3(), new Vector3()];
  return {
    draw(s, p) {
      moon.position.set(...moonAt(s.angle));
      dark.position.copy(moon.position);
      hand.at.copy(moon.position);
      shadow.visible = p.shadow === 1;
      kit.camera.updateMatrixWorld();
      right.setFromMatrixColumn(kit.camera.matrixWorld, 0);
      up.setFromMatrixColumn(kit.camera.matrixWorld, 1);
      boardAt(right, up, board.position);
      board.quaternion.copy(kit.camera.quaternion);
      title.copy(board.position).addScaledVector(up, NAME);
      hidden.clear();
      const half = HALF * kit.pixel;
      const room = 2 * half < WAY - MOON - EARTH - 0.1;
      for (const { at, inside, label } of names) {
        // Beside the way, between it and Earth. On a phone there is no room for that, so they stand above it.
        if (inside && room)
          label
            .copy(at)
            .multiplyScalar((WAY - MOON - 0.04 - half) / WAY)
            .addScaledVector(up, 0.16);
        else label.copy(at).addScaledVector(up, 0.32);
        const [aside, above] = [right, up].map((way) => Math.abs(off.copy(label).sub(moon.position).dot(way)));
        const [x, y] = [right, up].map((way) => label.dot(way));
        const behind = off.copy(label).cross(right).dot(up) > 0 && Math.hypot(x ?? 0, y ?? 0) < EARTH + 0.1;
        // The Moon passes where a name stands, and what is behind Earth has none.
        if (behind || ((aside ?? 0) < MOON + half && (above ?? 0) < MOON + 0.07)) hidden.add(label);
      }
      face.show(s.angle);
      sight.wipe();
      const [from, to] = [EARTH + 0.04, WAY - MOON - 0.04];
      const [x, , z] = moon.position.toArray().map((v) => v / WAY) as [number, number, number];
      for (let i = 0; i < 9; i++) {
        const [a, b] = [from + ((to - from) * i) / 9, from + ((to - from) * (i + 0.55)) / 9];
        sight.line(a * x, 0, a * z, b * x, 0, b * z);
      }
      sight.show();
    },
  };
};
export default idea;
