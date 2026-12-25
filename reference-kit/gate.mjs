// node gate.mjs manifest.json asset.glb [source.json]  -> exit 0 pass, 1 fail. Run it on the GLB you ship, after optimisation.
import fs from 'node:fs'; import path from 'node:path';
import Ajv from 'ajv'; import validator from 'gltf-validator'; import draco3d from 'draco3dgltf';
import { NodeIO, getBounds } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
const [,, manifestPath, glbPath, sourcePath] = process.argv;
const schema = JSON.parse(fs.readFileSync(new URL('./apparatus.schema.json', import.meta.url)));
const m = JSON.parse(fs.readFileSync(manifestPath)); const bytes = fs.readFileSync(glbPath);
const fails = []; const need = (ok, code, msg) => { if (!ok) fails.push(`${code}: ${msg}`); };

const ajv = new Ajv({ allErrors: true });
need(ajv.validate(schema, m), 'SCHEMA', ajv.errorsText());
const v = await validator.validateBytes(new Uint8Array(bytes), { ignoredIssues: ['UNSUPPORTED_EXTENSION'] });
need(v.issues.numErrors === 0, 'KHRONOS', `${v.issues.numErrors} errors, first: ${v.issues.messages[0]?.code}`);
need(bytes.length <= m.glb.maxBytes, 'BYTES', `${bytes.length} > ${m.glb.maxBytes}`);

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco3d.createDecoderModule() });
const root = (await io.readBinary(bytes)).getRoot(); const scene = root.getDefaultScene() ?? root.listScenes()[0];
const nodes = new Map(root.listNodes().map(n => [n.getName(), n]));

const b = getBounds(scene), t = m.bounds.tolerance;
need(['min', 'max'].every(k => b[k].every((x, i) => Math.abs(x - m.bounds[k][i]) <= t)), 'BOUNDS',
  `got ${b.min.map(x => x.toFixed(3))} .. ${b.max.map(x => x.toFixed(3))}`);

let tris = 0, prims = 0;
for (const n of root.listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) {
  prims++; tris += (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3; }
const vram = root.listTextures().reduce((s, x) => { const [w, h] = x.getSize() ?? [0, 0]; return s + w * h * 4 * 4 / 3; }, 0);
need(tris <= m.budget.triangles, 'TRIS', `${tris} > ${m.budget.triangles}`);
need(prims <= m.budget.primitives, 'PRIMS', `${prims} > ${m.budget.primitives}`);
need(root.listMaterials().length <= m.budget.materials, 'MATERIALS', `${root.listMaterials().length}`);
need(vram <= m.budget.textureVramBytes, 'VRAM', `${vram}`);

// Signed volume after transforming to world space: negative means inside-out.
const meshOf = n => n.getMesh() ? n : n.listChildren().find(c => c.getMesh() && !c.getName());
const signedVolume = n => { let vol = 0; const M = n.getWorldMatrix(), P = [[], [], []];
  const X = a => [0, 1, 2].map(r => M[r] * a[0] + M[4 + r] * a[1] + M[8 + r] * a[2] + M[12 + r]);
  for (const p of n.getMesh().listPrimitives()) { const pos = p.getAttribute('POSITION'), ix = p.getIndices();
    for (let i = 0; i < ix.getCount(); i += 3) { const [a, b, c] = P.map((q, k) => X(pos.getElement(ix.getScalar(i + k), q)));
      vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } }
  return vol; };

for (const part of m.parts) {
  const n = nodes.get(part.node);
  if (!n) { need(false, 'NODE', `${part.node} missing`); continue; }
  const w = n.getWorldTranslation(), off = Math.hypot(...w.map((x, i) => x - part.pivot[i]));
  need(off <= 5e-4, 'PIVOT', `${part.node} off by ${(off * 1000).toFixed(1)} mm`);
  if (part.parent) need(n.getParentNode()?.getName() === part.parent, 'PARENT', `${part.node} not under ${part.parent}`);
  need(n.getWorldScale().every(s => Math.abs(s - 1) < 1e-4), 'SCALE', `${part.node} scale ${n.getWorldScale().map(s => +s.toFixed(4))}`);
  const g = meshOf(n); if (g && part.closed !== false) need(signedVolume(g) > 0, 'WINDING', `${part.node} is inside-out`);
}
// Source report from Blender: glTF splits vertices at hard edges, so topology is only checkable there.
if (sourcePath) { const src = Object.entries(JSON.parse(fs.readFileSync(sourcePath)));
  for (const [name, r] of src) if (m.parts.find(p => p.node === name)?.closed !== false)
    need(!r.nonManifoldEdges && !r.inconsistentWinding && !r.degenerateFaces, 'TOPOLOGY',
      `${name}: ${r.nonManifoldEdges} open/non-manifold, ${r.inconsistentWinding} flipped, ${r.degenerateFaces} degenerate`);
  const want = src.reduce((s, [, r]) => s + r.tris, 0);
  need(Math.abs(tris - want) <= want * 0.02, 'FIDELITY', `${tris} tris shipped, ${want} in the evaluated source`); }
console.log(`${fails.length ? 'FAIL' : 'PASS'} ${path.basename(glbPath)}  ${tris} tris, ${prims} prims, ${bytes.length} B`);
for (const f of fails) console.log('  ' + f);
process.exit(fails.length ? 1 : 0);
