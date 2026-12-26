// node optimize.mjs in.glb out.glb  -> Meshopt GLB in which every named node keeps its pivot.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
// Quantization rewrites the transform of any leaf node that holds a mesh. Move meshes onto
// unnamed children first, so the rewrite never touches a pivot the manifest refers to.
const isolatePivots = doc => { for (const n of doc.getRoot().listNodes()) { const mesh = n.getMesh();
  // A mesh with joints ignores its own node, and its skin has to stay beside it.
  if (mesh && n.getName() && !n.getSkin()) n.setMesh(null).addChild(doc.createNode().setMesh(mesh)); } };
const [,, input, output] = process.argv; const doc = await io.read(input);
await doc.transform(isolatePivots, dedup(), prune({ keepLeaves: true, keepExtras: true, keepAttributes: true }), weld(),
  meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(output, doc);
