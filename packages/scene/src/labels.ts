import { type Camera, MathUtils, Vector3 } from 'three';
import type { Arrow } from './arrow.ts';

/** Between the names and whatever the arrows sweep over, px. */
const GAP = 8;
/** Names stay at least this far from the edges of the picture, px. At the top there are other words. */
const EDGE = 8;
const TOP = 40;
const LINE_HEIGHT = 22;

/** The middle of a turn, and how far from it the names keep clear, in scene units. */
export interface Turning {
  middle: Vector3;
  reach: number;
}

/**
 * The names of the arrows, one above the other. They never turn with the arrows: they stand above the turn that the arrows
 * are on, and only move along with it. Each has a small arrow drawn like its own. They repeat what the page says in words,
 * so screen readers skip them.
 */
export class ArrowNames {
  /** Pixels at the bottom of the picture that names keep out of, because something else is written there. */
  bottomMargin = 0;
  /** Says when something in the scene hides a point, so that no name floats over a thing that can't be seen. */
  isHidden: (at: Vector3) => boolean = () => false;
  /** Around both names. It is here so that a scene with two grounds can say which one they are on. */
  readonly element = document.createElement('div');
  /** Where the middle of the names is, px from the left of the picture. */
  x = 0;
  private readonly host = document.createElement('div');
  private readonly arrows: { element: HTMLElement; arrow: Arrow }[] = [];
  private readonly places: { element: HTMLElement; at: Vector3; halfWidth: number }[] = [];
  /** Below the turn, because there was no room above it. They stay there until there is no room below. */
  private below = false;
  private readonly point = new Vector3();
  private readonly up = new Vector3();

  constructor(host: HTMLElement) {
    this.host.className = 'names';
    this.host.setAttribute('aria-hidden', 'true');
    this.element.className = 'arrows';
    this.host.append(this.element);
    host.append(this.host);
  }

  add(name: string, className: string, arrow: Arrow): void {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = name;
    this.element.append(element);
    this.arrows.push({ element, arrow });
  }

  /** A name that stands still in the scene, such as a pole. At `Infinity` nobody sees it. */
  addPlace(name: string, at: Vector3, plate = false): void {
    const element = document.createElement('span');
    element.className = plate ? 'place plate' : 'place';
    element.textContent = name;
    this.host.append(element);
    this.places.push({ element, at, halfWidth: element.offsetWidth / 2 });
  }

  /** Half as wide as what is written at this place, px. Each system has its own letters. */
  halfWidth(at: Vector3): number {
    return this.places.find((place) => place.at === at)?.halfWidth ?? 0;
  }

  /** Writes something else at the place that `addPlace` was given. */
  rename(at: Vector3, name: string): void {
    const place = this.places.find((place) => place.at === at);
    if (!place || place.element.textContent === name) return;
    place.element.textContent = name;
    place.element.hidden = false;
    place.halfWidth = place.element.offsetWidth / 2;
  }

  draw(camera: Camera, width: number, height: number, { middle, reach }: Turning): void {
    const toScreen = (v: Vector3) => {
      v.project(camera);
      return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, z: v.z };
    };
    let shown = 0;
    const isHidden = this.isHidden(middle);
    for (const { element, arrow } of this.arrows) {
      element.hidden = isHidden || !arrow.visible;
      if (!element.hidden) shown++;
    }
    const halfHeight = (shown * LINE_HEIGHT) / 2;
    const halfWidth = shown ? this.element.offsetWidth / 2 : 0;

    this.up.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(reach);
    const { x, y: center } = toScreen(this.point.copy(middle));
    const tall = center - toScreen(this.point.copy(middle).add(this.up)).y; // the reach in pixels
    const [highest, lowest] = [TOP + halfHeight, height - this.bottomMargin - EDGE - halfHeight];
    const away = tall + GAP + halfHeight;
    // At an edge they stay, and arrows may pass behind them. They change sides only before they cover the middle of the turn.
    const least = GAP + halfHeight;
    const [roomAbove, roomBelow] = [center - least >= highest, center + least <= lowest];
    if (this.below ? !roomBelow && roomAbove : !roomAbove && roomBelow) this.below = !this.below;
    this.x = MathUtils.clamp(x, EDGE + halfWidth, width - EDGE - halfWidth);
    const y = MathUtils.clamp(this.below ? center + away : center - away, highest, lowest);
    this.element.style.transform = `translate(${(this.x - halfWidth).toFixed(1)}px, ${(y - halfHeight).toFixed(1)}px)`;

    for (const { element, at, halfWidth: half } of this.places) {
      const place = toScreen(this.point.copy(at));
      const covered =
        shown > 0 &&
        Math.abs(place.x - this.x) < half + halfWidth &&
        Math.abs(place.y - y) < halfHeight + LINE_HEIGHT / 2;
      // Behind the camera a place would come out upside down in front of it. What lies nowhere isn't a number.
      const ahead = place.z <= 1;
      element.hidden = covered || !ahead || this.isHidden(at);
      if (!ahead) continue;
      element.style.transform = `translate(${(place.x - half).toFixed(1)}px, ${(place.y - LINE_HEIGHT / 2).toFixed(1)}px)`;
    }
  }

  dispose(): void {
    this.host.remove();
  }
}
