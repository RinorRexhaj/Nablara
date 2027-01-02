import { type BufferGeometry, Mesh, MeshPhongMaterial } from 'three';
import { loadPieces } from '../shared/pieces.ts';

/** Made in Blender: assets/ambulance/build_ambulance.py. */
const FILE = new URL('../../../../assets/ambulance/ambulance.glb', import.meta.url).href;
/** The pieces in the order that the file counts in. White, but darker than the waves. */
const PAINT = {
  skin: '#dde4ee',
  stripe: '#ff8c1c',
  trim: '#23272e',
  dark: '#0b0c0f',
  glass: '#141d2b',
  frosted: '#6f7c8e',
  rim: '#8b929c',
  lamp: '#fff3d2',
  tail: '#a3201a',
  blue: '#2f62e0',
};

/** The ambulance in metres, its nose toward +x, or nothing if the file is lost. */
export const loadAmbulance = (): Promise<BufferGeometry | null> =>
  loadPieces(FILE, ['ambulance'], PAINT, { snap: 0 })
    .then(({ ambulance }) => ambulance)
    .catch((error) => {
      console.warn('The ambulance did not load, so a simpler one is drawn.', error);
      return null;
    });

/** Its body, `unit` metres to a unit of the scene. */
export function body(shape: BufferGeometry, unit: number): Mesh<BufferGeometry, MeshPhongMaterial> {
  const mesh = new Mesh(shape, new MeshPhongMaterial({ vertexColors: true, specular: 0x39424f, shininess: 45 }));
  mesh.scale.setScalar(1 / unit);
  return mesh;
}
