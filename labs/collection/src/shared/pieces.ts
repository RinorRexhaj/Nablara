import { BufferAttribute, BufferGeometry, Color, type Mesh, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** The colour of a piece, and how much of what is behind it it keeps away. */
type Piece = { color: Color; share: number };

/**
 * Loads a thing from our own Blender scripts. Each part of it is one shape, and each corner knows its piece, by its number in
 * `pieces`, and how much of the sky it sees. `clear` parts let some of what is behind them through, and `lit` ones shine by themselves,
 * where the file says how bright each corner is instead. What is closer to the middle than `snap`, m, is moved onto it.
 */
export async function loadPieces<Part extends string>(
  file: string,
  parts: readonly Part[],
  pieces: Readonly<Record<string, string>>,
  {
    shares = {},
    clear = [],
    lit = [],
    snap = 0.002,
  }: { shares?: Record<string, number>; clear?: Part[]; lit?: Part[]; snap?: number } = {},
): Promise<Record<Part, BufferGeometry>> {
  const colors = Object.entries(pieces).map(([piece, hex]) => ({ color: new Color(hex), share: shares[piece] ?? 1 }));
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file);
  scene.updateMatrixWorld(true);
  const shapes = parts.map((name) => {
    const mesh = scene.getObjectByName(name)?.getObjectByProperty('isMesh', true) as Mesh | undefined;
    if (!mesh?.geometry.hasAttribute('uv')) throw new Error(`The file has no whole ${name}`);
    const shape = painted(mesh, colors, clear.includes(name), lit.includes(name), snap);
    mesh.geometry.dispose();
    return [name, shape] as const;
  });
  return Object.fromEntries(shapes) as Record<Part, BufferGeometry>;
}

/** The shape in metres, each corner with the colour of its piece. It is darker where it sees little of the sky. */
function painted(
  { geometry, matrixWorld }: Mesh,
  colors: readonly Piece[],
  clear: boolean,
  lit: boolean,
  snap: number,
): BufferGeometry {
  const size = clear ? 4 : 3;
  const [at, lean, uv] = ['position', 'normal', 'uv'].map((name) => geometry.getAttribute(name)) as [
    BufferAttribute,
    BufferAttribute,
    BufferAttribute,
  ];
  const [places, leans, paint] = [3, 3, size].map((each) => new Float32Array(at.count * each)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  const [spot, color] = [new Vector3(), new Color()];
  for (let i = 0; i < at.count; i++) {
    spot
      .fromBufferAttribute(at, i)
      .applyMatrix4(matrixWorld)
      // The file rounds places. Two halves have to meet exactly in the middle.
      .setZ(Math.abs(spot.z) < snap ? 0 : spot.z)
      .toArray(places, 3 * i);
    spot
      .fromBufferAttribute(lean, i)
      .normalize()
      .toArray(leans, 3 * i);
    const sky = (uv.getY(i) - 0.05) / 0.9;
    const piece = colors[Math.floor(uv.getX(i) * 32)] ?? (colors[0] as Piece);
    color.copy(piece.color).multiplyScalar(piece.share * (lit ? sky : 0.2 + 0.8 * sky));
    color.toArray(paint, size * i);
    if (clear) paint[size * i + 3] = piece.share;
  }
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(places, 3))
    .setAttribute('normal', new BufferAttribute(leans, 3))
    .setAttribute('color', new BufferAttribute(paint, size))
    .setIndex(geometry.index);
}
