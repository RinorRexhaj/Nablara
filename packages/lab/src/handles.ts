import type { Point } from '@nablara/scene/pieces';
import { type Camera, type Object3D, type PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Values } from './settle.ts';

/** A thing in the scene that can be taken by hand. It never does more than the sliders do. */
export interface Handle {
  /** Where the thing is, and how far around that it can be taken, in scene units. */
  at: Vector3;
  reach: number;
  /**
   * It moves along a line, on a level or upright plane given by the direction square to it, along a path through many points, or on a ball
   * round the viewer, as things in the sky do.
   */
  track: { line: Point } | { plane: Point } | { path: readonly Point[] } | { sky: true };
  /** What the settings are when the thing is at a place. They are kept within what the sliders can do. */
  set(at: Vector3): Values;
  /** Shows the way that the thing can go. Runs when it is taken, and when it is let go. */
  taken?(held: boolean): void;
}

/** A thing that is held down like a pedal, and comes up when it is let go. While it is held, it can be pulled along a line. */
export interface Hold {
  /** What can be pressed. A press beside it still turns the scene. */
  shapes: readonly Object3D[];
  /** Whether it can be pressed now. If not, a press on it turns the scene too. */
  when(): boolean;
  line: Point;
  /** What the settings are while it is held, and pulled this far along the line. The sliders' limits hold here too. */
  set(pulled: number): Values;
  /** What they are when it is let go. */
  free: Values;
}

/** How near the pointer must come to a small thing, in CSS pixels. A finger needs this much. */
const FINGER = 24;
/** A line that looks shorter than this share of its length points at the viewer. Nobody can pull along it then. */
const SHORT = 0.35;

/** Lets people take things in the scene and move them. A press beside them still turns the scene. */
export class Handles {
  private readonly host: HTMLElement;
  private readonly canvas: HTMLElement;
  private readonly all: readonly Handle[];
  private readonly camera: () => Camera;
  private readonly change: (values: Values, same?: boolean) => void;
  private held: { handle: Handle; pointer: number; off: Vector3; beside: Vector2 } | null = null;
  private readonly holds: readonly Hold[];
  private readonly started: () => void;
  /** What is held down, where it was pressed, there and on the screen, and the pointer's latest event. */
  private pressed: { hold: Hold; at: Vector3; from: Vector2; latest: PointerEvent } | null = null;
  private replaying = false;
  private readonly ray = new Raycaster();
  private readonly spot = new Vector3();

  constructor(
    host: HTMLElement,
    canvas: HTMLElement,
    all: readonly Handle[],
    camera: () => Camera,
    /** `same` means that this still belongs to the press before. */
    change: (values: Values, same?: boolean) => void,
    holds: readonly Hold[],
    /** Runs when something is pressed, after its first values. */
    started: () => void,
  ) {
    this.host = host;
    this.canvas = canvas;
    this.all = all;
    this.camera = camera;
    this.change = change;
    this.holds = holds;
    this.started = started;
    // Lines are too thin to press.
    this.ray.params.Line.threshold = 0;
    if (!all.length && !holds.length) return;
    // The scene is turned by a listener on the canvas. This one hears of a press first, and keeps it if it hits a handle.
    host.addEventListener('pointerdown', this.down, { capture: true });
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    canvas.addEventListener('lostpointercapture', this.up);
  }

