import type { SceneMaker } from '@nablara/lab/kit';
import type { Plants } from '@nablara/scene/land';
import { faceEarth, Moon } from '@nablara/scene/moon';
import { Orb, type Point, repaint, sky, solid } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import { lit } from '@nablara/sim/moon';
import { roughness, wavesOf } from '@nablara/sim/sea';
import type { BayParams, BayState } from '@nablara/sim/tides';
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type PerspectiveCamera,
  Vector3,
} from 'three';
import { Heavens } from '../shared/heavens.ts';
import { fishingBoat } from './boat.ts';
import { Land, Waterline } from './land.ts';
import {
  angleAfter,
  BACK,
  BASE,
  BOAT,
  behindLand,
  END,
  FRONT,
  ground,
  hill,
  LAST,
  levelAt,
  mouthOf,
  POLE,
  TALL,
} from './layout.ts';

const DEGREE = Math.PI / 180;
const DECK = 1.68;
/** Metres in a scene unit, for the waves. */
const UNIT = 9;
const WIND = 3;
const WAVES = wavesOf({ wind: WIND, fetch: 1_500, from: 0.8, to: 7, many: 20 }, 6).map(({ ky, ...wave }) => ({
  ...wave,
  kz: -ky,
}));
/** The Moon stands here for good, to the left over the open sea: how far round from −z, and how high. It is drawn so many times as wide as it is. */
const [ASIDE, HIGH, LARGER] = [-24 * DEGREE, 3.3 * DEGREE, 8];
/** The Sun is this far under the horizon on the side of the land. So it always stays dusk. */
const [SUN_ROUND, SUN_LOW] = [62 * DEGREE, -3.3 * DEGREE];
const SILT: Point = [0.06, 0.066, 0.062];
const CREST: Point = [0.09, 0.09, 0.075];
/** With less motion the ripples stand still at this moment, s. */
const STILL = 1.5;
/** The face of the water is cut in so many pieces. */
const PIECES = 64;
const LEFT = -60;
/** The water has left its mark where it stood lately. So many hours later, half of it is dry. */
const DRIES = 30 * 3600;
const MARKS = 40;

