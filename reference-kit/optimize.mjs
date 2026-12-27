// node optimize.mjs in.glb out.glb [small|wide]  -> Meshopt GLB in which every named node keeps its pivot. With `small`, places are kept
// to a 4,000th of a part's size, which is a millimetre on a car, and the file is a fifth smaller. With `wide`, they are kept to a
// 65,000th, for a land of 2 km.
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
const [,, input, output, size] = process.argv; const SIZES = { small: { quantizePosition: 12, quantizeNormal: 8, quantizeTexcoord: 8 }, wide: { quantizePosition: 16, quantizeNormal: 8 } };
if (size && !SIZES[size]) throw new Error(`There is no size ${size}`); const coarse = SIZES[size] ?? {}; const doc = await io.read(input);
await doc.transform(isolatePivots, dedup(), prune({ keepLeaves: true, keepExtras: true, keepAttributes: true }), weld(),
  meshopt({ encoder: MeshoptEncoder, level: 'high', ...coarse }));
await io.write(output, doc);