  dispose(): void {
    this.host.removeEventListener('pointerdown', this.down, { capture: true });
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.up);
    this.canvas.removeEventListener('lostpointercapture', this.up);
  }

  private readonly down = (event: PointerEvent): void => {
    if (this.replaying || event.target !== this.canvas) return;
    if (this.pressed) {
      if (event.pointerType === 'touch') this.handOver();
      return;
    }
    if (this.held || event.button !== 0) return;
    const handle = this.under(event);
    const at = handle && this.along(handle, event);
    // A second finger belongs to the first one, which turns the scene.
    const found = at || !event.isPrimary ? null : this.holdUnder(event);
    if (!at && !found) return;
    event.stopPropagation();
    event.preventDefault();
    this.canvas.setPointerCapture(event.pointerId);
    this.canvas.style.cursor = 'grabbing';
    if (handle && at) {
      const beside = this.pixels(this.spot.copy(handle.at)).sub(new Vector2(event.clientX, event.clientY));
      this.held = { handle, pointer: event.pointerId, off: handle.at.clone().sub(at), beside };
      handle.taken?.(true);
    } else if (found) {
      this.pressed = { ...found, from: new Vector2(event.clientX, event.clientY), latest: event };
      this.change(found.hold.set(0));
      this.started();
    }
  };

  private readonly move = (event: PointerEvent): void => {
    const { held, pressed } = this;
    if (pressed) {
      if (event.pointerId !== pressed.latest.pointerId) return;
      pressed.latest = event;
      this.change(pressed.hold.set(this.pulled(pressed)), true);
      return;
    }
    if (!held) {
      if (event.pointerType === 'mouse' && !event.buttons)
        this.canvas.style.cursor = this.under(event) ? 'grab' : this.holdUnder(event) ? 'pointer' : '';
      return;
    }
    if (event.pointerId !== held.pointer) return;
    const { handle, off, beside } = held;
    if ('path' in handle.track) {
      const pointer = new Vector2(event.clientX, event.clientY).add(beside);
      this.change(handle.set(nearest(handle.track.path, handle.at, pointer, (place) => this.pixels(place))));
      return;
    }
    if ('sky' in handle.track) {
      this.aim({ clientX: event.clientX + beside.x, clientY: event.clientY + beside.y });
      const { origin, direction } = this.ray.ray;
      this.change(handle.set(origin.clone().addScaledVector(direction, handle.at.distanceTo(origin))));
      return;
    }
    const at = this.along(handle, event);
    if (at) this.change(handle.set(at.add(off)));
  };

  private readonly up = (event: PointerEvent): void => {
    if (event.pointerId === this.pressed?.latest.pointerId) this.letGo();
    if (event.pointerId !== this.held?.pointer) return;
    this.held.handle.taken?.(false);
    this.held = null;
    this.canvas.style.cursor = '';
  };

  private letGo(): void {
    if (!this.pressed) return;
    const { free } = this.pressed.hold;
    this.pressed = null;
    this.canvas.style.cursor = '';
    this.change(free, true);
  }

  /** With a second finger people want to zoom. So what the first one holds is let go, and the camera gets to know that finger. */
  private handOver(): void {
    const latest = this.pressed?.latest;
    this.letGo();
    this.replaying = true;
    this.canvas.dispatchEvent(new PointerEvent('pointerdown', latest));
    this.replaying = false;
  }

  private holdUnder(event: PointerEvent): { hold: Hold; at: Vector3 } | null {
    const now = this.holds.filter((hold) => hold.when());
    if (!now.length) return null;
    this.aim(event);
    for (const hold of now) {
      const [hit] = this.ray.intersectObjects([...hold.shapes]);
      if (hit) return { hold, at: hit.point };
    }
    return null;
  }

  /**
   * How far the pointer has moved along the line as it looks on the screen, in scene units. It is measured there, because in the
   * scene a pixel can be metres long where the line leads away from the viewer.
   */
  private pulled({ hold, at, from, latest }: NonNullable<typeof this.pressed>): number {
    const line = new Vector3(...hold.line).normalize().multiplyScalar(0.01);
    const right = new Vector3().setFromMatrixColumn(this.camera().matrixWorld, 0);
    const here = this.pixels(this.spot.copy(at));
    const unit = this.pixels(this.spot.copy(at).add(right)).distanceTo(here);
    const way = this.pixels(this.spot.copy(at).add(line)).sub(here).divideScalar(0.01);
    if (way.length() < SHORT * unit) return 0;
    return new Vector2(latest.clientX, latest.clientY).sub(from).dot(way.normalize()) / unit;
  }

  /** Where on the page a place in the scene is seen. It changes `at`. */
  private pixels(at: Vector3): Vector2 {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const seen = onScreen(at, this.camera());
    return seen ? new Vector2(seen.x * width + left, seen.y * height + top) : new Vector2(NOWHERE, NOWHERE);
  }

  /** Points the ray at what is under the pointer. */
  private aim(event: Pick<PointerEvent, 'clientX' | 'clientY'>): void {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      new Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2),
      this.camera(),
    );
  }

  /** The handle under the pointer. Of two, the one whose middle is closer. */
  private under(event: PointerEvent): Handle | null {
    const right = new Vector3().setFromMatrixColumn(this.camera().matrixWorld, 0);
    const pointer = new Vector2(event.clientX, event.clientY);
    let [best, near] = [null as Handle | null, 1];
    for (const handle of this.all) {
      const middle = this.pixels(this.spot.copy(handle.at));
      const edge = this.pixels(this.spot.copy(handle.at).addScaledVector(right, handle.reach));
      const share = pointer.distanceTo(middle) / Math.max(FINGER, middle.distanceTo(edge));
      if (share < near) [best, near] = [handle, share];
    }
    return best;
  }

  /** The place on the handle's track that lies under the pointer. */
  private along({ at, track }: Handle, event: PointerEvent): Vector3 | null {
    const { ray } = this.ray;
    this.aim(event);
    const plane = new Plane();
    if ('path' in track || 'sky' in track) return at.clone();
    if ('plane' in track)
      return ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(new Vector3(...track.plane), at), new Vector3());
    // Of all planes through the line, the one that faces the viewer most.
    const line = new Vector3(...track.line).normalize();
    const facing = ray.direction.clone().addScaledVector(line, -ray.direction.dot(line));
    if (facing.lengthSq() < 1e-4) return null;
    const hit = ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(facing.normalize(), at), new Vector3());
    return hit && line.multiplyScalar(hit.sub(at).dot(line)).add(at);
  }
}

