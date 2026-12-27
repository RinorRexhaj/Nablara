import { readFile } from 'node:fs/promises';
import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** The parts of the car as they are in the file that the lab loads: places in metres, and how much sky each sees. */
export async function carParts(): Promise<Record<string, BufferGeometry>> {
  const bytes = await readFile(new URL('../../../assets/car/car.glb', import.meta.url));
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data as ArrayBuffer, '');
  scene.updateMatrixWorld(true);
  const parts: Record<string, BufferGeometry> = {};
  const at = new Vector3();
  scene.traverse((thing) => {
    // A mesh may stand in a node of its own, which has the name.
    if (thing instanceof Mesh) {
      const name = [thing, thing.parent].find((node) => node?.parent?.parent === null)?.name ?? thing.name;
      // The file keeps places as whole numbers. Metres need fractions.
      const places = thing.geometry.getAttribute('position');
      const metres = new Float32BufferAttribute(places.count * 3, 3);
      for (let i = 0; i < places.count; i++) {
        at.fromBufferAttribute(places, i).applyMatrix4(thing.matrixWorld);
        metres.setXYZ(i, at.x, at.y, at.z);
      }
      parts[name] = new BufferGeometry()
        .setAttribute('position', metres)
        .setAttribute('uv', thing.geometry.getAttribute('uv'))
        .setIndex(thing.geometry.getIndex());
    }
  });
  return parts;
}
