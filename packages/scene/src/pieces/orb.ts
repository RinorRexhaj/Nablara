import {
  BufferAttribute,
  CircleGeometry,
  type Color,
  CustomBlending,
  DataTexture,
  Group,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  Quaternion,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';

/** The sun and the moon are this wide in the sky, in radians: about half a degree. */
const WIDE = (0.53 * Math.PI) / 180;
/** So far from the eye it is drawn. Nothing hides it but what is drawn later. */
const FAR = 60;

/**
 * The sun or the moon as one sees them from the ground: in their true size, with a glow around, which comes from the air and from the eye.
 * It is drawn right after the sky, so land and sea hide what is below the horizon.
 */
export class Orb extends Group {
  /** Where its middle is in the scene. */
  readonly at = new Vector3();
  /** How a `face` is turned in the scene. */
  readonly turn = new Quaternion();
  private readonly disc: Mesh;
  private readonly press = new Group();
  private readonly paint: MeshBasicMaterial | null;
  private readonly glow: Sprite;

  /**
   * `edge` is how bright its edge is against its middle. The sun gets darker there, because one sees less deep into it. `times` draws it larger
   * than it is. With `adds`, the glow makes a bright sky brighter still, instead of covering it. `face` is a ball of radius 1 to show instead of a plain disc, such as the real Moon. The scene turns and lights it.
   */
  constructor(edge = 0.8, { times = 1, face, adds = false }: { times?: number; face?: Mesh; adds?: boolean } = {}) {
    super();
    const radius = FAR * Math.tan((times * WIDE) / 2);
    const shape = new CircleGeometry(radius, 40);
    const at = shape.attributes.position as BufferAttribute;
    const paint = new Float32Array(at.count * 3).fill(edge).fill(1, 0, 3);
    shape.setAttribute('color', new BufferAttribute(paint, 3));
    const always = { depthTest: false, depthWrite: false, fog: false, toneMapped: false };
    this.paint = face ? null : new MeshBasicMaterial({ vertexColors: true, ...always });
    this.disc = face ?? new Mesh(shape, this.paint as MeshBasicMaterial);
    if (face) {
      face.scale.setScalar(radius);
      shape.dispose();
    }
    const map = halo();
    // Transparent things come after all solid ones, so the glow would lie over whatever stands before the sun. Blended by hand, it counts as
    // solid and keeps its place right after the sky.
    const material = new SpriteMaterial({
      map,
      transparent: false,
      blending: CustomBlending,
      ...(adds && { blendDst: OneFactor }),
      ...always,
    });
    material.addEventListener('dispose', () => map.dispose());
    this.glow = new Sprite(material);
    this.glow.renderOrder = -8;
    this.disc.renderOrder = -9;
    this.disc.frustumCulled = this.glow.frustumCulled = false;
    this.press.add(this.disc);
    this.add(this.glow, this.press);
  }

  /**
   * `way` leads to it from the eye, with a length of 1. `wide` is how far the glow reaches, in radians, and `strong` how bright it is. A wide
   * picture stretches what is far from its middle, so a large sun there looks like an egg. With `ahead`, where the camera looks, it is
   * drawn round and equally large everywhere. The glow can have a colour of its own, `shine`.
   */
  show(eye: Vector3, way: Vector3, color: Color, wide: number, strong: number, ahead?: Vector3, shine = color): void {
    this.at.copy(eye).addScaledVector(way, FAR);
    const { press, disc } = this;
    press.position.copy(this.at);
    disc.quaternion.copy(this.turn);
    this.paint?.color.copy(color);
    if (this.paint) disc.quaternion.setFromRotationMatrix(frame.lookAt(eye, this.at, UP));
    // By so much it would be stretched, away from the middle of the picture.
    const less = ahead ? Math.max(0.2, way.dot(ahead)) : 1;
    if (ahead && less < 0.9999) {
      side.copy(ahead).addScaledVector(way, -less).normalize();
      press.quaternion.setFromRotationMatrix(frame.makeBasis(side, up.crossVectors(way, side), way));
      press.scale.set(less * less, less, less);
      disc.quaternion.premultiply(back.copy(press.quaternion).invert());
    } else {
      press.quaternion.identity();
      press.scale.setScalar(1);
    }
    this.glow.position.copy(this.at);
    this.glow.scale.setScalar(2 * FAR * Math.tan(wide) * less);
    this.glow.material.color.copy(shine);
    this.glow.material.opacity = strong;
  }
}

const UP = new Vector3(0, 1, 0);
const [side, up] = [new Vector3(), new Vector3()];
const back = new Quaternion();
const frame = new Matrix4();

/** Bright in the middle, and then fainter for a long way, until it ends without an edge. */
function halo(size = 128): DataTexture {
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let j = 0, k = 3; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const far = Math.min(1, Math.hypot(i + 0.5 - size / 2, j + 0.5 - size / 2) / (size / 2));
      const light = 0.75 / (1 + (far / 0.045) ** 2) + 0.25 / (1 + (far / 0.2) ** 2);
      pixels[k] = Math.round(255 * light * (1 - far * far) ** 2);
    }
  const map = new DataTexture(pixels, size, size);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
