import { MathUtils, PerspectiveCamera, Vector3 } from 'three';

/** How far up and down one can look, in degrees. */
const [LOWEST, HIGHEST] = [-25, 80];
/** Who comes down out of the light looks up into it at first, in degrees from the horizon. */
const INTO_THE_LIGHT = 34;
/** From top to bottom when one looks into the light from close by, in degrees. */
const CLOSEST = 7;

export interface LookOptions {
  /** Where the viewer stands. */
  at: Vector3;
  /** Which way the viewer looks at first: degrees from +x toward +z, and up from the horizon. */
  heading: number;
  tilt: number;
  /** Degrees from top to bottom. */
  field: number;
}

/** The camera of someone who stands still and looks around: press and move to turn. All the way round, but not over. */
export class LookAround {
  readonly camera: PerspectiveCamera;
  /** Whether the viewer has turned away from where they looked at first. */
  turned = false;
  /** Another picture is on the canvas, so a press there isn't for this one. */
  asleep = false;
  private heading = 0;
  private tilt = 0;
  private readonly options: LookOptions;
  private readonly canvas: HTMLElement;
  private readonly changed: () => void;
  private readonly settled: () => void;
  /** The finger or mouse that holds the view, and where it was last. */
  private held: { id: number; x: number; y: number } | null = null;
  private readonly to = new Vector3();

  /** `changed` runs when the picture must be drawn again, and `settled` when the viewer has turned. */
  constructor(canvas: HTMLElement, options: LookOptions, changed: () => void, settled: () => void) {
    this.canvas = canvas;
    this.options = options;
    this.changed = changed;
    this.settled = settled;
    this.camera = new PerspectiveCamera(options.field, 1, 0.05, 100);
    this.camera.position.copy(options.at);
    canvas.addEventListener('pointerdown', this.hold);
    canvas.addEventListener('pointermove', this.turn);
    canvas.addEventListener('pointerup', this.release);
    canvas.addEventListener('pointercancel', this.release);
    this.back();
  }

  /** Looks the way it did at first. */
  back(): void {
    this.heading = this.options.heading;
    this.tilt = this.options.tilt;
    this.turned = false;
    this.aim();
  }

  /** Looks from the light overhead down to where the viewer looks at first. `share` is how much of that is done, 0 to 1. */
  lower(share: number): void {
    if (this.turned || this.held) return;
    const left = 1 - share * share * (3 - 2 * share);
    this.tilt = this.options.tilt + (INTO_THE_LIGHT - this.options.tilt) * left;
    this.aim();
  }

  /** Looks into the light at `heading` and `tilt`, in degrees, and closer and closer: 0 is as it was, 1 is all the way. */
  peer(share: number, heading: number, tilt: number): void {
    const { at: _, field, ...first } = this.options;
    const near = share * share * (3 - 2 * share);
    const [fromHeading, fromTilt] = this.turned ? [this.heading, this.tilt] : [first.heading, first.tilt];
    const around = ((((heading - fromHeading) % 360) + 540) % 360) - 180;
    const [own, up] = [this.heading, this.tilt];
    Object.assign(this, { heading: fromHeading + around * near, tilt: fromTilt + (tilt - fromTilt) * near });
    this.camera.fov = field * (CLOSEST / field) ** share;
    this.camera.updateProjectionMatrix();
    this.aim();
    Object.assign(this, { heading: own, tilt: up });
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.hold);
    this.canvas.removeEventListener('pointermove', this.turn);
    this.canvas.removeEventListener('pointerup', this.release);
    this.canvas.removeEventListener('pointercancel', this.release);
  }

  private aim(): void {
    const [heading, tilt] = [MathUtils.degToRad(this.heading), MathUtils.degToRad(this.tilt)];
    this.to.set(Math.cos(tilt) * Math.cos(heading), Math.sin(tilt), Math.cos(tilt) * Math.sin(heading));
    this.camera.lookAt(this.to.add(this.camera.position));
    this.changed();
  }

  private readonly hold = (event: PointerEvent): void => {
    if (this.asleep || this.held || event.button) return;
    this.held = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.canvas.setPointerCapture(event.pointerId);
  };

  /** The place under the finger stays under it. */
  private readonly turn = ({ pointerId, clientX, clientY }: PointerEvent): void => {
    if (this.held?.id !== pointerId) return;
    const perPixel = this.options.field / this.canvas.clientHeight;
    const level = Math.max(0.3, Math.cos(MathUtils.degToRad(this.tilt)));
    this.heading -= ((clientX - this.held.x) * perPixel) / level;
    this.tilt = MathUtils.clamp(this.tilt + (clientY - this.held.y) * perPixel, LOWEST, HIGHEST);
    this.held = { id: pointerId, x: clientX, y: clientY };
    this.turned = true;
    this.aim();
  };

  private readonly release = ({ pointerId }: PointerEvent): void => {
    if (this.held?.id !== pointerId) return;
    this.held = null;
    this.settled();
  };
}
