import {
  Color,
  CylinderGeometry,
  DataTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
} from 'three';
import { painted } from '../shared/shapes.ts';

const [OFF, ON] = [new Color('#59636b'), new Color('#fffbe0')];
/** How high its lamp is, in scene units, and how wide the light around it. */
const [LAMP, GLOW] = [0.345, 0.5];

/** A mark as in boat races: full of air, orange, with a pale band, and a lamp on top. It is drawn many times too large. */
export class Mark extends Group {
  private readonly glass: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly glow: Sprite;

  constructor() {
    super();
    this.glass = new Mesh(new SphereGeometry(0.026, 20, 14).scale(1, 1.15, 1), new MeshBasicMaterial({ color: OFF }));
    this.glass.position.y = LAMP;
    const map = rays();
    const material = new SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false });
    material.addEventListener('dispose', () => map.dispose());
    this.glow = new Sprite(material);
    this.glow.position.y = LAMP;
    this.glow.renderOrder = 3;
    this.add(body(), this.glass, this.glow);
    this.light(0);
  }

  /** How bright the lamp is, from 0 to 1. */
  light(share: number): void {
    this.glass.material.color.lerpColors(OFF, ON, share);
    this.glow.visible = share > 0.01;
    this.glow.material.opacity = share;
    this.glow.scale.setScalar(GLOW * (0.75 + 0.25 * share));
  }
}

/** A round light with eight rays, so that one knows it for a lamp in bright daylight too. Its edge is darker, for a pale sky. */
function rays(size = 128): DataTexture {
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const [x, y] = [i + 0.5 - size / 2, j + 0.5 - size / 2];
      const far = Math.min(1, Math.hypot(x, y) / (size / 2));
      const ray = Math.max(0, Math.cos(4 * Math.atan2(y, x))) ** 10 * (1 - far) ** 1.2;
      const light = Math.min(
        1,
        1.25 * Math.exp(-((far / 0.2) ** 2)) + 0.45 * Math.exp(-far / 0.22) * (1 - far) + 0.85 * ray,
      );
      const white = Math.exp(-((far / 0.2) ** 2));
      pixels.set([255, 196 + 54 * white, 40 + 185 * white, 255 * light], k);
    }
  const map = new DataTexture(pixels, size, size);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

function body(): Mesh {
  const [orange, band, dark] = ['#ea5a17', '#f4f1e8', '#3a3f44'];
  const made = new Mesh(
    painted([
      [
        orange,
        [
          new CylinderGeometry(0.075, 0.085, 0.12, 32).translate(0, 0.05, 0),
          new CylinderGeometry(0.06, 0.068, 0.08, 32).translate(0, 0.21, 0),
          new SphereGeometry(0.06, 32, 12, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.25, 0),
        ],
      ],
      [band, [new CylinderGeometry(0.068, 0.075, 0.06, 32).translate(0, 0.14, 0)]],
      [
        dark,
        [
          new CylinderGeometry(0.02, 0.03, 0.05, 20).translate(0, 0.3, 0),
          new TorusGeometry(0.028, 0.004, 8, 20).rotateX(Math.PI / 2).translate(0, 0.325, 0),
        ],
      ],
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  made.castShadow = true;
  return made;
}
