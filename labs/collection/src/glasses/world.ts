import type { SceneMaker } from '@nablara/lab/kit';
import { between, Sheet } from '@nablara/scene/pieces';
import {
  EYE,
  EYE_LENGTH,
  EYE_STRENGTH,
  GLASS,
  GLASSES_GAP,
  type GlassesParams,
  type GlassesState,
  PUPIL,
  RAYS,
  STOPS,
} from '@nablara/sim/lens';
import { BoxGeometry, DoubleSide, Mesh, MeshLambertMaterial, RingGeometry, SphereGeometry, TorusGeometry } from 'three';
import { lensShape } from './lens-shape.ts';
import { blurred, card, SIZE } from './letters.ts';

/** One scene unit is one centimetre. */
const UNIT = 0.01;
const FRONT = GLASSES_GAP / UNIT;

const world: SceneMaker<GlassesParams, GlassesState> = (kit) => {
  kit.light([-3, 4, 5], 0.9);
  const see = (role: 'soft' | 'lit', opacity: number) =>
    new MeshLambertMaterial({
      color: kit.color(role),
      transparent: true,
      opacity,
      side: DoubleSide,
      depthWrite: false,
    });
  const glass = kit.add(new Mesh(lensShape(0, 1, 0.1), see('lit', 0.42)));
  kit.solid(
    {
      soft: [
        new TorusGeometry(1.24, 0.05, 10, 56).rotateY(Math.PI / 2),
        new BoxGeometry(2.6, 0.1, 0.05).translate(1.3, 0.45, -1.24),
      ],
    },
    { edge: null },
  );
  // The back half of the ball, cut open toward the viewer.
  const back = kit.add(new Mesh(new SphereGeometry(1, 48, 32, Math.PI, Math.PI), see('soft', 0.3)));
  const seeing = kit.add(
    new Mesh(
      new SphereGeometry(1, 40, 28, Math.PI * 1.02, Math.PI * 0.72, 0.62, 1.9),
      new MeshLambertMaterial({ color: kit.color('land'), side: DoubleSide }),
    ),
  );
  const rim = kit.curve(80, 'soft', 2);
  const iris = kit.add(new Mesh(new RingGeometry(PUPIL / UNIT, 0.6, 40).rotateY(Math.PI / 2), see('lit', 0.9)));
  const radius = (EYE - 1) / EYE_STRENGTH / UNIT;
  const front = kit.add(
    new Mesh(
      new SphereGeometry(radius * 1.02, 32, 20, 0, Math.PI * 2, 0, 1.15).rotateZ(Math.PI / 2),
      see('soft', 0.25),
    ),
  );
  front.position.x = FRONT + radius;
  const rays = kit.moving(RAYS * STOPS, 'going', 0.8);
  const sharp = card();
  const seen = kit.add(new Sheet(SIZE, SIZE, 1.5, 1.5));
  seen.position.set(-1.6, 1.5, -1.2);
  kit.label('What this eye sees', [-1.6, 0.6, -1.2]);
  kit.label('Glasses', [0, -1.55, 0]);
  const [paper, ink] = [kit.color('ink'), kit.color('ground')];
  const greys = Array.from({ length: 33 }, (_, i) => between(paper, ink, i / 32));
  return {
    begin(s, p) {
      glass.geometry.dispose();
      glass.geometry = lensShape((p.glasses / (2 * (GLASS - 1))) * UNIT, 1.2, 0.002 / UNIT);
      const length = s.length / UNIT;
      const high = (EYE_LENGTH / UNIT / 2) * 1.02;
      for (const mesh of [back, seeing]) {
        mesh.scale.set(length / 2, high, high);
        mesh.position.x = FRONT + length / 2;
      }
      seeing.scale.multiplyScalar(0.985);
      const outline: number[] = [];
      for (let i = 0; i <= 72; i++) {
        const turn = 0.32 + ((2 * Math.PI - 0.64) * i) / 72;
        outline.push(FRONT + length / 2 - (length / 2) * Math.cos(turn), high * Math.sin(turn), 0);
      }
      rim.through(outline);
      iris.position.x = FRONT + 0.2;
      rays.wipe();
      const stops = Array.from(s.rays, (v) => v / UNIT);
      for (let i = 0; i < RAYS; i++) {
        const ray = stops.slice(i * STOPS * 3, (i + 1) * STOPS * 3);
        // A thing close by is still far outside the picture, so its light is drawn from the edge.
        const [x = 0, y = 0, z = 0] = ray;
        const [x1 = 0, y1 = 0, z1 = 0] = ray.slice(3);
        const share = x < -3 ? (x1 + 3) / (x1 - x) : 1;
        ray.splice(0, 3, x1 + (x - x1) * share, y1 + (y - y1) * share, z1 + (z - z1) * share);
        rays.through(ray);
      }
      rays.show();
      const picture = blurred(sharp, s.blur);
      seen.show((i, j) => [greys[Math.round((picture[(SIZE - 1 - j) * SIZE + i] ?? 0) * 32)] ?? paper, 1]);
    },
    draw() {
      seen.quaternion.copy(kit.camera.quaternion);
    },
  };
};
export default world;