export const world =
  (plants: Plants | null): SceneMaker<BayParams, BayState> =>
  (kit) => {
    const heavens = new Heavens();
    const toSun = new Vector3(Math.sin(SUN_ROUND), 0, Math.cos(SUN_ROUND))
      .multiplyScalar(Math.cos(SUN_LOW))
      .setY(Math.sin(SUN_LOW));
    const toMoon = new Vector3(Math.sin(ASIDE), 0, -Math.cos(ASIDE))
      .multiplyScalar(Math.cos(HIGH))
      .setY(Math.sin(HIGH));
    heavens.at(toSun, toMoon, 0.5);
    // The mist has the colour of the sky behind it: dark over the sea, and warm where the Sun has gone down.
    const mist = (x: number, z: number) => heavens.heaven(0.01, Math.atan2(z, x));
    const haze = mist(toMoon.x, toMoon.z).clone();
    const dome = kit.add(sky(haze, () => haze));
    repaint(dome, heavens.heaven);
    const far = new Color();
    const fog = new Fog(haze.clone(), 14, 60);
    kit.scene.fog = fog;
    const moon = new Moon(1, { look: 'sky' });
    moon.material.fog = false;
    // Low over the sea the air would redden it. The eye sees it nearly white all the same, and its light on the water silver.
    const pale = heavens.moon.clone().lerp(new Color(1, 1, 1).multiplyScalar(0.9), 0.75);
    const silver = pale.clone().multiply(new Color(0.72, 0.84, 1));
    const orb = kit.add(new Orb(1, { times: LARGER, face: moon }));
    const { around } = heavens;
    const share = (part: Point): Color =>
      new Color(part[0] * around.r * 2.4, part[1] * around.g * 2.4, part[2] * around.b * 2.4);
    const sea = kit.add(
      new Sea({
        unit: UNIT,
        waves: WAVES,
        roughness: roughness(WIND),
        sun: toMoon.toArray(),
        heaven: heavens.heaven,
        haze,
        clear: 70,
        bay: { cut: FRONT, back: BACK - 0.5 },
        grid: [96, 120],
      }),
    );

    // Most of the water lies behind the cut and the land, so it comes after them, and only what is seen gets worked out.
    sea.renderOrder = 1;
    const land = kit.add(new Land(plants));

    const glow = new DirectionalLight(
      heavens
        .heaven(0.03, Math.PI / 2 - SUN_ROUND)
        .clone()
        .lerp(new Color(1, 0.8, 0.62), 0.6),
      1.9,
    );
    glow.position.set(4, 3, 6);
    const air = new HemisphereLight(around.clone().lerp(new Color(1, 1, 1), 0.25), new Color('#4a3a36'), 3.4);
    kit.add(glow, air);

    // A tall pier of timber, as in the harbours there. By low water it stands high over the mud.
    const [timber, planks, dark] = ['#5b4636', '#8a735c', '#22303c'].map((hex) => new Color(hex)) as [
      Color,
      Color,
      Color,
    ];
    kit.add(
      solid(
        [
          [planks, [new BoxGeometry(1.1, 0.07, 0.5).translate(END + 1.15, DECK, 0.05)]],
          [
            timber,
            [
              ...[0.66, 0.84, 1.02].flatMap((x) =>
                [-0.16, 0.26].map((z) => {
                  const low = ground(END + x, z, 150e3) - 0.1;
                  return new CylinderGeometry(0.03, 0.034, DECK - low, 8).translate(END + x, (DECK + low) / 2, z);
                }),
              ),
              ...[-0.2, 0.45, 1.05].map((y) => new BoxGeometry(0.4, 0.035, 0.03).translate(END + 0.84, y, 0.29)),
            ],
          ],
        ],
        null,
      ),
    );
    // Marks on a pole, every five metres.
    const [px, pz] = POLE;
    const foot = BASE;
    kit.add(
      solid(
        [
          [
            new Color('#e9e6dc'),
            [new CylinderGeometry(0.018, 0.018, DECK - foot, 8).translate(px, (DECK + foot) / 2, pz)],
          ],
          [dark, [-5, 0, 5, 10].map((v) => new BoxGeometry(0.13, 0.026, 0.045).translate(px, v * TALL, pz))],
        ],
        null,
      ),
    );
    const labels = [-5, 5, 10].map((v) =>
      kit.label(`${v < 0 ? '−' : '+'}${Math.abs(v)} m`, [px + 0.28, v * TALL, pz + 0.05], true),
    );

    const boat = kit.add(new Mesh(fishingBoat(), new MeshLambertMaterial({ vertexColors: true })));

    // The face of the water, cut open toward the viewer.
    const across = PIECES + 2;
    const placeOf = (i: number) => (i === 0 ? LEFT : -7 + ((LAST + 0.25 + 7) * (i - 1)) / PIECES);
    const floor = new Float32Array(across);
    const face = new BufferGeometry();
    const at = new BufferAttribute(new Float32Array(across * 2 * 3), 3).setUsage(DynamicDrawUsage);
    const tint = new Float32Array(across * 2 * 3);
    const [upper, lower] = [new Color('#4f86a6'), new Color('#27465c')];
    for (let i = 0; i < across; i++) {
      upper.toArray(tint, i * 6);
      lower.toArray(tint, i * 6 + 3);
    }
    face
      .setAttribute('position', at)
      .setAttribute('color', new BufferAttribute(tint, 3))
      .setIndex(Array.from({ length: across - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => k + i * 2)).flat());
    const cut = kit.add(new Mesh(face, new MeshBasicMaterial({ vertexColors: true, side: 2 })));
    cut.frustumCulled = false;
    const edge = kit.curve(PIECES, new Color('#d8ecf5'), 2.5);
    kit.lines(
      [
        [-7, 0, FRONT + 0.035],
        [LAST, 0, FRONT + 0.035],
      ],
      'ink',
      0.6,
    );

    // Foam where the water meets the land. It goes along with the tide.
    let shore = new Waterline(450e3);
    const most = shore.count;
    const lace = new BufferGeometry();
    const laceAt = new BufferAttribute(new Float32Array(most * 9), 3).setUsage(DynamicDrawUsage);
    const laceWhite = new BufferAttribute(new Float32Array(most * 12).fill(1), 4).setUsage(DynamicDrawUsage);
    lace.setAttribute('position', laceAt).setAttribute('color', laceWhite);
    const foam = kit.add(
      new Mesh(
        lace,
        new MeshBasicMaterial({
          color: around
            .clone()
            .multiplyScalar(2.1)
            .lerp(new Color(0.8, 0.8, 0.8), 0.55),
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          side: 2,
        }),
      ),
    );
    foam.frustumCulled = false;

    const names = {
      sea: kit.label('Open sea', [0, 0, 0], true),
      mouth: kit.label('Mouth of the bay', [0, 0, 0], true),
    };
    let long = 0;
    let small = false;
    let waterAt = (_: number) => 0;
    const eye = new Vector3();
    kit.stayAbove((x, z) => hill(x, z, long));
    const all = [...labels, names.mouth, names.sea];
    kit.names.isHidden = (place) =>
      // A small picture has no room for them, nor has the flat view of a long bay.
      ((small || (!sea.visible && names.mouth.x < -2.6)) && (place === names.sea || place === names.mouth)) ||
      (all.includes(place) && behindLand(eye.toArray(), place.toArray(), long, waterAt));

    /** How high the water has stood lately, from the mouth to the end. */
    const mark = new Float32Array(MARKS);
    const shown = new Float32Array(MARKS).fill(-9);
    const markAt = (x: number) => {
      const mouth = mouthOf(long);
      const place = Math.min(1, Math.max(0, (x - mouth) / (LAST - mouth))) * (MARKS - 1);
      const i = Math.min(MARKS - 2, Math.floor(place));
      return (shown[i] as number) + ((shown[i + 1] as number) - (shown[i] as number)) * (place - i);
    };
    let last = 0;
    let angle = Math.PI;
    let shownAt = 0;
    let bright = -1;
    const [ahead, side, up, light, middle] = [
      new Vector3(),
      new Vector3(),
      new Vector3(),
      new Vector3(),
      new Vector3(),
    ];
    return {
      begin() {
        mark.fill(0);
        shown.fill(-9);
        last = shownAt = 0;
        angle = Math.PI;
      },
      step(s, p, time) {
        const mouth = mouthOf(p.long);
        const less = 0.5 ** (Math.max(0, time - last) / DRIES);
        last = time;
        for (let i = 0; i < MARKS; i++)
          mark[i] = Math.max(
            (mark[i] as number) * less,
            levelAt(s, p.long, mouth + ((LAST - mouth) * i) / (MARKS - 1)),
          );
      },
      draw(s, p, time) {
        const mouth = mouthOf(p.long);
        if (p.long !== long) {
          long = p.long;
          land.build(long);
          shore = new Waterline(long);
          const index: number[] = [];
          for (const [a, b] of shore.pairs)
            for (const k of [0, 1])
              index.push(...[a * 3, a * 3 + 1, b * 3, a * 3 + 1, b * 3 + 1, b * 3].map((n) => n + k));
          lace.setIndex(index);
          names.mouth.set(Math.max(-3.5, mouth - 0.3), 1.5, BACK - 0.2);
          shown.fill(-9);
          for (let i = 0; i < across; i++) floor[i] = ground(placeOf(i), FRONT, long);
        }
        if (mark.some((v, i) => Math.abs(v - (shown[i] as number)) > 0.03)) {
          shown.set(mark);
          land.wet(markAt);
        }
        // Ripples keep the time of the clock on the wall, not that of the tide.
        const clock = kit.calm ? STILL : (time / 21_600) * 1.6;
        const level = (x: number) => levelAt(s, p.long, x);
        waterAt = level;
        sea.flow(clock);
        sea.fill(level(-99), mouth, LAST, level);
        names.sea.set(Math.min(-2.9, mouth - 0.45), level(-99) + 0.3, BACK);

        const points: number[] = [];
        let [endX, endY, endLow] = [-99, 0, 0];
        for (let i = 0; i < across; i++) {
          const x = placeOf(i);
          const low = floor[i] as number;
          const high = sea.at(x, FRONT, clock)[0];
          if (high > low) {
            at.setXYZ(i * 2, x, high, FRONT + 0.012).setXYZ(i * 2 + 1, x, low, FRONT + 0.012);
            if (i > 0) points.push(x, high + 0.006, FRONT + 0.03);
            [endX, endY, endLow] = [x, high, low];
            continue;
          }
          // The water ends where the land is as high as it is, and not at the next corner, or it would climb the cliff.
          if (endX > -90) {
            const share = Math.min(1, Math.max(0, (endY - endLow) / Math.max(1e-6, low - endLow)));
            endX += (x - endX) * share;
            points.push(endX, endY + 0.006, FRONT + 0.03);
          }
          for (let k = i; k < across; k++)
            at.setXYZ(k * 2, endX, endY, FRONT + 0.012).setXYZ(k * 2 + 1, endX, endY, FRONT + 0.012);
          break;
        }
        at.needsUpdate = true;
        edge.through(points);

        shore.each(level, (x, y, z, wx, wz, i, there) => {
          // It laps to and fro a little.
          const laps = 0.5 + 0.5 * Math.sin(clock * 1.9 + 5 * x + 7 * z);
          const wide = 0.035 + 0.05 * laps;
          const back = 0.03;
          laceAt.setXYZ(i * 3, x - wx * back, y + 0.02, z - wz * back);
          laceAt.setXYZ(i * 3 + 1, x + (wx * wide) / 2, y + 0.018, z + (wz * wide) / 2);
          laceAt.setXYZ(i * 3 + 2, x + wx * wide * 2, y + 0.012, z + wz * wide * 2);
          laceWhite
            .setW(i * 3, there ? 0.7 : 0)
            .setW(i * 3 + 1, there ? 0.55 + 0.3 * laps : 0)
            .setW(i * 3 + 2, 0);
        });
        laceAt.needsUpdate = laceWhite.needsUpdate = true;

        const [bx, bz] = BOAT;
        const [water, dry] = [level(bx), ground(bx, bz, p.long) + 0.07];
        const floats = water > dry;
        const [rises, sx, sz] = sea.at(bx, bz, clock);
        boat.position.set(bx, floats ? rises : dry, bz);
        boat.rotation.set(floats ? sz * 0.5 : 0.2, 0, floats ? -sx * 0.5 : 0);

        // The Moon's shape follows the days, and stays as it is without the Sun.
        angle = angleAfter(angle, s.time, time - shownAt, p.sun > 0);
        shownAt = time;
        kit.camera.updateMatrixWorld();
        eye.setFromMatrixPosition(kit.camera.matrixWorld);
        kit.camera.getWorldDirection(ahead);
        fog.color.copy(mist(ahead.x, ahead.z));
        sea.mist(far.copy(fog.color).lerp(haze, 0.6));
        const flat = !(kit.camera as PerspectiveCamera).isPerspectiveCamera;
        sea.visible = land.front.visible = !flat;
        // In a small picture only the numbers of the heights have room.
        small = kit.room.wide < 520;
        // Seen from north of the equator: the Sun lights the right side of the growing Moon.
        side.crossVectors(toMoon, UP).normalize();
        up.crossVectors(side, toMoon);
        light
          .copy(side)
          .addScaledVector(up, -0.45)
          .normalize()
          .multiplyScalar(Math.sin(angle))
          .addScaledVector(toMoon, Math.cos(angle));
        faceEarth(middle.copy(toMoon).negate(), up.addScaledVector(side, 0.45).normalize(), orb.turn);
        const full = lit(angle);
        if (flat) {
          // This view has no depth, so the Moon gets a place of its own in the sky.
          orb.scale.setScalar(0.07);
          orb.show(middle.set(0, 0, 0), toMoon, WHITE, 6 * DEGREE, 0.3 * full);
          // It stands under the box with the numbers, wherever that ends.
          orb.position
            .set(-2.75, 0.2 + (kit.tall / 2 - kit.room.top - 42) * kit.pixel, -30)
            .addScaledVector(orb.at, -0.07);
        } else {
          orb.scale.setScalar(1);
          orb.position.set(0, 0, 0);
          orb.show(eye, toMoon, pale, 11 * DEGREE, 0.4 * full ** 1.5, ahead);
        }
        moon.shine(light, kit.camera);
        if (Math.abs(full - bright) > 0.02) {
          bright = full;
          sea.shine({
            sun: toMoon.toArray(),
            heaven: heavens.heaven,
            // The same light as in the lab about the Moon, and far weaker once the Moon is no longer full.
            sunlight: silver.clone().multiplyScalar(0.26 * full ** 2.4),
            deep: share(SILT),
            through: share(CREST),
            foam: 0,
          });
        }
      },
    };
  };
const UP = new Vector3(0, 1, 0);
const WHITE = new Color(1, 1, 1);
