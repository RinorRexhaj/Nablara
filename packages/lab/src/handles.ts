import type { Point } from '@nablara/scene/pieces';
import { type Camera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Control } from './define.ts';

type Values = Record<string, number>;

/** A thing in the scene that can be taken by hand. It never does more than the sliders do. */
export interface Handle {
  /** Where the thing is, and how far around that it can be taken, in scene units. */
  at: Vector3;
  reach: number;
  /** It moves along a line, on a level or upright plane given by the direction square to it, or on a ball. */
  track: { line: Point } | { plane: Point } | { ball: number; middle: Point };
  /** What the settings are when the thing is at a place. They are kept within what the sliders can do. */
  set(at: Vector3): Values;
  /** Shows the way that the thing can go. Runs when it is taken, and when it is let go. */
  taken?(held: boolean): void;
}

/** A value that the slider could have given too: between its ends, and on one of its steps. */
export function settle(controls: readonly Control<Values>[], values: Values): Values {
  const all: Values = {};
  for (const [key, value] of Object.entries(values)) {
    const control = controls.find((one) => one.key === key);
    if (control?.kind !== 'slider' || !Number.isFinite(value)) continue;
    const { min, max, step, size = 1, zero = 0 } = control;
    const steps = Math.round(((value - zero) / size - min) / step);
    all[key] = Math.min(max, Math.max(min, min + steps * step)) * size + zero;
  }
  return all;
}

/** How near the pointer must come to a small thing, in CSS pixels. A finger needs this much. */
const FINGER = 24;

/** Lets people take things in the scene and move them. A press beside them still turns the scene. */
export class Handles {
  private readonly host: HTMLElement;
  private readonly canvas: HTMLElement;
  private readonly all: readonly Handle[];
  private readonly camera: () => Camera;
  private readonly change: (values: Values) => void;
  private held: { handle: Handle; pointer: number; off: Vector3 } | null = null;
  private readonly ray = new Raycaster();
  private readonly spot = new Vector3();

  constructor(
    host: HTMLElement,
    canvas: HTMLElement,
    all: readonly Handle[],
    camera: () => Camera,
    change: (values: Values) => void,
  ) {
    this.host = host;
    this.canvas = canvas;
    this.all = all;
    this.camera = camera;
    this.change = change;
    if (!all.length) return;
    // The scene is turned by a listener on the canvas. This one hears of a press first, and keeps it if it hits a handle.
    host.addEventListener('pointerdown', this.down, { capture: true });
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
  }

  dispose(): void {
    this.host.removeEventListener('pointerdown', this.down, { capture: true });
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.up);
  }

  private readonly down = (event: PointerEvent): void => {
    if (this.held || event.button !== 0 || event.target !== this.canvas) return;
    const handle = this.under(event);
    const at = handle && this.along(handle, event);
    if (!handle || !at) return;
    event.stopPropagation();
    event.preventDefault();
    this.canvas.setPointerCapture(event.pointerId);
    this.held = { handle, pointer: event.pointerId, off: handle.at.clone().sub(at) };
    this.canvas.style.cursor = 'grabbing';
    handle.taken?.(true);
  };

  private readonly move = (event: PointerEvent): void => {
    const { held } = this;
    if (!held) {
      if (event.pointerType === 'mouse' && !event.buttons) this.canvas.style.cursor = this.under(event) ? 'grab' : '';
      return;
    }
    if (event.pointerId !== held.pointer) return;
    const at = this.along(held.handle, event);
    if (at) this.change(held.handle.set(at.add(held.off)));
  };

  private readonly up = (event: PointerEvent): void => {
    if (event.pointerId !== this.held?.pointer) return;
    this.held.handle.taken?.(false);
    this.held = null;
    this.canvas.style.cursor = '';
  };

  /** The handle under the pointer. Of two, the one whose middle is closer. */
  private under(event: PointerEvent): Handle | null {
    const camera = this.camera();
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const pixels = (at: Vector3) => {
      const { x, y } = at.project(camera);
      return new Vector2(((x + 1) / 2) * width + left, ((1 - y) / 2) * height + top);
    };
    const pointer = new Vector2(event.clientX, event.clientY);
    let [best, near] = [null as Handle | null, 1];
    for (const handle of this.all) {
      const middle = pixels(this.spot.copy(handle.at));
      const edge = pixels(this.spot.copy(handle.at).addScaledVector(right, handle.reach));
      const share = pointer.distanceTo(middle) / Math.max(FINGER, middle.distanceTo(edge));
      if (share < near) [best, near] = [handle, share];
    }
    return best;
  }

  /** The place on the handle's track that lies under the pointer. */
  private along({ at, track }: Handle, event: PointerEvent): Vector3 | null {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const { ray } = this.ray;
    this.ray.setFromCamera(
      new Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2),
      this.camera(),
    );
    const plane = new Plane();
    if ('ball' in track) {
      const middle = new Vector3(...track.middle);
      const near = ray.closestPointToPoint(middle, new Vector3()).sub(middle);
      const inside = track.ball ** 2 - near.lengthSq();
      // Beside the ball, it stays on the rim.
      if (inside > 0) near.addScaledVector(ray.direction, -Math.sqrt(inside));
      return near.setLength(track.ball).add(middle);
    }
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
