import type { Vec3 } from '../solver.ts';

/** A small piece of metal skin: its middle, and its area. */
export interface Patch {
  at: Vec3;
  area: number;
}

/**
 * The charge on each piece of a metal thing in an even field of strength 1 that points up. Its electrons have moved until all
 * of the metal has one voltage, and no charge was added. Charges are in units in which a charge pushes with 1 / r².
 */
export function skinCharges(patches: readonly Patch[]): Float64Array {
  const n = patches.length;
  // One row for each piece: the voltage from all charges, less the voltage of the metal, is what the outer field asks for.
  const rows: Float64Array[] = patches.map(({ at, area }, i) => {
    const row = new Float64Array(n + 2);
    // A charge that is spread over a disc of this area has this voltage in the middle.
    for (const [j, other] of patches.entries())
      row[j] =
        i === j
          ? 2 * Math.sqrt(Math.PI / area)
          : 1 / Math.hypot(at[0] - other.at[0], at[1] - other.at[1], at[2] - other.at[2]);
    row[n] = -1;
    row[n + 1] = at[1];
    return row;
  });
  rows.push(new Float64Array(n + 2).fill(1, 0, n));
  for (let k = 0; k <= n; k++) {
    let best = k;
    for (let i = k + 1; i <= n; i++) if (Math.abs(rows[i]?.[k] ?? 0) > Math.abs(rows[best]?.[k] ?? 0)) best = i;
    const pivot = rows[best] as Float64Array;
    rows[best] = rows[k] as Float64Array;
    rows[k] = pivot;
    for (let i = k + 1; i <= n; i++) {
      const row = rows[i] as Float64Array;
      const share = (row[k] as number) / (pivot[k] as number);
      if (share) for (let j = k; j < n + 2; j++) row[j] = (row[j] as number) - share * (pivot[j] as number);
    }
  }
  const all = new Float64Array(n + 1);
  for (let k = n; k >= 0; k--) {
    const row = rows[k] as Float64Array;
    let sum = row[n + 1] as number;
    for (let j = k + 1; j <= n; j++) sum -= (row[j] as number) * (all[j] as number);
    all[k] = sum / (row[k] as number);
  }
  return all.slice(0, n);
}

/** The field at a place near the metal, when far away it is 1 and points up. */
export function fieldAround(place: Readonly<Vec3>, patches: readonly Patch[], charges: Float64Array): Vec3 {
  const sum: Vec3 = [0, 1, 0];
  for (const [i, { at, area }] of patches.entries()) {
    const [x, y, z] = [place[0] - at[0], place[1] - at[1], place[2] - at[2]];
    // Closer to a piece than its own size, it no longer acts as a point.
    const r = Math.max(Math.hypot(x, y, z), 0.6 * Math.sqrt(area));
    const push = (charges[i] as number) / r ** 3;
    sum[0] += push * x;
    sum[1] += push * y;
    sum[2] += push * z;
  }
  return sum;
}

/** The skin of an airliner in pieces: 1.6 long, looking toward +x, with wings that reach 0.95 to each side. */
export function airlinerSkin(): Patch[] {
  const patches: Patch[] = [];
  const [round, rings, r, long] = [8, 14, 0.12, 1.6];
  // The body is a pipe that gets thinner toward its tail and its nose.
  for (let i = 0; i < rings; i++) {
    const x = ((i + 0.5) / rings - 0.5) * long;
    const wide = r * Math.min(1, Math.sqrt(1 - Math.abs(x / 0.82) ** 5), 0.35 + (x + 0.8) * 1.6);
    for (let k = 0; k < round; k++) {
      const turn = ((k + (i % 2) / 2) / round) * 2 * Math.PI;
      const area = (long / rings) * ((2 * Math.PI * wide) / round);
      patches.push({ at: [x, wide * Math.cos(turn), wide * Math.sin(turn)], area });
    }
  }
  /** A flat piece from its root to its tip, cut into squares. `up` is 1 for the fin. */
  const sheet = (
    root: number,
    tip: number,
    front: number,
    back: number,
    from: number,
    to: number,
    y: number,
    up = 0,
  ) => {
    const spans = Math.max(2, Math.round((to - from) / 0.13));
    for (const side of up ? [1] : [-1, 1])
      for (let i = 0; i < spans; i++) {
        const share = (i + 0.5) / spans;
        const out = from + (to - from) * share;
        const wide = root + (tip - root) * share;
        const chords = Math.max(1, Math.round(wide / 0.13));
        for (let j = 0; j < chords; j++) {
          const x = front - back * share - ((j + 0.5) / chords) * wide;
          patches.push({
            at: up ? [x, y + out, 0] : [x, y, side * out],
            area: (wide / chords) * ((to - from) / spans),
          });
        }
      }
  };
  sheet(0.42, 0.14, 0.21, 0.42, 0.12, 0.95, -0.02);
  sheet(0.2, 0.09, -0.58, 0.17, 0.08, 0.36, 0.04);
  sheet(0.3, 0.14, -0.48, 0.25, 0.08, 0.38, 0, 1);
  return patches;
}
