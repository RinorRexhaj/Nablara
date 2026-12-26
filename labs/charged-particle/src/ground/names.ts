import { type Camera, MathUtils, Vector3 } from 'three';

/** Names stay this far from the sides of the picture, px. Above and below there are other words. */
const EDGE = 8;
const [TOP, BOTTOM] = [40, 56];
/** How tall a name is, and how far apart two of them stay, px. */
const [TALL, APART] = [22, 4];

interface Name {
  element: HTMLElement;
  /** Which way to look from the camera to see the place, or null while there is nothing to name. */
  toward: Vector3 | null;
  width: number;
}

/**
 * The names of the gases, in the light they give off. The page says the same in words, so screen readers skip them. Each gas
 * has a shape of its own, so colour alone doesn't say which it is.
 */
export class GasNames {
  private readonly host = document.createElement('div');
  private readonly all = new Map<string, Name>();
  private readonly point = new Vector3();

  constructor(host: HTMLElement) {
    this.host.className = 'names';
    this.host.setAttribute('aria-hidden', 'true');
    host.append(this.host);
  }

  add(id: string, gas: 'oxygen' | 'nitrogen', color: string): void {
    const element = document.createElement('span');
    element.className = `gas ${gas}`;
    element.style.setProperty('--light', `var(${color})`);
    element.hidden = true;
    this.host.append(element);
    this.all.set(id, { element, toward: null, width: 0 });
  }

  /** Says what stands where, or takes a name away. */
  set(id: string, text: string, toward: Vector3 | null): void {
    const name = this.all.get(id);
    if (!name) return;
    name.toward = toward;
    if (!toward || name.element.textContent === text) return;
    name.element.textContent = text;
    name.element.hidden = false;
    name.width = name.element.offsetWidth;
  }

  draw(camera: Camera, width: number, height: number): void {
    /** The names already placed, from the highest down: a lower one makes room for them. */
    const placed: { left: number; right: number; top: number }[] = [];
    for (const { element, toward, width: wide } of this.all.values()) {
      element.hidden = true;
      if (!toward) continue;
      const { x, y, z } = this.point.copy(toward).multiplyScalar(50).add(camera.position).project(camera);
      if (z > 1 || Math.abs(x) > 1 || Math.abs(y) > 1.1) continue; // behind the viewer, or outside the picture
      element.hidden = false;
      const left = MathUtils.clamp(((x + 1) / 2) * width - wide / 2, EDGE, width - wide - EDGE);
      let top = ((1 - y) / 2) * height - TALL / 2;
      for (const other of placed)
        if (left < other.right + APART && left + wide > other.left - APART)
          top = Math.max(top, other.top + TALL + APART);
      top = MathUtils.clamp(top, TOP, height - BOTTOM - TALL);
      placed.push({ left, right: left + wide, top });
      element.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    }
  }

  dispose(): void {
    this.host.remove();
  }
}
