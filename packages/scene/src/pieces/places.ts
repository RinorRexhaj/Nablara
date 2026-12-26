import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  type Color,
  Float32BufferAttribute,
  type LineSegments,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { segments } from '../parts.ts';

/** Thin crossing lines on a floor. */
export function grid(y: number, halfX: number, halfZ: number, cell: number, color: Color): LineSegments {
  const ends: Vector3[] = [];
  const lines = (half: number) => Array.from({ length: Math.round((2 * half) / cell) + 1 }, (_, i) => i * cell - half);
  for (const x of lines(halfX)) ends.push(new Vector3(x, y, -halfZ), new Vector3(x, y, halfZ));
  for (const z of lines(halfZ)) ends.push(new Vector3(-halfX, y, z), new Vector3(halfX, y, z));
  return segments(ends, color);
}

/** A round piece of ground that fades into the dark around it, so a real place looks like an island of light. */
export function island(y: number, radius: number, near: Color, far: Color, from = 0): Mesh {
  const rings = 24;
  const geometry = new RingGeometry(from, radius, 72, rings);
  geometry.rotateX(-Math.PI / 2).translate(0, y, 0);
  const at = geometry.attributes.position as BufferAttribute;
  const paint = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const share = Math.min(1, Math.hypot(at.getX(i), at.getZ(i)) / radius);
    const fade = share * share * (3 - 2 * share);
    near
      .clone()
      .lerp(far, fade)
      .toArray(paint, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(paint, 3));
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true }));
}

/** A number from 0 up to 1 that is always the same for the same `i`. Good enough to scatter stars and trees. */
export const scatter = (i: number, salt = 0): number => {
  const value = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Stars all around, most of them faint. */
export function stars(count: number, radius: number, color: Color): Points {
  const at = new Float32Array(count * 3);
  const paint = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const up = 2 * scatter(i, 1) - 1;
    const around = 2 * Math.PI * scatter(i, 2);
    const out = Math.sqrt(1 - up * up);
    at.set([radius * out * Math.cos(around), radius * up, radius * out * Math.sin(around)], i * 3);
    color
      .clone()
      .multiplyScalar(0.12 + 0.88 * scatter(i, 3) ** 5)
      .toArray(paint, i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(paint, 3));
  const sky = new Points(geometry, new PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true }));
  sky.frustumCulled = false;
  return sky;
}

/** A soft round picture, bright in the middle. */
export function softRound(hardness = 0): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = canvas.getContext('2d');
  if (pen) {
    const fade = pen.createRadialGradient(32, 32, 32 * hardness, 32, 32, 32);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    if (!hardness) fade.addColorStop(0.35, 'rgba(255,255,255,.35)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 64);
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
}

/** The light around a lamp in front of something pale, where adding light would change nothing: a glow and long soft rays. */
export function lampLight(size: number, color: Color): Sprite {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const pen = canvas.getContext('2d');
  if (pen) {
    const fade = (from: number, to: number, strength: number) => {
      const paint = pen.createRadialGradient(128, 128, from, 128, 128, to);
      paint.addColorStop(0, `rgba(255,255,255,${strength})`);
      paint.addColorStop(0.4, `rgba(255,255,255,${strength * 0.38})`);
      paint.addColorStop(1, 'rgba(255,255,255,0)');
      return paint;
    };
    pen.fillStyle = fade(18, 100, 0.9);
    pen.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16; i++) {
      const long = i % 2 ? 92 : 126;
      pen.fillStyle = fade(30, long, 0.6);
      pen.save();
      pen.translate(128, 128);
      pen.rotate((i * Math.PI) / 8);
      pen.beginPath();
      pen.moveTo(26, -7);
      pen.lineTo(long, -2);
      pen.lineTo(long, 2);
      pen.lineTo(26, 7);
      pen.translate(-128, -128);
      pen.fill();
      pen.restore();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const material = new SpriteMaterial({ map, color, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  const sprite = new Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}

/** The light around a lamp or a star. It always faces the viewer. */
export function shine(size: number, color: Color, opacity = 1): Sprite {
  const map = softRound();
  const material = new SpriteMaterial({ map, color, opacity, blending: AdditiveBlending, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  const sprite = new Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}
