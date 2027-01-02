import { earth } from '@nablara/lab/earth';
import type { Force, SceneMaker } from '@nablara/lab/kit';
import { EARTH_GM, EARTH_RADIUS, type OrbitParams, type OrbitState, type Way, wayAhead } from '@nablara/sim/orbit';
import { type Camera, GreaterDepth, Group, Matrix4, type Mesh, type OrthographicCamera, Vector3 } from 'three';
import { makeCapsule, NOSE, type StationMaker } from './craft.ts';
import { AIR, PUSH, STATION, WITH } from './index.ts';

const R = EARTH_RADIUS;
/** The plane of the station's orbit leans 51.6° against the equator. We look at it from the south, so it goes to the right. */
const LEAN = Math.PI / 2 - (51.6 * Math.PI) / 180;
const STATION_SPEED = Math.sqrt(EARTH_GM / (R + STATION) ** 3);
const EARTH_SPIN = (2 * Math.PI) / 86164;
/** Simulated seconds that the capsule takes to turn round, that the flame shows, and that the words stay. */
const TURN = 130;
const FLAME = 700;
const WORDS = 1000;
/** Pieces of a whole way. Two of three make a dash. */
const PIECES = 180;
/** From close by, each piece is that many, or a dash would be as long as the picture. */
const FINER = 5;
/** How long the station is, and how long a unit of the capsule, in px. The first is for the view that goes along. */
const SIZE = { near: { station: 330, capsule: 27, pull: 70 }, far: { station: 74, capsule: 13, pull: 62 } };

/** Whether Earth hides a point from the viewer. */
function behindEarth(point: Vector3, camera: Camera): boolean {
  const toward = new Vector3().setFromMatrixPosition(camera.matrixWorld).sub(point).normalize();
  if ((camera as Partial<OrthographicCamera>).isOrthographicCamera) toward.setFromMatrixColumn(camera.matrixWorld, 2);
  const closest = -point.dot(toward);
  return closest > 0 && point.lengthSq() - closest ** 2 < 0.998;
}

