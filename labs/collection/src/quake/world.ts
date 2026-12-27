import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { place } from '@nablara/scene/earth';
import { between } from '@nablara/scene/pieces';
import { CORE, fanOfP, fanOfS, INNER, type StationParams, type StationState } from '@nablara/sim/quake';
import {
  CircleGeometry,
  type Color,
  ConeGeometry,
  DirectionalLight,
  HemisphereLight,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Plane,
  Vector3,
} from 'three';
import { front, ways } from '../shared/rays.ts';

/** One unit is Earth's radius. */
const DEGREE = Math.PI / 180;
/** Longitude and latitude of the quake and of Copenhagen, where Inge Lehmann worked. */
const [QUAKE, COPENHAGEN] = [
  [172.2, -41.7],
  [12.6, 55.7],
] as const;

const world: SceneMaker<StationParams, StationState> = (kit) => {
  kit.stars(700);
  const globe = earth(kit, { sun: null, night: [3, 3, 1.2] });
  const lamp = new DirectionalLight(0xffffff, 2.4);
  lamp.position.set(3, 3, 1.2);
  kit.add(lamp, new HemisphereLight(0xffffff, 0x3a4a5c, 0.8));
  // Earth is turned so that the quake is at the top, and the cut goes through Copenhagen.
  const ball = globe.children[0];
  const up = place([...QUAKE]).normalize();
  const right = place([...COPENHAGEN]).normalize();
  const away = Math.acos(right.dot(up)) / DEGREE;
  right.addScaledVector(up, -right.dot(up)).normalize();
  const turn = new Matrix4().makeBasis(right, up, new Vector3().crossVectors(right, up)).transpose();
  ball?.quaternion.setFromRotationMatrix(turn);
  const cut = [new Plane(new Vector3(0, 0, -1), 0)];
  globe.traverse((thing) => {
    if (thing instanceof Mesh || 'isLineSegments' in thing) ((thing as Mesh).material as Material).clippingPlanes = cut;
  });
  const disc = (radius: number, color: Color, z: number) => {
    const mesh = kit.add(new Mesh(new CircleGeometry(radius, 96), new MeshBasicMaterial({ color })));
    mesh.position.z = z;
    return mesh;
  };
  const [dark, lit] = [kit.color('body'), kit.color('lit')];
  disc(1, dark, -0.002);
  disc(CORE, between(dark, lit, 0.28), 0.001);
  const inner = disc(INNER, between(dark, lit, 0.62), 0.003);
  const edges = kit.curve(120, 'lit', 1.5);
  edges.through(
    Array.from({ length: 120 }, (_, i) => [Math.sin(i * 3 * DEGREE), Math.cos(i * 3 * DEGREE), 0.002]).flat(),
    true,
  );
  const rays = kit.moving(9000, 'plus', 0.38);
  const [pink, teal] = [kit.color('plus'), kit.color('minus')];
  const [p, s] = [kit.dots(400, 0.05, 'plus'), kit.dots(300, 0.05, 'minus')];
  kit.label('New Zealand', [0.46, 1.1, 0]);
  const far = away * DEGREE;
  kit.label('Copenhagen', [1.2 * Math.sin(far) + 0.12, 1.12 * Math.cos(far), 0]);
  const marks = kit.dots(2, 0.09, 'ink');
  marks.put(0, 0, 1, 0.01);
  marks.put(1, Math.sin(far), Math.cos(far), 0.01);
  marks.show();
  kit.label('Rock', [0, -0.77, 0.02]);
  kit.label('Liquid', [0, -0.36, 0.02]);
  const solid = kit.label('Solid', [0, 0, 0.02]);
  const station = kit.solid(
    { push: [new ConeGeometry(0.065, 0.15, 20).rotateX(Math.PI).translate(0, 0.085, 0)] },
    { edge: null },
  );
  return {
    draw(state, params) {
      inner.visible = params.inner === 1;
      solid.y = params.inner === 1 ? 0.02 : -99;
      const [fanP, fanS] = [fanOfP(params.inner), fanOfS()];
      rays.wipe();
      ways(rays, fanS, state.time, 3, 0.007, teal);
      ways(rays, fanP, state.time, 3, 0.009, pink);
      rays.show();
      front(s, fanS, state.s, state.time, 0.012);
      front(p, fanP, state.p, state.time, 0.014);
      const turn = params.away * DEGREE;
      const r = 1 + 0.03 * state.shake;
      station.position.set(r * Math.sin(turn), r * Math.cos(turn), 0);
      station.rotation.z = -turn;
    },
  };
};
export default world;
