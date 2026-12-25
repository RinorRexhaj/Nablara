import { MathUtils, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

type Triple = [number, number, number];

export interface View {
  name: string;
  /** Direction from the middle of the scene to the viewer. */
  from: Triple;
  /** Half the width and height that must fit on screen, in scene units. */
  fit: [halfWidth: number, halfHeight: number];
  /** Flat views have no perspective, so lengths on screen are true. Use them to measure and compare. */
  flat?: boolean;
}

/** What `current` is after the learner turns the scene by hand. */
export const BY_HAND = -1;
const FIELD_OF_VIEW = 34;
const DISTANCE_FOR_FLAT = 10;

/** The camera: a few named views, plus turning by hand. No roll, no sliding away, and never from under the floor. */
export class Viewpoint {
  current = 0;
  /** CSS pixels per scene unit in the middle of the current named view. */
  pixelsPerUnit = 1;
  private readonly views: readonly View[];
  private readonly deep = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.05, 100);
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0.05, 100);
  private readonly orbit: OrbitControls;
  private readonly changed: () => void;
  private aspect = 1;
  private height = 1;

  /** `changed` runs when the picture must be drawn again, and `settled` when the viewer's directions are new. */
  constructor(canvas: HTMLElement, views: readonly View[], middle: Triple, changed: () => void, settled: () => void) {
    this.views = views;
    this.changed = changed;
    this.orbit = new OrbitControls(this.deep, canvas);
    this.orbit.target.set(...middle);
    this.orbit.enablePan = false;
    this.orbit.minPolarAngle = 0.15;
    this.orbit.maxPolarAngle = Math.PI / 2;
    this.orbit.minDistance = 1;
    this.orbit.maxDistance = 12;
    this.orbit.addEventListener('start', () => this.takeOver());
    this.orbit.addEventListener('change', changed);
    this.orbit.addEventListener('end', settled);
  }

  get camera(): PerspectiveCamera | OrthographicCamera {
    return this.orbit.object as PerspectiveCamera | OrthographicCamera;
  }

  show(index: number): void {
    const view = this.views[index];
    if (!view) return;
    this.current = index;
    const [halfWidth, halfHeight] = view.fit;
    const half = Math.max(halfHeight, halfWidth / this.aspect);
    this.pixelsPerUnit = this.height / 2 / half;
    this.place(view.flat ? this.flat : this.deep, new Vector3(...view.from), half);
  }

  resize(width: number, height: number): void {
    this.aspect = width / height;
    this.height = height;
    this.deep.aspect = this.aspect;
    this.deep.updateProjectionMatrix();
    if (this.current !== BY_HAND) this.show(this.current);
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

  /** Puts a camera where `half` scene units fit between the middle of the screen and its top edge. */
  private place(camera: PerspectiveCamera | OrthographicCamera, from: Vector3, half: number): void {
    this.orbit.object = camera;
    const distance = camera === this.flat ? DISTANCE_FOR_FLAT : half / Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2));
    if (camera === this.flat) {
      this.flat.top = half;
      this.flat.bottom = -half;
      this.flat.right = half * this.aspect;
      this.flat.left = -this.flat.right;
      this.flat.updateProjectionMatrix();
    }
    camera.position.copy(this.orbit.target).addScaledVector(from.normalize(), distance);
    camera.lookAt(this.orbit.target);
    this.changed();
  }

  /** Turning a flat view by hand would lose its point, so it becomes the 3D view, from the same side and at the same size. */
  private takeOver(): void {
    if (this.camera === this.flat)
      this.place(this.deep, this.flat.position.clone().sub(this.orbit.target), this.flat.top);
    this.current = BY_HAND;
  }
}