export const world =
  (makeStation: StationMaker): SceneMaker<OrbitParams, OrbitState> =>
  (kit) => {
    kit.stars();
    const globe = earth(kit, { facing: 10, sun: [-3, 2.2, 5] });
    const plane = new Group();
    plane.rotation.x = LEAN;
    plane.updateMatrixWorld();
    kit.add(plane);

    const ring: [number, number, number][] = [];
    const top = 1 + STATION / R;
    for (let i = 0; i < 180; i++)
      for (const n of [i, i + 1])
        ring.push([top * Math.sin((n * Math.PI) / 90), top * Math.cos((n * Math.PI) / 90), 0]);
    plane.add(kit.lines(ring, 'soft', 0.55));

    const station = makeStation(kit);
    const { body, burn, hide } = makeCapsule(kit);
    const capsule = new Group().add(body);
    const push = kit.arrow('push', 0.3);
    push.set(0, NOSE + 0.25, 0, 0, 1, 0, 2.2);
    body.add(push);
    // The pull is drawn in px, so that it is a thin arrow in every view.
    const weight = new Group();
    const pull: Force = kit.arrow('push', 7);
    weight.add(pull);
    const path = kit.curve(PIECES, 'plus', 3);
    const before = kit.strokes(PIECES * FINER, 'ink', 2);
    plane.add(station, capsule, path, before, weight);
    // What Earth hides is drawn faintly on top of it, so that one can follow the capsule all the way round.
    const behind = kit.strokes(PIECES, 'plus', 2, false, true);
    Object.assign(behind.material, { depthFunc: GreaterDepth, depthWrite: false, transparent: true });
    behind.renderOrder = 5;
    plane.add(behind);
    push.traverse((part) => {
      part.renderOrder = 9;
      const { material } = part as Partial<Mesh>;
      if (material) Object.assign(material, { transparent: true });
    });
    // The pull points into Earth, so it is drawn on top of it.
    pull.traverse((part) => {
      part.renderOrder = 6;
      const { material } = part as Partial<Mesh>;
      if (material) Object.assign(material, { depthTest: false, transparent: true });
    });

    const words = kit.label('+20 m/s', [0, 0, 0]);
    const marks = ['Lowest point', 'Highest point'].map((name) => ({
      dot: kit.dots(1, 9, 'plus', { flat: true }),
      name: kit.label(name, [0, 0, 0]),
      at: null as readonly [number, number] | null,
    }));
    const [low, high] = marks as [(typeof marks)[0], (typeof marks)[0]];

    /** What the engine did last: from when, which way, and how often in a row. */
    let burst = { from: Number.NEGATIVE_INFINITY, way: 1, times: 0 };
    /** Which way its nose points, 1 for ahead, and since when. */
    let facing = { way: 1, from: Number.NEGATIVE_INFINITY };
    let pressed = 0;
    let way: Way;
    let burning = false;
    let old: Way | null = null;
    let drawnFor = 0;
    const [spot, other] = [new Vector3(), new Vector3()];
    kit.names.isHidden = (at) => {
      if (at === words) return !burning;
      const mark = marks.find(({ name }) => name === at);
      if (!mark?.at || (behindEarth(at, kit.camera) && !(mark === low && way.lands))) return true;
      // A name is never cut off at the edge, and never stands in what the engine did.
      spot.copy(at).project(kit.camera);
      other.copy(words).project(kit.camera).sub(spot);
      const [wide, high] = [120 / innerWidth, 60 / innerHeight];
      return Math.abs(spot.x) > 0.9 || (burning && Math.abs(other.x) < 2 * wide && Math.abs(other.y) < 2 * high);
    };

    const flat = ({ points }: Way) =>
      Array.from({ length: points.length / 2 }, (_, i) => [(points[2 * i] ?? 0) / R, (points[2 * i + 1] ?? 0) / R, 0]);
    const show = (s: OrbitState) => {
      way = wayAhead(s, AIR, PIECES);
      const places = flat(way) as [number, number, number][];
      path.through(places.flat());
      behind.wipe();
      for (let i = 0; i + 1 < places.length; i++)
        behind.line(...(places[i] as [number, number, number]), ...(places[i + 1] as [number, number, number]), 0.4);
      behind.done();
      const n = way.points.length;
      low.at = way.lands ? [way.points[n - 2] ?? 0, way.points[n - 1] ?? 0] : way.lowest;
      kit.names.rename(low.name, way.lands ? 'Into the air' : 'Lowest point');
      high.at = way.highest;
      for (const { dot, name, at } of marks) {
        dot.visible = at !== null;
        if (!at) continue;
        name.set(at[0] / R, at[1] / R, 0);
        // The names stand outside, where only the dark sky is.
        name.multiplyScalar(1 + (18 * kit.pixel) / name.length()).applyMatrix4(plane.matrixWorld);
        dot.put(0, ...new Vector3(at[0] / R, at[1] / R, 0).applyMatrix4(plane.matrixWorld).toArray());
        dot.show();
      }
    };
    /** The way that it was on before, as a dashed line. Where the two are too close to tell apart, only the new one is drawn. */
    const dash = () => {
      drawnFor = kit.pixel;
      const finer = kit.view === WITH ? FINER : 1;
      const now = flat(way).map(([x, y]) => Math.hypot(x as number, y as number));
      const from = Math.atan2(way.points[0] ?? 0, way.points[1] ?? 0);
      const apart = ([x = 0, y = 0]: number[]) => {
        const piece = Math.round((((Math.atan2(x, y) - from + 4 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * PIECES);
        return Math.abs((now[piece] ?? 0) - Math.hypot(x, y)) > 2.2 * drawnFor;
      };
      before.wipe();
      const points = old ? flat(old) : [];
      for (let i = 0; i + 1 < points.length; i++) {
        const [a = [], b = []] = [points[i], points[i + 1]];
        if (!apart(a)) continue;
        const at = (k: number) => a.map((v, n) => v + (((b[n] ?? 0) - v) * k) / finer) as [number, number, number];
        for (let k = 0; k < finer; k++) if ((i * finer + k) % 3 < 2) before.line(...at(k), ...at(k + 1));
      }
      before.done();
    };

    const [along, up, side, here] = [new Vector3(), new Vector3(), new Vector3(0, 0, 1), new Vector3()];
    const [out, ahead, back] = [new Vector3(), new Vector3(), new Vector3(0, 0, -1)];
    const [mount, frame] = [new Matrix4(), new Matrix4()];
    return {
      begin(s) {
        burst = { from: Number.NEGATIVE_INFINITY, way: 1, times: 0 };
        pressed = s.faster - s.slower;
        facing = { way: 1, from: Number.NEGATIVE_INFINITY };
        old = null;
        show(s);
        dash();
      },
      step(s, _, time) {
        const now = s.faster - s.slower;
        if (now === pressed) return;
        const direction = Math.sign(now - pressed);
        const again = time - burst.from < WORDS && direction === burst.way;
        if (!again) old = way;
        burst = {
          from: time,
          way: direction,
          times: (again ? burst.times : 0) + Math.abs(now - pressed),
        };
        if (direction !== facing.way) facing = { way: direction, from: time };
        pressed = now;
        kit.names.rename(words, `${direction > 0 ? '+' : '−'}${burst.times * PUSH} m/s`);
        show(s);
        dash();
      },
      draw(s, _, time) {
        // In a low picture, as on a phone, the buttons would lie over Earth.
        kit.standBack(kit.view === WITH || kit.room.tall > 420 ? 1 : 1.3, 1);
        if (kit.pixel !== drawnFor) {
          show(s);
          dash();
        }
        const [x = 0, y = 0] = s.at.map((v) => v / R);
        const [u = 0, v = 0] = s.going;
        globe.rotation.y = EARTH_SPIN * time;
        const near = kit.view === WITH;
        const size = near ? SIZE.near : SIZE.far;
        const unit = size.capsule * kit.pixel;
        behind.visible = !near;

        up.set(x, y, 0).normalize();
        along.set(up.y, -up.x, 0);
        kit.ride(near ? mount.makeBasis(along, up, side).setPosition(x, y, 0).premultiply(plane.matrixWorld) : null);

        const angle = STATION_SPEED * time;
        const long = size.station * kit.pixel;
        // The station is drawn beside the way, or the capsule would start inside it. Neither its height nor its lead is changed.
        station.position.set(top * Math.sin(angle), top * Math.cos(angle), -0.62 * long);
        // Its rooms lie along the way, and its beam across it.
        frame.makeBasis(back, out.set(Math.sin(angle), Math.cos(angle), 0), ahead.set(out.y, -out.x, 0));
        station.quaternion.setFromRotationMatrix(frame);
        station.scale.setScalar(long);

        const since = time - burst.from;
        const turned = Math.min(1, (time - facing.from) / TURN);
        const eased = turned * turned * (3 - 2 * turned);
        // To brake, it flies with its engine in front. It always starts with its nose in front.
        const still = facing.from === Number.NEGATIVE_INFINITY;
        const round = Math.PI * (facing.way < 0 ? eased : still ? 0 : 1 - eased);
        capsule.position.set(x, y, 0);
        const hidden = !near && behindEarth(here.copy(capsule.position).applyMatrix4(plane.matrixWorld), kit.camera);
        hide(hidden);
        capsule.rotation.z = Math.atan2(v, u) - Math.PI / 2 + round;
        capsule.scale.setScalar(unit);
        const flame = time - Math.max(burst.from, facing.from + TURN);
        const lit = !s.down && flame >= 0 && flame < FLAME;
        burn(lit ? Math.min(1, flame / 60 + 0.4, (FLAME - flame) / 150) : 0);
        burning = !s.down && since < WORDS;
        push.visible = burning && turned === 1;

        here
          .set(u, v, 0)
          .normalize()
          .multiplyScalar(burst.way * ((NOSE + 2.4) * unit + 30 * kit.pixel));
        words
          .set(x, y, 0)
          .add(here)
          .addScaledVector(up, 12 * kit.pixel)
          .applyMatrix4(plane.matrixWorld);
        weight.position.set(x, y, 0);
        weight.scale.setScalar(kit.pixel);
        pull.set(0, 0, 0, -up.x, -up.y, 0, s.down || hidden ? 0 : size.pull, 1.2 * size.capsule);
      },
    };
  };
