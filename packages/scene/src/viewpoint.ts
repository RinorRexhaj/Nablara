import { MathUtils, Matrix4, OrthographicCamera, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

type Triple = readonly [number, number, number];

export interface View {
  name: string;
  /** Direction from the middle of the scene to the viewer. */
  from: Triple;
  /** Half the width and height that must fit on screen, in scene units. */
  fit: [halfWidth: number, halfHeight: number];
  /** What this view looks at, if not the middle of the scene. Turned by hand, the scene then turns about it. */
  at?: Triple;
  /** Moves the picture this far to the left, in scene units, to leave room for something on the right. */
  aside?: number;
  /** Flat views have no perspective, so lengths on screen are true. Use them to measure and compare. */
  flat?: boolean;
  /** How close the learner can zoom from here, if not as close as from the other views. */
  nearest?: number;
  /** Never from below what it looks at, for example where the ground is. */
  above?: boolean;
  /** Degrees from top to bottom, if not as usual. A wide view shows much of the sky, and the camera then stands closer. */
  field?: number;
  /** Moves the picture this far down, as a share of its height. So more of the sky shows, and upright things stay upright. */
  rise?: number;
  /** For a view out of somebody's eyes: the camera can look up, and stays where it is. */
  eyes?: boolean;
}

export interface ViewpointOptions {
  views: readonly View[];
  /** What the camera always looks at. */
  middle: Triple;
  /** How close and how far the learner can zoom, in scene units from the middle. */
  nearest?: number;
  farthest?: number;
  /** Whether the scene can be seen from under its middle. Not when it stands on a floor. */
  fromBelow?: boolean;
  /** Something round beside the middle, such as Earth. The learner can zoom close to it, but never into it. */
  ball?: Ball;
}

export interface Ball {
  at: Triple;
  radius: number;
}

/** How far from `middle` a camera has to be in the direction `way`, so that it stands outside the ball, with a little room. */
export function outside({ at, radius }: Ball, middle: Vector3, way: Vector3): number {
  const from = middle.clone().sub(new Vector3(...at));
  const along = from.dot(way);
  const root = along * along - from.lengthSq() + (radius * 1.04) ** 2;
  return root > 0 ? Math.max(0, Math.sqrt(root) - along) : 0;
}

/** A room that the camera stays in, as two of its corners. */
export interface Room {
  from: Triple;
  to: Triple;
}

/** How far from `middle` a camera can go in the direction `way` before it is at a wall of the room. */
export function within({ from, to }: Room, middle: Vector3, way: Vector3): number {
  let far = Number.POSITIVE_INFINITY;
  for (const n of [0, 1, 2] as const) {
    const toward = way.getComponent(n);
    if (toward !== 0) far = Math.min(far, ((toward > 0 ? to[n] : from[n]) - middle.getComponent(n)) / toward);
  }
  return Math.max(0, far);
}

/** What `current` is after the learner turns the scene by hand. */
export const BY_HAND = -1;
/** Degrees from top to bottom, on a stage wide enough for the view. */
const FIELD_OF_VIEW = 34;
const DISTANCE_FOR_FLAT = 10;
/** How far above hilly ground the camera stays at least, in scene units. */
const OVER = 0.22;

/** Where the camera was when it set off, so that it can come back. */
interface Departure {
  view: number;
  place: Vector3;
  /** What was up in the picture. */
  up: Vector3;
  target: Vector3;
  field: number;
  aside: number;
}
const smooth = (share: number) => share * share * (3 - 2 * share);
const UP = new Vector3(0, 1, 0);

/** The camera: a few named views, plus turning by hand. No roll and no sliding away. */
export class Viewpoint {
  current = 0;
  /** The named view that was chosen last. It stays when the learner turns the scene by hand. */
  chosen = 0;
  /** CSS pixels per scene unit in the middle of the current named view. */
  pixelsPerUnit = 1;
  private readonly views: View[];
  private readonly far: number;
  private readonly deep = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 100);
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0.05, 100);
  private readonly orbit: OrbitControls;
  private readonly middle: Triple;
  private readonly nearest: number;
  private readonly lowest: number;
  private readonly ball: Ball | undefined;
  private readonly changed: () => void;
  /** What the camera rides on, if it does: where that is, and how it is turned. */
  private readonly mount = new Matrix4();
  private riding = false;
  /** For a hilly place: how high the ground is there. The camera stays above it, as far from what it looks at as before. */
  ground: ((x: number, z: number) => number) | null = null;
  private room: Room | null = null;
  /** How far away the learner wants the camera, and how far it stands at a wall now: 0 if none is in the way. */
  private wanted = 0;
  private held = 0;
  private aspect = 1;
  private height = 1;
  /** Where the thing is that the camera goes along with. It stays at zero for a scene that stands still. */
  private readonly carried = new Vector3();
  /** How many times farther away than their `fit` says the named views stand now. */
  private back = 1;
  /** Only while the camera flies by itself. */
  private departure: Departure | null = null;

  /** `changed` runs when the picture must be drawn again, and `settled` when the viewer's directions are new. */
  constructor(
    canvas: HTMLElement,
    { views, middle, nearest = 1, farthest = 12, fromBelow = false, ball }: ViewpointOptions,
    changed: () => void,
    settled: () => void,
  ) {
    this.views = [...views];
    this.far = farthest;
    this.changed = changed;
    this.orbit = new OrbitControls(this.deep, canvas);
    this.middle = middle;
    this.nearest = nearest;
    this.ball = ball;
    this.lowest = fromBelow ? Math.PI - 0.15 : Math.PI / 2;
    this.orbit.target.set(...middle);
    this.orbit.enablePan = false;
    this.orbit.minPolarAngle = 0.15;
    this.orbit.maxPolarAngle = this.lowest;
    this.orbit.maxDistance = farthest;
    this.orbit.addEventListener('start', () => this.takeOver());
    this.orbit.addEventListener('change', () => {
      this.stepOut();
      this.stepUp();
      this.stepIn();
      changed();
    });
    this.orbit.addEventListener('end', settled);
  }

  /** Out of the round thing that nobody should be in. */
  private stepOut(): void {
    if (!this.ball) return;
    let { ball } = this;
    if (this.riding) {
      const at = new Vector3(...ball.at).applyMatrix4(this.mount.clone().invert());
      ball = { at: at.toArray(), radius: ball.radius };
    }
    const { position } = this.deep;
    const way = position.clone().sub(this.orbit.target);
    const [now, least] = [way.length(), outside(ball, this.orbit.target, way.normalize())];
    if (this.camera === this.deep && now < least) position.copy(this.orbit.target).addScaledVector(way, least);
  }

  /** Keeps the camera in a room, and never higher over what it looks at than `highest`, in radians. */
  stayWithin(room: Room, highest: number): void {
    this.room = room;
    this.orbit.minPolarAngle = Math.PI / 2 - highest;
  }

  /** Back into the room. Where a wall is near, the camera stands closer, and farther away again where there is space. */
  private stepIn(): void {
    const { deep, room, orbit } = this;
    if (!room || this.camera !== deep || this.departure || this.riding) return;
    const way = deep.position.clone().sub(orbit.target);
    const now = way.length();
    if (!this.held || Math.abs(now - this.held) > 1e-4 * this.held) this.wanted = now;
    const most = within(room, orbit.target, way.normalize());
    this.held = most < this.wanted ? most : 0;
    deep.position.copy(orbit.target).addScaledVector(way, Math.min(most, this.wanted));
  }

  /** Out of a hill. */
  private stepUp(): void {
    const { deep, ground, orbit } = this;
    if (!ground || this.camera !== deep || this.departure || this.riding) return;
    const way = deep.position.clone().sub(orbit.target);
    const far = way.length();
    // Higher up it stands closer to the middle, where the ground can be higher still.
    for (let i = 0; i < 3; i++) {
      const least = ground(orbit.target.x + way.x, orbit.target.z + way.z) + OVER - orbit.target.y;
      const flat = Math.hypot(way.x, way.z);
      if (way.y >= least || flat === 0) break;
      const y = Math.min(least, 0.9 * far);
      const share = Math.sqrt(far * far - y * y) / flat;
      way.set(way.x * share, y, way.z * share);
    }
    deep.position.copy(orbit.target).add(way);
    deep.lookAt(orbit.target);
  }

  get camera(): PerspectiveCamera | OrthographicCamera {
    return this.orbit.object as PerspectiveCamera | OrthographicCamera;
  }

  show(index: number): void {
    const view = this.views[index];
    if (!view) return;
    this.current = this.chosen = index;
    const [halfWidth, halfHeight] = view.fit;
    const half = Math.max(halfHeight, halfWidth / this.aspect);
    this.pixelsPerUnit = this.height / 2 / half / this.back;
    this.orbit.target.set(...(view.at ?? this.middle)).add(this.carried);
    this.orbit.minDistance = view.nearest ?? this.nearest;
    this.orbit.maxPolarAngle = view.above ? Math.PI / 2 : view.eyes ? Math.PI - 0.15 : this.lowest;
    this.place(view.flat ? this.flat : this.deep, new Vector3(...view.from), half, view);
    this.orbit.maxDistance = view.eyes ? this.camera.position.distanceTo(this.orbit.target) : this.far;
    if (view.eyes) this.orbit.minDistance = this.orbit.maxDistance;
  }

  /** Lets a named view look another way from now on. With `now`, the camera turns there at once if it still shows that view. */
  aim(index: number, from: Triple, at: Triple, now: boolean): void {
    const view = this.views[index];
    if (!view) return;
    this.views[index] = { ...view, from, at };
    if (now && this.current === index && !this.departure) this.show(index);
  }

  resize(width: number, height: number): void {
    this.aspect = width / height;
    this.height = height;
    this.deep.aspect = this.aspect;
    this.deep.updateProjectionMatrix();
    if (this.current !== BY_HAND && !this.departure) this.show(this.current);
  }

  /**
   * Goes along with something that moves: the camera and what it looks at are as far from it as before, in every view and also when it was
   * turned or zoomed by hand. So zooming in leads to the thing itself.
   */
  follow(x: number, y: number, z: number): void {
    const { carried, orbit, departure } = this;
    const way = new Vector3(x, y, z).sub(carried);
    if (way.lengthSq() === 0) return;
    carried.set(x, y, z);
    orbit.target.add(way);
    if (!departure) orbit.object.position.add(way);
    departure?.place.add(way);
    departure?.target.add(way);
  }

  /**
   * Stands this many times farther away than the named views say, for things that move apart. Who has zoomed in keeps their distance, by as
   * much as `hold` says, from 0 to 1.
   */
  standBack(back: number, hold = 0): void {
    const { orbit, deep, departure } = this;
    if (departure || back === this.back) return;
    const more = back / this.back;
    this.back = back;
    if (this.current !== BY_HAND) this.show(this.current);
    else
      deep.position
        .sub(orbit.target)
        .multiplyScalar(more ** (1 - hold))
        .add(orbit.target);
  }
  /** How many CSS pixels high the picture is. */
  get tall(): number {
    return this.height;
  }
  /** How far the camera is from what it looks at. */
  get distance(): number {
    return this.orbit.object.position.distanceTo(this.orbit.target);
  }
  /** For a thing whose size in the scene changes: how close the learner can come to it now. Who is closer already gets moved away. */
  keepOff(nearest: number): void {
    const { orbit, deep } = this;
    if (this.departure) return;
    orbit.minDistance = nearest;
    // A longer way in goes faster, so nobody has to turn the wheel for ever.
    orbit.zoomSpeed = Math.max(1, Math.log(this.far / nearest) / Math.log(this.far));
    if (this.camera !== deep || this.current !== BY_HAND || this.distance >= nearest) return;
    deep.position.sub(orbit.target).setLength(nearest).add(orbit.target);
  }

  /**
   * Lets the camera ride on something that moves and turns: from now on, the views and what the learner does by hand count from
   * there. `mount` says where that is and how it is turned, and with `null` the camera gets off. So what flies round Earth always
   * flies the same way across the picture, and Earth turns below it.
   */
  ride(mount: Matrix4 | null): void {
    this.riding = mount !== null;
    if (mount) this.mount.copy(mount);
  }

  /** Draws with the camera where it is seen from outside. Turning by hand only knows its place on what it rides on. */
  shoot(draw: (camera: PerspectiveCamera | OrthographicCamera) => void): void {
    const { camera } = this;
    this.stepUp();
    this.stepIn();
    if (!this.riding) {
      draw(camera);
      return;
    }
    this.stepOut();
    camera.updateMatrixWorld(true);
    camera.matrixWorld.premultiply(this.mount);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.matrixWorldAutoUpdate = false;
    draw(camera);
    camera.matrixWorldAutoUpdate = true;
    camera.updateMatrixWorld(true);
  }

  /**
   * Takes the camera from where it is to another place, looking at `look` in the end. `share` is how much of the way is behind
   * it, from 0 to 1. It turns around the middle of the scene while it comes closer, so it never flies through what is there.
   * `surface` is how far from the middle that ends. Until `comeBack`, the learner can't turn the scene.
   */
  fly(share: number, to: Vector3, look: Vector3, surface: number): void {
    const { deep } = this;
    const { place, up, target, field, aside } = this.leave();
    const middle = new Vector3(...this.middle);
    const [from, end] = [place.clone().sub(middle), to.clone().sub(middle)];
    // It gets closer by the same share in every moment, so that it doesn't seem to rush at the end.
    const above = (from.length() - surface) * ((end.length() - surface) / (from.length() - surface)) ** smooth(share);
    const turn = new Quaternion().setFromUnitVectors(from.clone().normalize(), end.clone().normalize());
    const part = new Quaternion().slerp(turn, smooth(Math.min(1, share * 1.25)));
    deep.position.copy(
      from
        .normalize()
        .applyQuaternion(part)
        .multiplyScalar(surface + above)
        .add(middle),
    );
    const soon = smooth(Math.min(1, share * 1.6));
    deep.fov = field + (FIELD_OF_VIEW - field) * soon;
    deep.setViewOffset(this.aspect, 1, aside * (1 - soon), 0, this.aspect, 1);
    // From straight above the pole, up in the picture isn't up in the scene. It becomes that on the way, without a jerk.
    deep.up.copy(up).applyQuaternion(part).lerp(UP, soon);
    deep.lookAt(target.clone().lerp(look, soon));
    deep.up.copy(UP);
    this.changed();
  }

  /** Whether the camera is on a way of its own, and hasn't come back. */
  get away(): boolean {
    return this.departure !== null;
  }

  /**
   * Takes the camera part of the way to another place, in a straight line, looking at `look` in the end. With a share of 0 it is
   * where it was. On a narrow stage it sees a wider angle, as in the named views. Until `comeBack`, the learner can't turn the scene.
   */
  approach(share: number, to: Vector3, look: Vector3): void {
    const { deep } = this;
    const { place, target, field, aside } = this.leave();
    const part = smooth(Math.min(1, Math.max(0, share)));
    const end =
      2 *
      MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) * Math.max(1, 1.5 / this.aspect)));
    deep.position.lerpVectors(place, to, part);
    deep.fov = field + (end - field) * part;
    deep.setViewOffset(this.aspect, 1, aside * (1 - part), 0, this.aspect, 1);
    deep.lookAt(target.clone().lerp(look, part));
    this.changed();
  }

  /** Remembers where the camera sets off, once for each way. */
  private leave(): Departure {
    const { deep, orbit } = this;
    if (!this.departure) {
      const view = this.current;
      if (this.camera !== deep) this.takeOver();
      this.departure = {
        view,
        place: deep.position.clone(),
        up: UP.clone().applyQuaternion(deep.quaternion),
        target: orbit.target.clone(),
        field: deep.fov,
        aside: deep.view?.enabled ? deep.view.offsetX : 0,
      };
      orbit.enabled = false;
    }
    return this.departure;
  }

  /** Whether the learner can turn the scene. Not while something else is on the same canvas. */
  set awake(awake: boolean) {
    this.orbit.enabled = awake;
  }

  /** Puts the camera back to where it set off. */
  comeBack(): void {
    if (!this.departure) return;
    const { view, place, target, field, aside } = this.departure;
    this.departure = null;
    this.orbit.enabled = true;
    if (view !== BY_HAND) {
      this.show(view);
      return;
    }
    this.current = view;
    this.orbit.target.copy(target);
    this.deep.position.copy(place);
    this.deep.fov = field;
    this.deep.setViewOffset(this.aspect, 1, aside, 0, this.aspect, 1);
    this.deep.lookAt(target);
    this.changed();
  }

  /** Which way is right, up and toward the viewer, for saying directions in words. */
  axes(): { right: Triple; up: Triple; toward: Triple } {
    this.camera.updateMatrixWorld();
    const column = (i: number) => new Vector3().setFromMatrixColumn(this.camera.matrixWorld, i).toArray();
    return { right: column(0), up: column(1), toward: column(2) };
  }

  dispose(): void {
    this.orbit.dispose();
  }

  /**
   * Shows `half` scene units between the middle of the screen and its top edge. A narrow stage needs more than the view's
   * own `halfHeight`. The camera then sees a wider angle and stays where it is, so the perspective, and with it the picture,
   * is the same at every size.
   */
  private place(camera: PerspectiveCamera | OrthographicCamera, from: Vector3, half: number, view: View): void {
    this.orbit.object = camera;
    this.held = 0;
    let distance = DISTANCE_FOR_FLAT;
    if (camera === this.deep) {
      distance = view.fit[1] / Math.tan(MathUtils.degToRad((view.field ?? FIELD_OF_VIEW) / 2));
      this.deep.fov = 2 * MathUtils.radToDeg(Math.atan(half / distance));
      this.deep.updateProjectionMatrix();
    } else {
      this.flat.top = half;
      this.flat.bottom = -half;
      this.flat.right = half * this.aspect;
      this.flat.left = -this.flat.right;
      this.flat.updateProjectionMatrix();
    }
    // Sliding the camera's window keeps the perspective, and the scene still turns about its middle.
    camera.setViewOffset(this.aspect, 1, (view.aside ?? 0) / (2 * half), -(view.rise ?? 0), this.aspect, 1);
    // Farther away, a flat view shows more, as the others do by themselves.
    this.flat.zoom = 1 / this.back;
    this.flat.updateProjectionMatrix();
    camera.position.copy(this.orbit.target).addScaledVector(from.normalize(), distance * this.back);
    camera.lookAt(this.orbit.target);
    this.changed();
  }

  /** Turning a flat view by hand would lose its point, so it becomes the 3D view, from the same side and at the same size. */
  private takeOver(): void {
    const view = this.views[this.current];
    if (view?.flat) this.place(this.deep, this.flat.position.clone().sub(this.orbit.target), this.flat.top, view);
    this.current = BY_HAND;
  }
}