/** Where something is that can't be seen: far from every pointer. */
const NOWHERE = 1e6;
/**
 * Where a place is in the picture, from 0 to 1 to the right and down. Null for what lies behind the camera: worked out as usual, it would seem
 * to be in front, on the other side.
 */
export function onScreen(at: Vector3, camera: Camera): { x: number; y: number } | null {
  at.applyMatrix4(camera.matrixWorldInverse);
  if ((camera as PerspectiveCamera).isPerspectiveCamera && at.z > -1e-4) return null;
  at.applyMatrix4(camera.projectionMatrix);
  return { x: (at.x + 1) / 2, y: (1 - at.y) / 2 };
}

/** Two places on a path that look about as near to the pointer, in CSS pixels. The thing goes to the one closer to where it is. */
const ALIKE = 4;

/**
 * The place on a path that looks nearest to the pointer. So the pointer can leave the path, and past an end of it the thing stays
 * at that end. `at` is where the thing is: seen from its side, a path can lie over itself. `pixels` says where on the page a
 * place is seen, and may change what it is given.
 */
export function nearest(
  path: readonly Point[],
  at: Vector3,
  pointer: Vector2,
  pixels: (place: Vector3) => Vector2,
): Vector3 {
  const point = (i: number) => new Vector3(...(path[i] as Point));
  const far = (place: Vector3) => pixels(place.clone()).distanceTo(pointer);
  const away = path.map((_, k) => far(point(k)));
  const enough = Math.min(...away) + ALIKE;
  let i = -1;
  for (const [k, one] of away.entries())
    if (one <= enough && (i < 0 || point(k).distanceTo(at) < point(i).distanceTo(at))) i = k;
  // From there on to the nearest place around it.
  let least = away[i] as number;
  for (const way of [1, -1])
    for (let k = i + way; (away[k] ?? least) < least; k += way) [i, least] = [k, away[k] as number];
  // Between the points, on the piece before it or after it.
  let best = point(i);
  for (const k of [i - 1, i + 1]) {
    if (k < 0 || k >= path.length) continue;
    const from = pixels(point(i));
    const piece = pixels(point(k)).sub(from);
    const share = Math.min(1, Math.max(0, pointer.clone().sub(from).dot(piece) / Math.max(1e-6, piece.lengthSq())));
    const place = point(i).lerp(point(k), share);
    const next = far(place);
    if (next < least) [best, least] = [place, next];
  }
  return best;
}
