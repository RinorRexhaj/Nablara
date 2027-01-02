import { type BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshPhongMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { jet as simple } from '../shared/jet.ts';
import { loadPieces } from '../shared/pieces.ts';

/** Made in Blender: assets/jet/build_jet.py. */
const FILE = new URL('../../../../assets/jet/jet.glb', import.meta.url).href;
/** How long the model is, m. */
export const LONG = 17.1;
/** The pieces in the order that the file counts in. Grey, as such jets are, and dark enough to stand out from the sky. */
const PAINT = { skin: '#9aa4ac', belly: '#7b848d', panel: '#646d76', dark: '#1d2227', glass: '#16242f' };

export type JetMaker = () => Mesh;

/** Loads the jet, one unit long, its nose toward +x. If the file is lost, a simpler one is drawn. */
export async function loadJet(): Promise<JetMaker> {
  const shape = await loadPieces(FILE, ['jet'], PAINT, { snap: 0 })
    .then(({ jet }) => jet.scale(1 / LONG, 1 / LONG, 1 / LONG))
    .catch((error) => {
      console.warn('The jet did not load, so a simpler one is drawn.', error);
      return null;
    });
  return () => {
    const body: BufferGeometry = shape ? shape.clone() : plain();
    return new Mesh(body, new MeshPhongMaterial({ vertexColors: true, specular: 0x5a636c, shininess: 40 }));
  };
}

/** Plain shapes, for when the file doesn't come. */
function plain(): BufferGeometry {
  const color = new Color(PAINT.skin).toArray();
  const parts = simple().map((part) => {
    const loose = part.toNonIndexed();
    part.dispose();
    loose.deleteAttribute('uv');
    const count = loose.getAttribute('position').count;
    const paint = Array.from({ length: count }, () => color).flat();
    return loose.setAttribute('color', new Float32BufferAttribute(paint, 3));
  });
  const all = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return all;
}
