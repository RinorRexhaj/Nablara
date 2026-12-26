import { orbitMaterial, token } from '@nablara/scene';
import { landBelow } from '@nablara/scene/earth/land-below';
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type Vector3,
} from 'three';
import type { Kit } from './kit.ts';

/** Kilometres. */
const EARTH = 6371;
/** Earth is far too big to stand in a scene. It looks the same when it is smaller and nearer, as long as it moves along. */
const RADIUS = 200;
/** How high the bright edge of the air reaches, km. */
const AIR = 65;

/**
 * Earth as seen from a spacecraft this many kilometres up: in its true proportion, with its horizon at the true angle. Call
 * `follow` for every picture. `at` is the place straight below, and north is toward -z.
 */
export function earthBelow(kit: Kit, height: number, at: [longitude: number, latitude: number], sun: Vector3) {
  const far = RADIUS * (1 + height / EARTH);
  /** The angle around Earth's middle from the place below to the horizon. */
  const edge = Math.acos(EARTH / (EARTH + height));
  const map = landBelow(at, edge * 1.12);
  const material = orbitMaterial(map, edge * 1.12, sun, {
    sea: token('--world-body'),
    shore: token('--world-lit'),
    land: token('--world-land'),
    air: token('--world-lit'),
  });
  material.addEventListener('dispose', () => map.dispose());
  const ground = new Mesh(new SphereGeometry(RADIUS, 160, 60, 0, 2 * Math.PI, 0, edge * 1.1), material);
  ground.position.y = -far;
  const earth = kit.add(new Group().add(ground, airAbove(edge, height, far)));
  for (const each of earth.children) {
    each.renderOrder = -1; // behind everything else, however close it really is
    each.frustumCulled = false;
  }
  return { earth, follow: () => void earth.position.copy(kit.camera.position) };
}

/** The thin bright band of air above the horizon, all around the viewer. */
function airAbove(edge: number, height: number, far: number): Mesh {
  const [rows, columns] = [10, 160];
  const at: number[] = [];
  const paint: number[] = [];
  const faces: number[] = [];
  const color = token('--world-lit');
  const distance = far * Math.sin(edge);
  for (let i = 0; i <= rows; i++) {
    const up = ((i / rows) * AIR * 2.2) / (EARTH + height);
    // The line of sight that passes this high above the ground.
    const down = Math.acos(Math.min(1, EARTH / (EARTH + height) + up));
    const light = Math.exp((-3.2 * i) / rows) * (1 - i / rows);
    const shade = color
      .clone()
      .lerp(new Color(0xffffff), 0.55 * light)
      .multiplyScalar(light);
    for (let n = 0; n <= columns; n++) {
      const around = (2 * Math.PI * n) / columns;
      at.push(
        distance * Math.cos(down) * Math.cos(around),
        -distance * Math.sin(down),
        distance * Math.cos(down) * Math.sin(around),
      );
      shade.toArray(paint, paint.length);
      if (i < rows && n < columns) {
        const here = i * (columns + 1) + n;
        faces.push(here, here + 1, here + columns + 1, here + 1, here + columns + 2, here + columns + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(paint, 3));
  geometry.setIndex(faces);
  const material = new MeshBasicMaterial({
    vertexColors: true,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: 2,
  });
  return new Mesh(geometry, material);
}
