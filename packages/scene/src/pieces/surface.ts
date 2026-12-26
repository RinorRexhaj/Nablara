import {
  BufferAttribute,
  BufferGeometry,
  type Color,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';

/** A sheet with hills and valleys, such as water. It lies flat, and x goes to the right and z toward the front. */
export class HeightField extends Mesh<BufferGeometry, MeshLambertMaterial> {
  readonly across: number;
  readonly deep: number;
  private readonly at: BufferAttribute;
  private readonly normals: BufferAttribute;
  private readonly paint: BufferAttribute;
  private readonly cellX: number;
  private readonly cellZ: number;

  constructor(across: number, deep: number, width: number, depth: number, color: Color, opacity = 1) {
    const geometry = new BufferGeometry();
    const count = across * deep;
    const at = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    const normals = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    const paint = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    for (let j = 0; j < deep; j++)
      for (let i = 0; i < across; i++) {
        const k = j * across + i;
        at.setXYZ(k, (i / (across - 1) - 0.5) * width, 0, (j / (deep - 1) - 0.5) * depth);
        normals.setXYZ(k, 0, 1, 0);
        paint.setXYZ(k, color.r, color.g, color.b);
      }
    const faces: number[] = [];
    for (let j = 0; j + 1 < deep; j++)
      for (let i = 0; i + 1 < across; i++) {
        const k = j * across + i;
        faces.push(k, k + across, k + 1, k + 1, k + across, k + across + 1);
      }
    geometry.setIndex(faces);
    geometry.setAttribute('position', at).setAttribute('normal', normals).setAttribute('color', paint);
    const material = new MeshLambertMaterial({
      vertexColors: true,
      side: DoubleSide,
      opacity,
      transparent: opacity < 1,
    });
    super(geometry, material);
    this.across = across;
    this.deep = deep;
    this.at = at;
    this.normals = normals;
    this.paint = paint;
    this.cellX = width / (across - 1);
    this.cellZ = depth / (deep - 1);
    this.frustumCulled = false;
  }

  /** Sets every height, and then the slopes that the light falls on. */
  shape(height: (i: number, j: number) => number): void {
    const { across, deep, at, normals } = this;
    for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) at.setY(j * across + i, height(i, j));
    for (let j = 0; j < deep; j++)
      for (let i = 0; i < across; i++) {
        const y = (x: number, z: number) => at.getY(z * across + x);
        const [left, right] = [Math.max(0, i - 1), Math.min(across - 1, i + 1)];
        const [back, front] = [Math.max(0, j - 1), Math.min(deep - 1, j + 1)];
        const slopeX = (y(right, j) - y(left, j)) / ((right - left) * this.cellX);
        const slopeZ = (y(i, front) - y(i, back)) / ((front - back) * this.cellZ);
        const size = Math.hypot(slopeX, 1, slopeZ);
        normals.setXYZ(j * across + i, -slopeX / size, 1 / size, -slopeZ / size);
      }
    at.needsUpdate = normals.needsUpdate = true;
  }

  color(paint: (i: number, j: number) => Color): void {
    for (let j = 0; j < this.deep; j++)
      for (let i = 0; i < this.across; i++) {
        const { r, g, b } = paint(i, j);
        this.paint.setXYZ(j * this.across + i, r, g, b);
      }
    this.paint.needsUpdate = true;
  }
}

/** A flat picture made of numbers, such as how hot each spot is. Row 0 is at the bottom. */
export class Sheet extends Mesh<PlaneGeometry, MeshBasicMaterial> {
  readonly across: number;
  readonly high: number;
  private readonly data: Uint8Array;
  private readonly picture: DataTexture;

  constructor(across: number, high: number, width: number, height: number, { smooth = true, opacity = 1 } = {}) {
    const data = new Uint8Array(across * high * 4).fill(255);
    const picture = new DataTexture(data, across, high);
    picture.colorSpace = SRGBColorSpace;
    if (smooth) picture.magFilter = picture.minFilter = LinearFilter;
    picture.needsUpdate = true;
    const material = new MeshBasicMaterial({ map: picture, side: DoubleSide, transparent: true, opacity });
    material.addEventListener('dispose', () => picture.dispose());
    super(new PlaneGeometry(width, height), material);
    this.across = across;
    this.high = high;
    this.data = data;
    this.picture = picture;
  }

  /** `paint` gives the colour of each spot, and how solid it is from 0 to 1. */
  show(paint: (i: number, j: number) => readonly [Color, number]): void {
    const color = { r: 0, g: 0, b: 0 };
    for (let j = 0; j < this.high; j++)
      for (let i = 0; i < this.across; i++) {
        const [from, opacity] = paint(i, j);
        from.getRGB(color as Color, SRGBColorSpace);
        const k = (j * this.across + i) * 4;
        this.data[k] = color.r * 255;
        this.data[k + 1] = color.g * 255;
        this.data[k + 2] = color.b * 255;
        this.data[k + 3] = opacity * 255;
      }
    this.picture.needsUpdate = true;
  }
}
