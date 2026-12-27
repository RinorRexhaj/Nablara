import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  Group,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Quaternion,
  SkinnedMesh,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

/** Reads a colour from tokens.css, so the scene and the page can't drift apart. */
export function token(name: string): Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!value) throw new Error(`tokens.css has no ${name}`);
  return new Color(value);
}

/** Separate straight lines, given as pairs of ends. */
export function segments(ends: Vector3[], color: Color, opacity = 1): LineSegments<BufferGeometry, LineBasicMaterial> {
  const material = new LineBasicMaterial({ color, opacity, transparent: opacity < 1 });
  return new LineSegments(new BufferGeometry().setFromPoints(ends), material);
}

/** Small cones that show which way lines point. */
export function lineHeads(
  at: { point: Vector3; direction: Vector3 }[],
  length: number,
  color: Color,
): InstancedMesh<ConeGeometry, MeshBasicMaterial> {
  const heads = new InstancedMesh(
    new ConeGeometry(length * 0.36, length, 12),
    new MeshBasicMaterial({ color }),
    at.length,
  );
  const turn = new Quaternion();
  for (const [i, { point, direction }] of at.entries())
    heads.setMatrixAt(i, new Matrix4().compose(point, turn.setFromUnitVectors(UP, direction), ONE));
  return heads;
}

/** A plus or minus sign that always faces the viewer. Colour alone must never carry the sign. */
export function signs(color: Color): { sprite: Sprite; show: (sign: 1 | -1) => void } {
  const draw = (wide: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const pen = canvas.getContext('2d');
    if (pen) {
      pen.fillStyle = `#${color.getHexString()}`;
      pen.fillRect(10, 26, 44, 12);
      if (wide) pen.fillRect(26, 10, 12, 44);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  };
  const textures = { 1: draw(true), [-1]: draw(false) };
  const material = new SpriteMaterial({ map: textures[1], depthTest: false });
  material.addEventListener('dispose', () => {
    for (const texture of Object.values(textures)) texture.dispose();
  });
  const sprite = new Sprite(material);
  return {
    sprite,
    show(sign) {
      material.map = textures[sign];
    },
  };
}

/** A line straight down and a shadow on the floor, so a still picture shows how high and how far away a thing is. */
export class DropLine extends Group {
  private readonly line: Line;
  private readonly shadow: Mesh;
  private readonly floor: number;

  constructor(floor: number, radius: number, color: Color) {
    super();
    this.floor = floor;
    this.line = new Line(new BufferGeometry().setFromPoints([new Vector3(), UP]), new LineBasicMaterial({ color }));
    this.line.frustumCulled = false;
    this.shadow = new Mesh(new CircleGeometry(radius, 32), new MeshBasicMaterial({ color }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.003;
    this.add(this.line, this.shadow);
  }

  follow({ x, y, z }: Vector3): void {
    this.position.set(x, this.floor, z);
    this.line.scale.y = y - this.floor;
  }
}

/** Frees every geometry, material, shadow and set of joints under an object. Whoever built the scene calls this. */
export function disposeOf(root: Object3D): void {
  root.traverse((object) => {
    const { geometry, material } = object as { geometry?: BufferGeometry; material?: Material | Material[] };
    geometry?.dispose();
    for (const each of [material ?? []].flat()) each.dispose();
    if (object instanceof InstancedMesh) object.dispose();
    if (object instanceof SkinnedMesh) object.skeleton.dispose();
    if (object instanceof DirectionalLight) object.dispose();
  });
}
