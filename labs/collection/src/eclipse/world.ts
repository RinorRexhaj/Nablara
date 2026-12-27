import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { covered, EARTH_RADIUS, halfShadow, look, type ShadowParams, type ShadowState } from '@nablara/sim/moon';
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
} from 'three';
import { GLOBE } from './place.ts';

const { radius: R } = GLOBE;
const [X] = GLOBE.at;
/** The Sun as the watcher sees it. */
const SKY = { x: 1.75, y: 0.1, r: 0.55 };
const [OUT, ROUND] = [26, 72];

const world: SceneMaker<ShadowParams, ShadowState> = (kit) => {
  kit.stars(900);
  const globe = earth(kit, { facing: 20, sun: [-0.3, 0.3, 6] });
  globe.scale.setScalar(R);
  globe.position.x = X;
  // The shadow lies on the ball: rings around its middle, pushed onto the surface. It is darker where more of the Sun is hidden.
  const count = (OUT + 1) * ROUND;
  const at = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const paint = new BufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
  const faces: number[] = [];
  for (let i = 0; i < OUT; i++)
    for (let j = 0; j < ROUND; j++) {
      const [a, b] = [i * ROUND + j, i * ROUND + ((j + 1) % ROUND)];
      faces.push(a, a + ROUND, b, b, a + ROUND, b + ROUND);
    }
  const shape = new BufferGeometry().setAttribute('position', at).setAttribute('color', paint).setIndex(faces);
  const shadow = new Mesh(shape, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  shadow.frustumCulled = false;
  shadow.position.x = X;
  shadow.renderOrder = 3;
  const mark = new Mesh(new RingGeometry(0.045, 0.062, 40), new MeshBasicMaterial({ color: kit.color('push') }));
  mark.renderOrder = 4;
  kit.add(shadow, mark);
  // The view from the marked place.
  const gold = new Color('#ffdf9e');
  const corona = kit.shine(SKY.r * 5.4, new Color('#dfe9ff'), 0);
  const glare = kit.shine(SKY.r * 4.6, gold, 0);
  const flat = (radius: number, color: Color, z: number) => {
    const disc = new Mesh(new CircleGeometry(radius, 96), new MeshBasicMaterial({ color }));
    disc.position.set(SKY.x, SKY.y, z);
    return kit.add(disc);
  };
  flat(SKY.r, gold, 0.02);
  const moon = flat(1, new Color('#060a10'), 0.04);
  for (const light of [corona, glare]) light.position.set(SKY.x, SKY.y, -0.6);
  kit.label('From the mark', [SKY.x, SKY.y - 1.05, 0]);
  return {
    draw(s, p) {
      const middle = [s.along / EARTH_RADIUS, p.aside] as const;
      const wide = halfShadow(p.far) / EARTH_RADIUS;
      for (let i = 0; i <= OUT; i++) {
        // Rings lie closer together near the middle, where the full shadow is.
        const off = wide * (i / OUT) ** 2;
        for (let j = 0; j < ROUND; j++) {
          const turn = (j * 2 * Math.PI) / ROUND;
          let [x, y] = [middle[0] + off * Math.cos(turn), middle[1] + off * Math.sin(turn)];
          const out = Math.hypot(x, y);
          if (out > 1) [x, y] = [x / out, y / out];
          const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
          const k = i * ROUND + j;
          at.setXYZ(k, x * R * 1.004, y * R * 1.004, z * R * 1.004);
          const seen = look(Math.hypot(x - middle[0], y - middle[1]) * EARTH_RADIUS, p.far - z * EARTH_RADIUS);
          const hidden = covered(seen.large, seen.apart);
          paint.setXYZW(k, 0, 0, 0, hidden >= 0.999 ? 0.97 : 0.72 * hidden);
        }
      }
      at.needsUpdate = paint.needsUpdate = true;
      const north = Math.max(-0.999, Math.min(0.999, p.aside));
      const here = s.here / EARTH_RADIUS;
      mark.position.set(X + here * R, north * R, R * Math.sqrt(Math.max(0, 1 - north ** 2 - here ** 2)) + 0.03);
      globe.rotation.y = s.time * 7.292e-5 - 0.45;
      moon.scale.setScalar(s.large * SKY.r);
      // The Moon comes from the west, which is on the right for someone who looks south.
      const way = s.along - s.here;
      const aside = p.aside - north;
      const off = Math.hypot(way / EARTH_RADIUS, aside) || 1;
      const far = s.apart * SKY.r;
      moon.position.x = SKY.x - (way / EARTH_RADIUS / off) * far;
      moon.position.y = SKY.y + (aside / off) * far;
      moon.visible = s.apart < 1 + s.large;
      const total = s.hidden >= 1 ? 1 : 0;
      corona.material.opacity = 0.95 * total;
      glare.material.opacity = 0.75 * (1 - s.hidden) ** 0.6 * (1 - total);
    },
  };
};
export default world;
