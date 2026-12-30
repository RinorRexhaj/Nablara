import { limb, type Point } from '@nablara/scene/pieces';
import { type BufferGeometry, DoubleSide, Mesh, MeshLambertMaterial } from 'three';
import { loadPieces } from '../shared/pieces.ts';

/** Made in Blender: assets/trees/build_palm.py. */
const FILE = new URL('../../../../assets/trees/palm.glb', import.meta.url).href;
/** The pieces in the order that the file counts in. */
const LOOKS = {
  bark: '#a08d76',
  ring: '#75634f',
  rib: '#a3a653',
  leaf: '#5a8436',
  young: '#84a745',
  dry: '#a5834f',
  nut: '#8aa23c',
  ripe: '#b9853f',
  web: '#6f5438',
};

/** The palm on the beach, 6 m high with its leaves. If the file is lost, only a trunk is drawn. */
export async function loadPalm(): Promise<Mesh<BufferGeometry, MeshLambertMaterial>> {
  const shape = await loadPieces(FILE, ['palm'], LOOKS, { snap: 0 })
    .then(({ palm }) => palm)
    .catch((error) => {
      console.warn('The palm did not load, so only its trunk is drawn.', error);
      return null;
    });
  const palm = new Mesh(
    shape ?? trunk([0, -0.3, 0], [1.1, 4.7, 0]),
    new MeshLambertMaterial({ vertexColors: !!shape, color: shape ? 0xffffff : LOOKS.bark, side: DoubleSide }),
  );
  palm.castShadow = palm.receiveShadow = true;
  return palm;
}
const trunk = (from: Point, to: Point) => limb(from, to, 0.12);
