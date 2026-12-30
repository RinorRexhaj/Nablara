/**
 * Light that is thrown about again and again in flat layers of air. Schwarzschild and Milne wrote these sums down for light in stars.
 * Every layer throws on what comes from all others, and what it throws goes with the Rayleigh pattern, 1 + cos². Averaged round the
 * upright, that pattern needs just two numbers for each layer: the mean light, and how much more of it runs up and down than sideways.
 */

/** Places and weights for sums from 0 to 1 by Gauss, exact for all powers up to 2n − 1. */
export function gauss(n: number): readonly (readonly [at: number, weight: number])[] {
  return Array.from({ length: n }, (_, i) => {
    let x = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let slope = 1;
    for (let round = 0; round < 20; round++) {
      let [last, now] = [1, x];
      for (let k = 2; k <= n; k++) [last, now] = [now, ((2 * k - 1) * x * now - (k - 1) * last) / k];
      slope = (n * (x * now - last)) / (x * x - 1);
      x -= now / slope;
    }
    return [(x + 1) / 2, 1 / ((1 - x * x) * slope * slope)] as const;
  });
}
const WAYS = gauss(12);
/** 1 for light that runs up or down, and −½ for light that runs sideways. `up` is the cosine from the upright. */
export const upright = (up: number): number => 1.5 * up * up - 0.5;

/** One colour in the layers, from the ground up. */
export interface Layers {
  /** How much each layer throws aside, and how much it swallows: as −ln of what is left of light that goes straight up. */
  throws: readonly number[];
  takes: readonly number[];
  /** 0.5 for the pattern of air, and 0 for light that goes to all sides alike. */
  uneven?: number;
}

/**
 * Works out the light in the layers, for sunlight from any side: `find` gets the mean of the straight sunlight in each layer and which
 * way it runs, and answers with the light that was thrown at least once. First the mean of each layer, then its upright part.
 */
export class Thrown {
  private readonly count: number;
  private readonly send: Float64Array;
  private readonly solved: Float64Array;
  private readonly order: Int32Array;

  constructor({ throws, takes, uneven = 0.5 }: Layers) {
    const count = throws.length;
    const size = 2 * count;
    const thick = throws.map((t, i) => t + (takes[i] as number));
    // Row: the layer that gets light. Column: the one that throws it.
    const send = new Float64Array(size * size);
    for (const [up, weight] of WAYS) {
      const [lean, half] = [upright(up), weight / 2];
      const share = thick.map((t) => up * -Math.expm1(-t / up));
      for (let to = 0; to < count; to++) {
        const own = thick[to] as number;
        if (own <= 0) continue;
        for (let from = 0; from < count; from++) {
          const deep = thick[from] as number;
          if (deep <= 0) continue;
          let gets = 2 * (1 - (share[to] as number) / own);
          if (from !== to) {
            let between = 0;
            for (let k = Math.min(from, to) + 1; k < Math.max(from, to); k++) between += thick[k] as number;
            gets = ((share[from] as number) / up) * Math.exp(-between / up) * ((share[to] as number) / own);
          }
          gets *= (half * (throws[from] as number)) / deep;
          const at = (row: number, column: number) => row * size + column;
          send[at(to, from)] = (send[at(to, from)] as number) + gets;
          send[at(to, from + count)] = (send[at(to, from + count)] as number) + gets * uneven * lean;
          send[at(to + count, from)] = (send[at(to + count, from)] as number) + gets * lean;
          send[at(to + count, from + count)] =
            (send[at(to + count, from + count)] as number) + gets * uneven * lean * lean;
        }
      }
    }
    // All rounds at once: light = send · (sunlight + light). So (1 − send) · light = send · sunlight, taken apart here once and for all.
    const solved = send.map((v, i) => (i % (size + 1) === 0 ? 1 : 0) - v);
    const order = Int32Array.from({ length: size }, (_, i) => i);
    for (let k = 0; k < size; k++) {
      let best = k;
      for (let i = k + 1; i < size; i++)
        if (Math.abs(solved[i * size + k] as number) > Math.abs(solved[best * size + k] as number)) best = i;
      if (best !== k) {
        for (let j = 0; j < size; j++) {
          const kept = solved[k * size + j] as number;
          solved[k * size + j] = solved[best * size + j] as number;
          solved[best * size + j] = kept;
        }
        const kept = order[k] as number;
        order[k] = order[best] as number;
        order[best] = kept;
      }
      for (let i = k + 1; i < size; i++) {
        const much = (solved[i * size + k] as number) / (solved[k * size + k] as number);
        solved[i * size + k] = much;
        if (much === 0) continue;
        for (let j = k + 1; j < size; j++)
          solved[i * size + j] = (solved[i * size + j] as number) - much * (solved[k * size + j] as number);
      }
    }
    this.count = count;
    this.send = send;
    this.solved = solved;
    this.order = order;
  }

  find(sunlight: ArrayLike<number>, sunUp: number): Float64Array {
    const { count, send, solved, order } = this;
    const size = 2 * count;
    const lean = upright(sunUp);
    const first = new Float64Array(size);
    for (let i = 0; i < size; i++)
      for (let j = 0; j < count; j++)
        first[i] =
          (first[i] as number) +
          (sunlight[j] as number) * ((send[i * size + j] as number) + lean * (send[i * size + j + count] as number));
    const light = Float64Array.from(order, (i) => first[i] as number);
    for (let i = 0; i < size; i++)
      for (let j = 0; j < i; j++)
        light[i] = (light[i] as number) - (solved[i * size + j] as number) * (light[j] as number);
    for (let i = size - 1; i >= 0; i--) {
      for (let j = i + 1; j < size; j++)
        light[i] = (light[i] as number) - (solved[i * size + j] as number) * (light[j] as number);
      light[i] = (light[i] as number) / (solved[i * size + i] as number);
    }
    return light;
  }
}

/**
 * How much of the sunlight on a flat sheet of air leaves it again, over black ground: upward, downward after it was thrown aside, and
 * downward straight. The three add up to 1, less what the layers swallow.
 */
export function shares(layers: Layers, sunUp: number): readonly [up: number, down: number, straight: number] {
  const { throws, takes, uneven = 0.5 } = layers;
  const thick = throws.map((t, i) => t + (takes[i] as number));
  const over = thick.map((_, i) => thick.slice(i + 1).reduce((sum, t) => sum + t, 0));
  const under = thick.map((_, i) => thick.slice(0, i).reduce((sum, t) => sum + t, 0));
  const sunlight = thick.map((t, i) => (sunUp / t) * Math.exp(-(over[i] as number) / sunUp) * -Math.expm1(-t / sunUp));
  const light = new Thrown(layers).find(sunlight, sunUp);
  const out = [0, 0] as [number, number];
  for (const [i, t] of thick.entries()) {
    const mean = (sunlight[i] as number) + (light[i] as number);
    const lean = (sunlight[i] as number) * upright(sunUp) + (light[i + thick.length] as number);
    for (const [up, weight] of WAYS) {
      const sent = ((throws[i] as number) / t) * (mean + uneven * upright(up) * lean) * -Math.expm1(-t / up);
      for (const [n, way] of [over, under].entries())
        out[n as 0 | 1] += (weight * up * sent * Math.exp(-(way[i] as number) / up)) / (2 * sunUp);
    }
  }
  return [...out, Math.exp(-((over[0] as number) + (thick[0] as number)) / sunUp)];
}
