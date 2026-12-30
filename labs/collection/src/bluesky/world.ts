import type { SceneMaker } from '@nablara/lab/kit';
import type { FigureModel } from '@nablara/scene/figure';
import { Orb, type Point, person, repaint, sky, stars } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import type { SkyParams, SkyState } from '@nablara/sim/sky';
import { Color, DirectionalLight, Group, HemisphereLight, Vector3 } from 'three';
import { beach, sandAt } from './beach.ts';
import { lightNow, seen } from './light.ts';
import { ROUGH, TOWARD, WAVES } from './size.ts';

const CLOTHES = {
  skin: '#c08a66',
  hair: '#2f231d',
  shirt: '#e8e4da',
  shorts: '#3f5a78',
  socks: '#c08a66',
  shoes: '#c08a66',
  trim: '#e8e4da',
};
const DEGREE = Math.PI / 180;
/** Of the light that falls into deep water, so much comes back out. */
const DEEP: Point = [0.003, 0.012, 0.024];
const CREST: Point = [0.006, 0.035, 0.036];
/** The way of the sun, seen from the eye, one point for each degree. */
const WAY = Array.from({ length: 91 }, (_, high) => toSun(high * DEGREE));

/** Toward the sun when it stands so high. */
function toSun(high: number): Point {
  return [Math.cos(high) * Math.cos(TOWARD), Math.sin(high), Math.cos(high) * Math.sin(TOWARD)];
}

/** One scene unit is one metre. */
export const world =
  (model: FigureModel | null): SceneMaker<SkyParams, SkyState> =>
  (kit) => {
    const black = new Color(0);
    const dome = kit.add(sky(black, () => black));
    const night = kit.add(stars(1400, 60, new Color(0xffffff)));
    night.renderOrder = -9.5;
    const orb = kit.add(new Orb());
    const sea = kit.add(
      new Sea({
        unit: 1,
        waves: WAVES,
        roughness: ROUGH,
        sun: [0, 1, 0],
        heaven: () => black,
        haze: black,
        clear: 1e6,
      }),
    );
    kit.add(beach());

    const ground = sandAt(0, 0);
    const body = kit.add(new Group());
    body.position.y = ground - 0.01;
    if (model) {
      const colors = Object.entries(CLOTHES).map(([piece, color]) => [piece, new Color(color)]);
      const figure = model.make(Object.fromEntries(colors));
      figure.pose({ upper_arm_l: [0.04, 0, -0.24], upper_arm_r: [0.04, 0, 0.24], head: [-0.12, 0, 0] });
      figure.rotation.y = Math.PI / 2 - TOWARD;
      body.add(figure);
    } else {
      const simple = kit.solid({ soft: person() }, { edge: null });
      simple.rotation.y = -TOWARD;
      body.add(simple);
    }

    kit.shadows = true;
    const lamp = new DirectionalLight();
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.normalBias = 0.02;
    lamp.shadow.radius = 2;
    Object.assign(lamp.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 2, far: 22 });
    lamp.target.position.set(0, ground + 0.8, 0);
    const air = new HemisphereLight();
    kit.add(lamp, lamp.target, air);

    const rail = kit.lines(
      WAY.slice(1).flatMap((to, i) => [WAY[i] as Point, to].map(([x, y, z]): Point => [50 * x, 50 * y, 50 * z])),
      'lit',
      0.7,
    );
    rail.visible = rail.frustumCulled = false;
    const eye = new Vector3();
    let held = false;
    const grip = kit.handle({
      at: orb.at,
      reach: 2.4,
      track: {
        // It goes along with the camera, as the sky does.
        get path() {
          return WAY.map(([x, y, z]): Point => [eye.x + 60 * x, eye.y + 60 * y, eye.z + 60 * z]);
        },
      },
      set: ({ x, y, z }) => ({ sun: Math.atan2(y - eye.y, Math.hypot(x - eye.x, z - eye.z)) }),
      taken(now) {
        held = now;
        rail.visible = now;
        kit.redraw();
      },
    });

    const [way, tint] = [new Vector3(), new Color()];
    let shown = '';
    let aimed: number | null = null;
    return {
      draw(s, p, time) {
        sea.flow(kit.calm ? 0 : time);
        way.set(...toSun(p.sun));
        if (aimed !== p.sun) {
          // Out of the person's eyes, straight at the sun. Right overhead, nobody could say which way is up. While the sun is held, the
          // camera stands still, and also when it is let go.
          const [x, y, z] = toSun(Math.min(p.sun, 80 * DEGREE));
          kit.aim(1, [-x, -y, -z], [0.3 * x, ground + 1.66 + 0.3 * y, 0.3 * z], !held && aimed !== null);
          aimed = p.sun;
        }
        eye.copy(kit.camera.position);
        const wanted = lightNow(s, p);
        kit.shading = shown !== wanted;
        if (shown !== wanted) {
          shown = wanted;
          const { heaven, sun, shown: look, straight, around } = seen(s, p.sun, TOWARD);
          repaint(dome, heaven);
          night.visible = p.air === 0;
          const share = (part: Point): Color =>
            look(
              [0, 1, 2].map((n) => (part[n] as number) * ((straight[n] as number) + (around[n] as number))) as [
                number,
                number,
                number,
              ],
            );
          const [r = 0, g = 0, b = 0] = s.sun;
          sea.shine({
            sun: way.toArray(),
            heaven,
            sunlight: new Color(r, g, b).multiplyScalar(0.25 + 3.4 * s.arrives ** 3),
            deep: share(DEEP),
            through: share(CREST),
            foam: 0,
          });
          // What a white thing gets that faces the sun, and one that looks up at the sky.
          const full = look([1.3 * r, 1.3 * g, 1.3 * b]);
          lamp.color.copy(full);
          lamp.intensity = Math.PI * Math.min(1, 0.25 + 12 * Math.sin(p.sun));
          lamp.position.copy(lamp.target.position).addScaledVector(way, 12);
          air.color.copy(look([0.8 * around[0], 0.8 * around[1], 0.8 * around[2]]));
          air.groundColor
            .copy(look([0.09 * straight[0], 0.075 * straight[1], 0.05 * straight[2]]))
            .lerp(air.color, 0.3);
          air.intensity = Math.PI * 0.8;
          tint.copy(sun);
        }
        orb.show(eye, way, tint, (p.air ? 16 : 5) * DEGREE, p.air ? 0.95 : 0.6);
        grip.at.copy(orb.at);
        rail.position.copy(eye);
        night.position.copy(eye);
        // From there one doesn't see oneself.
        body.visible = kit.camera.position.distanceTo(new Vector3(0, ground + 1.66, 0)) > 0.8;
      },
    };
  };
