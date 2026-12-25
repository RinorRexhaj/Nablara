// Makes src/land.ts from Natural Earth's 1:110m land shapes (public domain).
//   node tools/land.mjs ne_110m_land.geojson
// Source: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson (blob 04811d72)
import { readFileSync, writeFileSync } from 'node:fs';
const { features } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
// Tenths of a degree, stored as steps from the point before: about 11 km, finer than a pixel at any size we draw.
const rings = features.flatMap(f => f.geometry.coordinates).map(ring => { let x = 0, y = 0; const out = []; for (const [lon, lat] of ring) { const a = Math.round(lon * 10), b = Math.round(lat * 10); if (out.length && a === x && b === y) continue; out.push(a - x, b - y); x = a; y = b; } return out; });
writeFileSync(new URL('../src/land.ts', import.meta.url), `/** Outlines of the land, from Natural Earth (public domain). Made by tools/land.mjs; don't edit by hand.\n *  Each ring is lon, lat steps in tenths of a degree. */\nexport const LAND: number[][] = [\n${rings.map(r => `[${r}]`).join(',\n')}];\n`);
console.log(rings.length, 'rings,', rings.reduce((n, r) => n + r.length / 2, 0), 'points');
