import type { SceneMaker } from '@nablara/lab/kit';
import { coneBehind, type JetParams, type JetState } from '@nablara/sim/sound';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { closer } from '../shared/closer.ts';
import { villageHears } from './heard.ts';
import { height, Land } from './land.ts';
import type { JetMaker } from './model.ts';

/** One scene unit is 5 km. */
const UNIT = 5000;
/** The jet is drawn this long: far longer than it is, or nobody would see it. */
const JET = 1.25;
/** How far the cone and the edge on the ground are drawn. */
const [ROUND, LONG, EDGE, PIECES] = [56, 24, 26, 220];
/** A new wave is drawn each time the jet has flown this far, and at most so many at once. */
const [APART, WAVES, AROUND] = [1.6, 9, 64];

/** Below this height of the jet the word lies in front of the village, or the jet would fly behind it. */
const LOW = 1.5;

/** The waves are pale, so that the land and the jet show through them. */
const PALE = '#f4f9ff';
/** The camera looks here as long as the jet is near the village. */
const MIDDLE = [0.4, 1.25, 0] as const;

export function world(jet: JetMaker): SceneMaker<JetParams, JetState> {
  return (kit) => {
    const sun = kit.daylight({ sun: [-3, 5, 4], clear: 11, gone: 62 });
    // The land has its light and shade in its colours, so shadows would only cost time.
    sun.castShadow = false;
    kit.shadows = false;
    const land = kit.add(new Land());
    const plane = kit.add(kit.keep(jet()));
    plane.scale.setScalar(JET);

    // The cone behind the jet, cut off by the ground.
    const shape = new BufferGeometry();
    const at = new Float32BufferAttribute(new Float32Array((ROUND + 1) * 2 * 3), 3);
    shape.setAttribute('position', at);
    shape.setIndex(
      Array.from({ length: ROUND }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat(),
    );
    const skin = new Mesh(
      shape,
      new MeshLambertMaterial({
        color: kit.color('field'),
        emissive: kit.color('field').multiplyScalar(0.35),
        transparent: true,
        opacity: 0.16,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    skin.frustumCulled = false;
    kit.add(kit.keep(skin));

    const edge = kit.strokes(PIECES, 'push', 4);
    // The waves: each a ball of sound, shown by a ring that stands and one that lies flat.
    const waves = kit.strokes(WAVES * AROUND * 2, new Color(PALE), 1.6, false, true);
    const rings = kit.strokes(3 * AROUND, 'push', 2.5);
    const texts = ['Quiet', 'Boom!', 'Rumble'];
    const words = texts.map((text) => kit.label(text, [0, Infinity, 0], true));
    const turns = Array.from({ length: AROUND + 1 }, (_, i) => (i * 2 * Math.PI) / AROUND);

    const lead = closer(kit);
    const target = new Vector3();
    return {
      draw(s, p, time) {
        land.show(time, kit.camera);
        const [x, high] = [s.x / UNIT, p.high / UNIT];
        plane.position.set(x - JET * 0.5, high, 0);
        const fast = p.mach > 1.01;
        skin.visible = fast;
        edge.wipe();
        if (fast) {
          const slope = 1 / Math.sqrt(p.mach ** 2 - 1);
          for (let i = 0; i <= ROUND; i++) {
            const turn = (i * 2 * Math.PI) / ROUND;
            const [up, side] = [Math.cos(turn), Math.sin(turn)];
            // Along this line of the cone, down to the ground or as far as it is drawn.
            const back = Math.min(LONG, up < 0 ? high / (-up * slope) : Infinity);
            at.setXYZ(i * 2, x, high, 0);
            at.setXYZ(i * 2 + 1, x - back, high + up * slope * back, side * slope * back);
          }
          at.needsUpdate = true;
          shape.computeVertexNormals();
          const behind = coneBehind(p) / UNIT;
          let last: [number, number, number] | null = null;
          for (let i = 0; i <= PIECES; i++) {
            // More pieces near the way of the jet, where the line bends the most.
            const share = (2 * i) / PIECES - 1;
            const z = Math.sign(share) * share * share * EDGE;
            let gone = x - behind * Math.hypot(1, z / high);
            let up = height(gone, z);
            // On a hill the cone arrives a little earlier. Its shape is the same, only the ground is nearer to the jet.
            // Where it meets a slope, a few rounds of trying find the place.
            for (let k = 0; up && k < 5; k++) {
              gone = (gone + x - (behind / high) * Math.hypot(high - up, z)) / 2;
              up = height(gone, z);
            }
            const here: [number, number, number] | null =
              Math.hypot(gone, z) < EDGE ? [gone, 0.03 + up + Math.min(0.06, 0.008 * Math.hypot(gone, z)), z] : null;
            if (last && here) edge.line(...last, ...here);
            last = here;
          }
        }
        edge.done();

        // Waves of sound: each left the jet where the jet was, and has grown since with the speed of sound.
        waves.wipe();
        const newest = Math.floor(x / APART);
        for (let n = 0; n < WAVES; n++) {
          const from = (newest - n) * APART;
          const r = (x - from) / p.mach;
          if (r <= 0.02) continue;
          // Older waves are weaker.
          const strength = 1 - Math.min(0.8, (n + (x / APART - newest)) / WAVES);
          for (let i = 0; i < AROUND; i++) {
            const [a, b] = [turns[i] as number, turns[i + 1] as number];
            const [ax, ay, bx, by] = [r * Math.cos(a), r * Math.sin(a), r * Math.cos(b), r * Math.sin(b)];
            if (high + ay > 0.02 && high + by > 0.02)
              waves.line(from + ax, high + ay, 0, from + bx, high + by, 0, strength);
            // Every other one also lies flat, so that one sees that a wave is round on all sides.
            if (!((newest - n) % 2)) waves.line(from + ax, high, ay, from + bx, high, by, strength * 0.7);
          }
        }
        waves.done();

        // What the village hears, seen: nothing, the bang, the roar.
        const heard = texts.indexOf(villageHears(s, p));
        const low = high < LOW;
        for (const [i, place] of words.entries())
          place.set(0, i === heard ? (low ? 0.05 : 0.8) : Infinity, low ? 1.15 : 0);
        rings.wipe();
        if (s.boom >= 0 && s.boom < 16)
          for (let n = 0; n < 3; n++) {
            const r = 0.55 + ((s.boom * 0.12 + n * 0.32) % 0.96);
            for (let i = 0; i < AROUND; i++) {
              const [a, b] = [turns[i] as number, turns[i + 1] as number];
              rings.line(r * Math.cos(a), 0.035, r * Math.sin(a), r * Math.cos(b), 0.035, r * Math.sin(b));
            }
          }
        rings.done();

        // The picture widens when the jet is far away, and goes along with it for who zooms in.
        // It begins with the whole jet in it.
        const [lo, hi] = [Math.min(-5, x - JET - 1.5), Math.max(5, x + 0.6)];
        const half = (hi - lo) / 2;
        const back = Math.max(1, half / 5.4);
        target.set(MIDDLE[0] + (lo + hi) / 2, MIDDLE[1], MIDDLE[2]);
        kit.standBack(back, 1);
        const start = 10.5 * back;
        lead(target.toArray(), [[x - JET * 0.5, high, 0]], start, () => 1.3);
      },
    };
  };
}
