import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface Joint { type: 'prismatic' | 'revolute'; axis: [number, number, number]; limits: [number, number]; drivenBy: string }
export interface Part { node: string; role: 'static' | 'moving' | 'anchor' | 'collider'; pivot: [number, number, number]; joint?: Joint }
export interface Manifest { id: string; glb: { path: string }; parts: readonly Part[] }

export interface Apparatus<N extends string> {
  root: THREE.Object3D;
  part(name: N): THREE.Object3D;
  drive(input: string, value: number): void;   // clamps to the manifest's limits
  dispose(): void;
}

/** N is generated from the manifest, so a renamed part is a compile error, not a null at runtime. */
export async function mountApparatus<N extends string>(manifest: Manifest, loader: GLTFLoader, baseUrl: string): Promise<Apparatus<N>> {
  const gltf = await loader.loadAsync(baseUrl + manifest.glb.path);
  const root = gltf.scene, byName = new Map<string, THREE.Object3D>();
  root.updateMatrixWorld(true);
  const world = new THREE.Vector3();
  for (const p of manifest.parts) {
    const node = root.getObjectByName(p.node);
    if (!node) throw new Error(`${manifest.id}: part "${p.node}" is not in ${manifest.glb.path}`);
    if (node.getWorldPosition(world).distanceTo(new THREE.Vector3(...p.pivot)) > 5e-4) throw new Error(`${manifest.id}: pivot of "${p.node}" moved`);
    if (p.role === 'collider') node.visible = false;
    byName.set(p.node, node);
  }
  const rest = new Map([...byName].map(([k, n]) => [k, { p: n.position.clone(), q: n.quaternion.clone() }]));
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion();

  return {
    root,
    part: name => byName.get(name)!,
    drive(input, value) {
      for (const p of manifest.parts) {
        if (p.joint?.drivenBy !== input) continue;
        const n = byName.get(p.node)!, r = rest.get(p.node)!, v = THREE.MathUtils.clamp(value, ...p.joint.limits);
        axis.set(...p.joint.axis);
        if (p.joint.type === 'revolute') n.quaternion.copy(r.q).multiply(turn.setFromAxisAngle(axis, v));
        else n.position.copy(r.p).addScaledVector(axis, v - r.p.dot(axis));   // value is the absolute coordinate along the axis
      }
    },
    dispose() {
      root.removeFromParent();
      const seen = new Set<{ dispose(): void }>();
      root.traverse(o => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        seen.add(m.geometry);
        for (const mat of ([] as THREE.Material[]).concat(m.material)) {
          seen.add(mat);
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) { seen.add(v); (v.source.data as ImageBitmap | null)?.close?.(); }
        }
      });
      seen.forEach(x => x.dispose()); byName.clear(); rest.clear();
    },
  };
}
