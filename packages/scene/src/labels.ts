import { type Camera, MathUtils, Vector3 } from 'three';
import type { Arrow } from './arrow.ts';

/** Within this many degrees of the line of sight an arrow looks like a dot, so its name says which way it points. */
const END_ON = Math.cos(MathUtils.degToRad(30));
const GAP = 10;
/** Names stay at least this far from the thing an arrow starts from, px. */
const FOOT = 16;
const LINE_HEIGHT = 22;

interface Tag {
  element: HTMLElement;
  name: string;
  arrow: Arrow;
  text: string;
  halfWidth: number;
}

/**
 * Names at the tips of arrows. They repeat what the page says in words, so screen readers skip them. A name keeps clear
 * of its own arrow and of the other names, even when the arrow points straight at the viewer.
 */
export class ArrowNames {
  /** Pixels at the bottom of the picture that names keep out of, because something else is written there. */
  bottomMargin = 0;
  /** Says when something in the scene hides a point, so that no name floats over a thing that can't be seen. */
  isHidden: (at: Vector3) => boolean = () => false;
  private readonly places: { element: HTMLElement; at: Vector3; halfWidth: number }[] = [];
  private readonly host = document.createElement('div');
  private readonly tags: Tag[] = [];
  private readonly foot = new Vector3();
  private readonly tip = new Vector3();
  private readonly sight = new Vector3();

  constructor(host: HTMLElement) {
    this.host.className = 'names';
    this.host.setAttribute('aria-hidden', 'true');
    host.append(this.host);
  }

  /** Returns the element, so that a scene with two grounds can say which one the name is on. */
  add(name: string, className: string, arrow: Arrow): HTMLElement {
    const element = document.createElement('span');
    element.className = className;
    this.host.append(element);
    this.tags.push({ element, name, arrow, text: '', halfWidth: 0 });
    return element;
  }

  /** A name that stands still in the scene, such as a pole. */
  addPlace(name: string, at: Vector3): void {
    const element = document.createElement('span');
    element.className = 'place';
    element.textContent = name;
    this.host.append(element);
    this.places.push({ element, at, halfWidth: element.offsetWidth / 2 });
  }

  draw(camera: Camera, width: number, height: number): void {
    const placed: { x: number; y: number; halfWidth: number }[] = [];
    const toScreen = (v: Vector3) => {
      v.project(camera);
      return v.set(((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height, 0);
    };
    for (const { element, at, halfWidth } of this.places) {
      element.hidden = this.isHidden(at);
      if (element.hidden) continue;
      const { x, y } = toScreen(this.foot.copy(at));
      placed.push({ x, y, halfWidth });
      element.style.transform = `translate(${(x - halfWidth).toFixed(1)}px, ${(y - LINE_HEIGHT / 2).toFixed(1)}px)`;
    }
    for (const tag of this.tags) {
      const { arrow, element } = tag;
      element.hidden = !arrow.visible || this.isHidden(arrow.position);
      if (element.hidden) continue;

      camera.getWorldDirection(this.sight);
      const away = this.tip.copy(arrow.tip).sub(arrow.position).normalize().dot(this.sight);
      this.write(
        tag,
        away > END_ON ? `${tag.name}, away from you` : away < -END_ON ? `${tag.name}, toward you` : tag.name,
      );

      const foot = toScreen(this.foot.copy(arrow.position));
      const tip = toScreen(this.tip.copy(arrow.tip));
      const length = Math.hypot(tip.x - foot.x, tip.y - foot.y);
      const alongX = length > 1 ? (tip.x - foot.x) / length : 0;
      const alongY = length > 1 ? (tip.y - foot.y) / length : -1;
      // How far the middle of the name must go before the whole name is past the tip.
      const clear = Math.min(tag.halfWidth / Math.abs(alongX), LINE_HEIGHT / 2 / Math.abs(alongY));
      const reach = Math.max(length, FOOT) + GAP + clear;
      const [left, right] = [tag.halfWidth + 6, width - tag.halfWidth - 6];
      const [top, bottom] = [LINE_HEIGHT, height - this.bottomMargin - LINE_HEIGHT];
      const past = { x: foot.x + alongX * reach, y: foot.y + alongY * reach };
      let x = MathUtils.clamp(past.x, left, right);
      let y = MathUtils.clamp(past.y, top, bottom);
      // Held back by an edge, the name would lie on its own arrow. So it goes beside the arrow instead.
      if (y !== past.y && Math.abs(alongY) > Math.abs(alongX)) {
        const beside = Math.max(foot.x, tip.x) + FOOT + tag.halfWidth;
        x = beside < right ? beside : Math.min(foot.x, tip.x) - FOOT - tag.halfWidth;
      } else if (x !== past.x) {
        const above = Math.min(foot.y, tip.y) - FOOT - LINE_HEIGHT / 2;
        y = above > top ? above : Math.max(foot.y, tip.y) + FOOT + LINE_HEIGHT / 2;
      }
      const near = placed.find(
        (p) => Math.abs(p.x - x) < p.halfWidth + tag.halfWidth && Math.abs(p.y - y) < LINE_HEIGHT,
      );
      if (near) y = near.y + (y < near.y ? -LINE_HEIGHT : LINE_HEIGHT);
      placed.push({ x, y, halfWidth: tag.halfWidth });
      x -= tag.halfWidth;
      y -= LINE_HEIGHT / 2;
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  dispose(): void {
    this.host.remove();
  }

  private write(tag: Tag, text: string): void {
    if (tag.text === text) return;
    tag.text = text;
    tag.element.textContent = text;
    tag.halfWidth = tag.element.offsetWidth / 2;
  }
}
