import type { SceneMaker } from '@nablara/lab/kit';
import { Orb, type Point, repaint, sky, stars } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import type { SkyParams, SkyState } from '@nablara/sim/sky';
import { Color, DirectionalLight, HemisphereLight, type Mesh, Vector3 } from 'three';
import { beach, sandAt } from '../shared/beach.ts';
import { shoreMap, Wash } from '../shared/shore.ts';
import { lightNow, seen } from './light.ts';
import { PALM, ROUGH, TOWARD, WAVES } from './size.ts';

const DEGREE = Math.PI / 180;
/** Of the light that falls into deep water, so much comes back out. */
const DEEP: Point = [0.003, 0.012, 0.024];
const CREST: Point = [0.006, 0.035, 0.036];
/** What comes back from white foam, and from sand under shallow water. */
const FOAM: Point = [0.62, 0.64, 0.65];
const SHALLOW: Point = [0.16, 0.2, 0.15];
/** With less motion the water stands still at this moment, s: a wave has just broken. */
const STILL = 1.5;
/** So high above the sand are the eyes that look at the sun, m. */
const STANDING = 1.66;
/** Higher than this, a small step takes the sun half round the sky. So it keeps its direction when somebody drags it there. */
const STEEP = 86 * DEGREE;
const TURN = 2 * Math.PI;

/** Toward the sun when it stands so high, and there along the horizon. */
function toSun(high: number, round: number): Point {
  return [Math.cos(high) * Math.cos(round), Math.sin(high), Math.cos(high) * Math.sin(round)];
}
/** Pieces of a circle or a part of it, as pairs of ends. */
const arc = (count: number, place: (i: number) => Point) =>
  Array.from({ length: count }, (_, i) => [place(i), place(i + 1)]).flat();

/** One scene unit is one metre. */
export const world =
  (palm: Mesh): SceneMaker<SkyParams, SkyState> =>
  (kit) => {
    const black = new Color(0);
    const dome = kit.add(sky(black, () => black));
    const night = kit.add(stars(1400, 60, new Color(0xffffff)));
    night.renderOrder = -9.5;
    const orb = kit.add(new Orb(0.8, { adds: true }));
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
      }),
    );
    const wash = kit.add(new Wash());
    kit.add(beach());

    const ground = sandAt(0, 0);
    palm.position.set(PALM[0], sandAt(...PALM), PALM[1]);
    // It leans away from the middle of the beach.
    palm.rotation.y = Math.PI;
    kit.add(palm);

    kit.shadows = true;
    const lamp = new DirectionalLight();
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.normalBias = 0.02;
    lamp.shadow.radius = 2;
    Object.assign(lamp.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 2, far: 34 });
    lamp.target.position.set(0, ground + 0.8, 0);
    const air = new HemisphereLight();
    kit.add(lamp, lamp.target, air);

    // While the sun is held, two lines show how it can go: up and down, and round the sky.
    const up = kit.lines(
      arc(90, (i) => toSun(i * DEGREE, 0)),
      'lit',
      0.7,
    );
    const across = kit.lines(
      arc(180, (i) => [Math.cos(2 * i * DEGREE), 0, Math.sin(2 * i * DEGREE)]),
      'lit',
      0.7,
    );
    up.visible = across.visible = up.frustumCulled = across.frustumCulled = false;
    const eye = new Vector3();
    let [held, last] = [false, TOWARD];
    const grip = kit.handle({
      at: orb.at,
      reach: 2.4,
      track: { sky: true },
      set: ({ x, y, z }) => {
        const high = Math.max(0, Math.atan2(y - eye.y, Math.hypot(x - eye.x, z - eye.z)));
        const round = high > STEEP ? last : Math.atan2(z - eye.z, x - eye.x);
        return { sun: high, round: ((round % TURN) + TURN) % TURN };
      },
      taken(now) {
        held = up.visible = across.visible = now;
        kit.redraw();
      },
    });

    const [way, tint, shine] = [new Vector3(), new Color(), new Color()];
    let shown = '';
    let aimed = '';
    return {
      draw(s, p, time) {
        const clock = kit.calm ? STILL : time;
        sea.flow(clock);
        wash.flow(clock);
        last = p.round ?? TOWARD;
        way.set(...toSun(p.sun, last));
        if (aimed !== `${p.sun} ${last}`) {
          // As somebody on the beach would, straight at the sun. Right overhead, nobody could say which way is up. While the sun is held, the
          // camera stands still, and also when it is let go.
          const [x, y, z] = toSun(Math.min(p.sun, 80 * DEGREE), last);
          kit.aim(1, [-x, -y, -z], [0.3 * x, ground + STANDING + 0.3 * y, 0.3 * z], !held && aimed !== '');
          aimed = `${p.sun} ${last}`;
        }
        eye.copy(kit.camera.position);
        const wanted = lightNow(s, p);
        kit.shading = shown !== wanted;
        if (shown !== wanted) {
          shown = wanted;
          const { heaven, sun, glow, shown: look, straight, around } = seen(s, p.sun, last);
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
            sunlight: new Color(r, g, b).multiplyScalar(0.25 + 0.75 * s.arrives ** 2),
            deep: share(DEEP),
            through: share(CREST),
            foam: 0,
            froth: share(FOAM),
            ground: share(SHALLOW),
          });
          wash.shine(heaven(0.5, -Math.PI / 2));
          // What a white thing gets that faces the sun, and one that looks up at the sky.
          const full = look([1.3 * r, 1.3 * g, 1.3 * b]);
          lamp.color.copy(full);
          lamp.intensity = Math.PI * Math.min(1, 0.25 + 12 * Math.sin(p.sun));
          lamp.position.copy(lamp.target.position).addScaledVector(way, 18);
          air.color.copy(look([0.8 * around[0], 0.8 * around[1], 0.8 * around[2]]));
          air.groundColor
            .copy(look([0.09 * straight[0], 0.075 * straight[1], 0.05 * straight[2]]))
            .lerp(air.color, 0.3);
          air.intensity = Math.PI * 0.8;
          tint.copy(sun);
          shine.copy(glow);
        }
        orb.show(eye, way, tint, (p.air ? 26 : 7) * DEGREE, p.air ? 0.5 : 0.8, undefined, shine);
        grip.at.copy(orb.at);
        for (const line of [up, across]) line.position.copy(eye);
        up.scale.setScalar(50);
        up.rotation.y = -last;
        across.scale.setScalar(50 * Math.cos(p.sun));
        across.position.y += 50 * Math.sin(p.sun);
        night.position.copy(eye);
      },
    };
  };
