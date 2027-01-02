import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { faceEarth, Moon } from '@nablara/scene/moon';
import { type BulgeParams, type BulgeState, goneIn, leftOver, MOON_FAR, moonPull } from '@nablara/sim/tides';
import { Color, ConeGeometry, Mesh, MeshLambertMaterial, SphereGeometry, Vector3 } from 'three';

const [EARTH, SEA, MOON] = [0.72, 1, 0.2];
const ARROWS = 12;
const RADIUS = 6.371e6;
const UP = new Vector3(0, 1, 0);
/** The lamp of the drawing stands beside the viewer, up and to the left. The Sun has no part here, so the Moon has no dark side. */
const LAMP = new Vector3(-0.35, 0.55, 1).normalize();
const lamp = new Vector3();
const toEarth = new Vector3();

const idea: SceneMaker<BulgeParams, BulgeState> = (kit) => {
  kit.bench(-2.8, 2.8, 2.8, 0.4);
  const globe = earth(kit, { sun: null });
  globe.scale.setScalar(EARTH);
  const sea = new Mesh(
    new SphereGeometry(SEA, 72, 48),
    new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity: 0.36, depthWrite: false }),
  );
  kit.add(sea);
  const moon = kit.add(new Moon(MOON, { look: 'drawn', night: new Color(0x2c3642), detail: 48 }));
  const island = new Mesh(
    new ConeGeometry(0.1, 0.3, 14).rotateZ(-Math.PI / 2),
    new MeshLambertMaterial({ color: kit.color('plus') }),
  );
  kit.add(island);
  const name = kit.label('Moon', [2.6, 0, 0.35]);
  const arrows = Array.from({ length: ARROWS }, () => kit.arrow('push', 0.065));
  let time = 0;
  // The Moon can be taken round Earth, and nearer or farther.
  const hand = kit.handle({
    at: new Vector3(),
    reach: MOON,
    track: { plane: [0, 1, 0] },
    set: ({ x, z }) => {
      const turn = (Math.atan2(-z, x) - goneIn(time)) / (2 * Math.PI);
      return { round: 2 * Math.PI * (turn - Math.floor(turn)), far: (Math.hypot(x, z) - 1.35) / 1.25 };
    },
  });
  return {
    draw(s, p) {
      time = s.time;
      // From above, Earth turns the other way round than a clock, and so does the Moon.
      globe.rotation.y = s.earth;
      const away = 1.35 + 1.25 * p.far;
      const [cx, cz] = [Math.cos(s.moon), -Math.sin(s.moon)];
      moon.position.set(away * cx, 0, away * cz);
      hand.at.copy(moon.position);
      kit.standBack(Math.max(1, (away + 0.6) / 2.95));
      // The same side always faces Earth.
      faceEarth(toEarth.set(-cx, 0, -cz), UP, moon.quaternion);
      kit.camera.updateMatrixWorld();
      moon.shine(lamp.copy(LAMP).transformDirection(kit.camera.matrixWorld), kit.camera);
      name.set(away * cx, 0, away * cz + MOON + 0.16);
      const high = 0.11 / p.far ** 3;
      sea.rotation.y = s.moon;
      sea.scale.set(1 + high, 1 - high / 2, 1 - high / 2);
      const ground = EARTH + 0.13;
      island.position.set(ground * Math.cos(s.earth), 0, -ground * Math.sin(s.earth));
      island.rotation.y = s.earth;
      const [tidal, whole] = [0.21 / 1.1e-6, 0.4 / 3.32e-5];
      for (const [i, arrow] of arrows.entries()) {
        const turn = (i * 2 * Math.PI) / ARROWS;
        const [x, y] = [RADIUS * Math.cos(turn), RADIUS * Math.sin(turn)];
        const [ax, ay] = p.left ? leftOver(x, y, p.far * MOON_FAR) : moonPull(x, y, p.far * MOON_FAR);
        const scale = p.left ? tidal : whole;
        // Points and pulls are worked out with the Moon on the right. Turn them to where it is.
        const spin = (u: number, v: number) => [u * cx + v * cz, u * cz - v * cx] as const;
        const [px, pz] = spin(Math.cos(turn) * 1.02, Math.sin(turn) * 1.02);
        const [dx, dz] = spin(ax * scale, ay * scale);
        arrow.set(px, 0.02, pz, dx, 0, dz);
      }
    },
  };
};
export default idea;
