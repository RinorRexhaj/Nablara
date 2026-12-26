import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Makes src/earth/land.ts from Natural Earth's 1:110m outlines of the land, which are in the public domain:
 *   node tools/land.ts ne_110m_land.geojson && pnpm -w format
 * Source: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson (blob 04811d72)
 */
type Point = [longitude: number, latitude: number];
const [, , source, target = new URL('../src/earth/land.ts', import.meta.url)] = process.argv;
if (!source) throw new Error('Say where the .geojson file is');
const { features } = JSON.parse(readFileSync(source, 'utf8')) as {
  features: { geometry: { coordinates: Point[][] } }[];
};

/** Tenths of a degree, as steps from the point before. That is about 11 km: finer than a pixel at any size we draw. */
function steps(outline: Point[]): number[] {
  const out: number[] = [];
  let [x, y] = [0, 0];
  for (const [longitude, latitude] of outline) {
    const [nextX, nextY] = [Math.round(longitude * 10), Math.round(latitude * 10)];
    if (out.length && nextX === x && nextY === y) continue;
    out.push(nextX - x, nextY - y);
    [x, y] = [nextX, nextY];
  }
  return out;
}

const outlines = features.flatMap(({ geometry }) => geometry.coordinates).map(steps);
writeFileSync(
  target,
  `/**
 * Outlines of the land, from Natural Earth's 1:110m map (public domain). Each outline is a row of steps, east then north,
 * in tenths of a degree. Made by tools/land.ts: don't edit it by hand.
 */
export const LAND: readonly (readonly number[])[] = [
${outlines.map((outline) => `[${outline}]`).join(',\n')}];
`,
);
