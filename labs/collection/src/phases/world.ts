import type { SceneMaker } from '@nablara/lab/kit';
import type { Clothes, FigureModel, Pose } from '@nablara/scene/figure';
import { faceEarth, Moon } from '@nablara/scene/moon';
import { Orb, type Point, person, repaint, sky, stars } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import { lit, type MoonSkyParams, type MoonSkyState } from '@nablara/sim/moon';
import {
  AdditiveBlending,
  type BufferAttribute,
  Color,
  DirectionalLight,
  HemisphereLight,
  type Material,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { ROUGH, WAVES } from '../bluesky/size.ts';
import { beach, sandAt } from '../shared/beach.ts';
import { Heavens } from '../shared/heavens.ts';
import { shoreMap, Wash } from '../shared/shore.ts';
import { LARGER, pole, starsAt, toScene, wayOver } from './sky.ts';

const DEGREE = Math.PI / 180;
/** Where the person stands, m, and the eyes that look at the Moon in the second view. */
const PERSON = [1.25, 0.2] as const;
const STANDING = 1.62;
/** Of the light that falls into deep water, so much comes back out. */
const DEEP: Point = [0.012, 0.045, 0.085];
const CREST: Point = [0.02, 0.1, 0.1];
const FOAM: Point = [0.62, 0.64, 0.65];
const SHALLOW: Point = [0.16, 0.2, 0.15];
/** With less motion the water stands still at this moment, s: a wave has just broken. */
const STILL = 1.5;
/** The sky and all the light are painted again when the Sun or the Moon has moved so far, as the cosine of an angle of a third of a degree. */
const MOVED = Math.cos(0.33 * DEGREE);
/** So far away the names of the directions and the dashed way are drawn. */
const FAR = 45;
const WAY = 72;

const CLOTHES = Object.fromEntries(
  Object.entries({
    skin: '#c58a62',
    hair: '#2c1f17',
    shirt: '#d9d4c8',
    arms: '#d9d4c8',
    shorts: '#3a4a5e',
    knees: '#3a4a5e',
    socks: '#3a4a5e',
    shoes: '#6b5341',
    trim: '#d9d4c8',
  }).map(([piece, hex]) => [piece, new Color(hex)]),
) as unknown as Clothes;
/** Someone who stands and looks up at the sky. */
const LOOKS: Pose = {
  neck: [-0.18, 0, 0],
  head: [-0.22, 0, 0],
  upper_arm_l: [0.05, 0, -0.1],
  upper_arm_r: [0.05, 0, 0.1],
  forearm_l: [-0.18, 0, 0],
  forearm_r: [-0.18, 0, 0],
  thigh_l: [0, 0, 0.05],
  thigh_r: [0, 0, -0.05],
};

/** One scene unit is one metre. */
export const world =
  (model: FigureModel | null): SceneMaker<MoonSkyParams, MoonSkyState> =>
  (kit) => {
    const black = new Color(0);
    const heavens = new Heavens();
    const dome = kit.add(sky(black, () => black));
    const night = kit.add(stars(1400, 60, new Color(0xffffff)));
    night.renderOrder = -9.5;
    // They fade in the evening, and still are drawn before all that stands in front of them.
    const fade = night.material as Material & { color: Color };
    fade.blending = AdditiveBlending;
    const plain = (night.geometry.attributes.color as BufferAttribute).clone();
    const moon = new Moon(1, { look: 'sky' });
    const sun = kit.add(new Orb(0.8, { times: LARGER }));
    const shine = kit.add(new Orb(1, { times: LARGER, face: moon }));
    const sea = kit.add(
      new Sea({
        unit: 1,
        waves: WAVES,
        roughness: ROUGH,
        sun: [0, 1, 0],
        heaven: () => black,
        haze: black,
        clear: 1e6,
        shore: shoreMap(),
        grid: [82, 124],
      }),
    );
    const wash = kit.add(new Wash());
    kit.add(beach(36, 110));

    const [px, pz] = PERSON;
    const ground = sandAt(px, pz);
    if (model) {
      const someone = model.make(CLOTHES).pose(LOOKS);
      someone.position.set(px, ground - 0.01, pz);
      someone.rotation.y = Math.PI;
      kit.add(someone);
    } else {
      const someone: Object3D = kit.solid(
        { soft: [...person({ left: [0.1, 0.8, -0.2], right: [0.1, 0.8, 0.2] })] },
        { edge: null },
      );
      someone.position.set(px, ground, pz);
      someone.rotation.y = Math.PI / 2;
    }

    kit.shadows = true;
    const lamp = new DirectionalLight();
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.normalBias = 0.02;
    lamp.shadow.radius = 2;
    Object.assign(lamp.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 2, far: 34 });
    lamp.target.position.set(px, ground + 0.8, pz);
    const air = new HemisphereLight();
    kit.add(lamp, lamp.target, air);

    const way = kit.moving(WAY / 2, 'lit', 0.45);
    way.frustumCulled = false;
    const names = (['West', 'East', 'South', 'North'] as const).map((text, i) => ({
      at: kit.label(text, [0, 0, 0], true),
      to: ([-1, 1, 0, 0] as const)[i] as number,
      north: ([0, 0, -1, 1] as const)[i] as number,
    }));
    const [eye, ahead, off] = [new Vector3(), new Vector3(), new Vector3()];
    /** Whether the person stands before what lies in this direction. */
    const covered = (to: Vector3) => {
      const away = Math.hypot(px - eye.x, pz - eye.z);
      const flat = Math.hypot(to.x, to.z) || 1e-9;
      const beside = ((px - eye.x) * to.z - (pz - eye.z) * to.x) / flat;
      const high = eye.y + (to.y / flat) * away - ground;
      return (px - eye.x) * to.x + (pz - eye.z) * to.z > 0 && Math.abs(beside) < 0.42 && high > 0 && high < 1.85;
    };
    // Behind the camera there is nothing to name, and no name floats over the person.
    kit.names.isHidden = (at) => off.copy(at).sub(eye).dot(ahead) <= 0 || covered(off);

    const [toSun, toMoon, up] = [new Vector3(), new Vector3(), new Vector3()];
    const [lastSun, lastMoon] = [new Vector3(), new Vector3()];
    const turned = new Quaternion();
    let place = Number.NaN;
    let points: Vector3[] = [];
    const wide = Math.cos((0.53 / 2) * LARGER * 1.25 * DEGREE);
    /** The dashed way of the two, with a gap where one of them stands. */
    const dashes = () => {
      way.wipe();
      for (let i = 0; i + 1 < WAY; i += 2) {
        const [a, b] = [points[i] as Vector3, points[i + 1] as Vector3];
        if ([a, b].some((end) => end.dot(toMoon) > wide || end.dot(toSun) > wide)) continue;
        way.line(a.x * FAR, a.y * FAR, a.z * FAR, b.x * FAR, b.y * FAR, b.z * FAR);
      }
      way.show();
    };
    /** Stars that stand behind the Moon now. */
    let hidden = '';
    const hide = () => {
      const { position, color } = night.geometry.attributes as Record<string, BufferAttribute>;
      if (!position || !color) return;
      const behind = off.copy(toMoon).applyQuaternion(turned.copy(night.quaternion).invert());
      const near = 60 * Math.cos((0.53 / 2) * LARGER * DEGREE);
      const found: number[] = [];
      for (let i = 0; i < position.count; i++)
        if (position.getX(i) * behind.x + position.getY(i) * behind.y + position.getZ(i) * behind.z > near)
          found.push(i);
      const now = found.join();
      if (now === hidden) return;
      hidden = now;
      (color.array as Float32Array).set(plain.array);
      for (const i of found) color.setXYZ(i, 0, 0, 0);
      color.needsUpdate = true;
    };
    return {
      draw(s, p, time) {
        const clock = kit.calm ? STILL : time;
        sea.flow(clock);
        wash.flow(clock);
        toScene(s.sun, p.place, toSun).normalize();
        toScene(s.moon, p.place, toMoon).normalize();
        // The second view looks at the Moon, or to where it comes up or went down.
        off
          .copy(toMoon)
          .setY(Math.max(0.03, Math.min(0.985, toMoon.y)))
          .normalize();
        kit.aim(
          1,
          [-off.x, -off.y, -off.z],
          [px - 1.1 + 0.3 * off.x, ground + STANDING + 0.3 * off.y, pz - 0.6 + 0.3 * off.z],
          true,
        );
        kit.camera.updateMatrixWorld();
        eye.copy(kit.camera.position);
        kit.camera.getWorldDirection(ahead);
        if (place !== p.place) {
          place = p.place;
          pole(place, up);
          points = wayOver(place, WAY);
          lastSun.set(0, 0, 0);
        }
        dashes();
        const full = lit(s.angle);
        kit.shading = toSun.dot(lastSun) < MOVED || toMoon.dot(lastMoon) < MOVED;
        if (kit.shading) {
          lastSun.copy(toSun);
          lastMoon.copy(toMoon);
          heavens.at(toSun, toMoon, full);
          const { heaven, light, strength, around, from, dark } = heavens;
          repaint(dome, heaven);
          const share = (part: Point): Color =>
            new Color(
              ...([0, 1, 2].map((n) => {
                const name = (['r', 'g', 'b'] as const)[n] as 'r' | 'g' | 'b';
                return (part[n] as number) * (around[name] + strength * light[name] * Math.max(0, from.y));
              }) as [number, number, number]),
            );
          sea.shine({
            sun: from.toArray(),
            heaven,
            sunlight: light.clone().multiplyScalar(strength * (2.2 - 0.6 * dark)),
            deep: share(DEEP),
            through: share(CREST),
            foam: 0,
            froth: share(FOAM),
            ground: share(SHALLOW),
          });
          wash.shine(heaven(0.5, -Math.PI / 2));
          lamp.color.copy(light);
          lamp.intensity = Math.PI * strength * (1 - 0.72 * dark);
          lamp.position.copy(lamp.target.position).addScaledVector(from, 18);
          air.color.copy(around);
          air.groundColor.copy(around).multiplyScalar(0.45);
          air.intensity = Math.PI * 0.85;
          fade.color.setScalar(dark ** 2 * (1 - 0.45 * full * Math.max(0, toMoon.y)));
          night.visible = dark > 0.05;
          // By day, the sky before the Moon is as bright as the Moon itself.
          moon.material.color.copy(heavens.moon).multiplyScalar(moon.bright * (0.5 + 0.5 * dark));
        }
        starsAt(p.place, s.time, night.quaternion);
        if (night.visible) hide();
        sun.show(eye, toSun, heavens.sun, 26 * DEGREE, 0.9, ahead);
        sun.visible = toSun.y > -0.07;
        faceEarth(off.copy(toMoon).negate(), up, shine.turn);
        shine.show(eye, toMoon, heavens.moon, 15 * DEGREE, 0.32 * full ** 1.5 * heavens.dark, ahead);
        shine.visible = toMoon.y > -0.07;
        moon.shine(toSun, kit.camera);
        way.position.copy(eye);
        for (const { at, to, north } of names) toScene([to, 0, north], p.place, at).multiplyScalar(FAR).add(eye);
        night.position.copy(eye);
      },
    };
  };
