/**
 * The northern lights: how brightly the air glows at each height, and in which colour, while electrons of one typical speed
 * rain down. `glowAt` gives the steady glow, as it looks once the rain has gone on for a few minutes, because red light takes
 * that long to build up. `follow` gives the way there, after the rain has changed.
 *
 * What it computes: electrons of many speeds and slants lose energy to the air on their way (Bethe's formula), so faster ones
 * get deeper. The energy goes to nitrogen and oxygen, by how many electrons each has. Nitrogen shines at once. It also hands
 * energy to oxygen, which waits before it shines: 0.8 s for green, 100 s for red. If another bump comes first, there is no light.
 *
 * What it leaves out: electrons that are knocked aside (the glow is 2 to 5 km too low without it), other ways to make green
 * light, light from the Sun or the Moon, and argon. How much light a given energy makes is measured, not computed.
 * Where the numbers come from: docs/SOURCES.md.
 */

/** The heights it covers, in km: each entry of a glow is one kilometre, from FLOOR up. */
export const FLOOR = 60;
export const CEILING = 600;
const HEIGHTS = CEILING - FLOOR;

/** How many of each there are in a cubic metre, and how warm it is, K. */
export interface Air {
  nitrogen: number;
  /** Single atoms. Sunlight splits oxygen high up. */
  atoms: number;
  oxygen: number;
  temperature: number;
}

/**
 * The U.S. Standard Atmosphere of 1976: height in km, then nitrogen, single oxygen atoms and oxygen per cubic metre, and K.
 * Below 86 km it gives only the total, and hardly any single atoms are left.
 */
const TABLE: readonly (readonly [number, number, number, number, number])[] = [
  [60, 5.028e21, 1, 1.349e21, 247],
  [65, 2.65e21, 1, 7.108e20, 233.3],
  [70, 1.345e21, 1, 3.607e20, 219.6],
  [75, 6.481e20, 1, 1.739e20, 208.4],
  [80, 2.997e20, 1, 8.039e19, 198.6],
  [86, 1.13e20, 8.6e16, 3.031e19, 186.9],
  [90, 5.547e19, 2.443e17, 1.479e19, 186.9],
  [95, 2.268e19, 4.364e17, 5.83e18, 188.4],
  [100, 9.21e18, 4.297e17, 2.151e18, 195.1],
  [105, 3.883e18, 3.332e17, 7.683e17, 208.8],
  [110, 1.641e18, 2.227e17, 2.657e17, 240],
  [115, 7.254e17, 1.38e17, 9.792e16, 300],
  [120, 3.726e17, 8.964e16, 4.462e16, 360],
  [125, 2.135e17, 6.162e16, 2.371e16, 417.2],
  [130, 1.326e17, 4.47e16, 1.395e16, 469.3],
  [140, 6.009e16, 2.638e16, 5.789e15, 559.6],
  [150, 3.124e16, 1.72e16, 2.792e15, 634.4],
  [160, 1.774e16, 1.196e16, 1.482e15, 696.3],
  [180, 6.739e15, 6.521e15, 4.995e14, 790.1],
  [200, 2.925e15, 3.914e15, 1.947e14, 854.6],
  [230, 9.6e14, 2.011e15, 5.507e13, 915.8],
  [260, 3.459e14, 1.105e15, 1.725e13, 951],
  [300, 9.593e13, 5.251e14, 4.001e12, 976],
  [350, 2.069e13, 2.173e14, 6.953e11, 990.1],
  [400, 4.669e12, 9.263e13, 1.27e11, 995.8],
  [500, 2.592e11, 1.774e13, 4.677e9, 999.2],
  [600, 1.575e10, 3.583e12, 1.908e8, 999.9],
];

/** The air at a height in km. Between two rows of the table it thins out evenly. */
export function airAt(height: number): Air {
  let row = 1;
  while (row < TABLE.length - 1 && (TABLE[row]?.[0] ?? 0) < height) row++;
  const [below, above] = [TABLE[row - 1], TABLE[row]] as [(typeof TABLE)[number], (typeof TABLE)[number]];
  const share = (height - below[0]) / (above[0] - below[0]);
  const between = (i: 1 | 2 | 3 | 4) => below[i] * (above[i] / below[i]) ** share;
  return { nitrogen: between(1), atoms: between(2), oxygen: between(3), temperature: between(4) };
}

/** The mass of one unit of atomic mass, kg. */
const DALTON = 1.6605e-27;
export const density = ({ nitrogen, atoms, oxygen }: Air): number =>
  DALTON * (28.0134 * nitrogen + 15.9994 * atoms + 31.9988 * oxygen);

/** The rest energy of an electron, keV. */
const REST = 510.999;
const LIGHT = 299_792_458;
/** The kinetic energy of an electron at a speed in m/s, in keV. */
export const energyAt = (speed: number): number => REST * (1 / Math.sqrt(1 - (speed / LIGHT) ** 2) - 1);
/** And the other way round: its speed in m/s. */
export const speedOf = (energy: number): number => LIGHT * Math.sqrt(1 - 1 / (1 + energy / REST) ** 2);

/** What it takes to stir up an electron of air on average, keV. */
const STIR = 0.0857;
/**
 * The energy an electron of so many keV loses for every kg/m² of air it crosses, in keV: Bethe's formula. Below about 1 keV
 * that would fail, so the energy it takes to stir up the air gets smaller there, as Joy and Luo found.
 */
export function stopping(energy: number): number {
  const t = energy / REST;
  const slow = 1 / (1 + t) ** 2; // 1 - (v/c)²
  const stir = STIR / (1 + (0.85 * STIR) / energy) / REST;
  const paths = Math.log((t * t * (t + 2)) / (2 * stir * stir));
  // 0.1535 MeV cm²/g, times the share of a gram of air that is electrons, in keV m²/kg.
  return ((15.3536 * 0.4992) / (1 - slow)) * (paths + slow * (1 + (t * t) / 8 - (2 * t + 1) * Math.log(2)));
}

/** Energies in the table of ranges: evenly spaced steps of the logarithm, from LEAST to MOST keV. */
const [LEAST, MOST, STEPS] = [0.02, 400, 1200];
const RANGES = new Float64Array(STEPS + 1);
/** Energies by range, the other way round, on even steps of the logarithm of the range. */
const ENERGIES = new Float64Array(STEPS + 1);
const energyOf = (i: number) => LEAST * (MOST / LEAST) ** (i / STEPS);
// The last bit of energy goes at the rate of the smallest energy in the table.
RANGES[0] = LEAST / stopping(LEAST);
for (let i = 1; i <= STEPS; i++) {
  const [from, to] = [energyOf(i - 1), energyOf(i)];
  const middle = (from + to) / 2;
  RANGES[i] =
    (RANGES[i - 1] as number) + ((to - from) / 6) * (1 / stopping(from) + 4 / stopping(middle) + 1 / stopping(to));
}
const SHORTEST = Math.log(RANGES[0]);
const PER_STEP = STEPS / (Math.log(RANGES[STEPS] as number) - SHORTEST);
for (let i = 0, k = 0; i <= STEPS; i++) {
  const range = Math.exp(SHORTEST + i / PER_STEP);
  while (k < STEPS - 1 && (RANGES[k + 1] as number) < range) k++;
  const [from, to] = [RANGES[k] as number, RANGES[k + 1] as number];
  ENERGIES[i] = energyOf(k + Math.min(1, (range - from) / (to - from)));
}

/** How much air stops an electron of so many keV, in kg/m² along its way. */
export function range(energy: number): number {
  const at = Math.max(0, Math.min(STEPS - 1e-9, (STEPS * Math.log(energy / LEAST)) / Math.log(MOST / LEAST)));
  const i = Math.floor(at);
  const [from, to] = [RANGES[i] as number, RANGES[i + 1] as number];
  return energy < LEAST ? ((RANGES[0] as number) * energy) / LEAST : from + (to - from) * (at - i);
}

/** The energy, in keV, that an electron still has when so much air could stop it. */
export function energyLeft(air: number): number {
  if (air <= 0) return 0;
  const at = (Math.log(air) - SHORTEST) * PER_STEP;
  if (at < 0) return (LEAST * air) / (RANGES[0] as number);
  const i = Math.min(STEPS - 1, Math.floor(at));
  const [from, to] = [ENERGIES[i] as number, ENERGIES[i + 1] as number];
  return from + (to - from) * (at - i);
}

/** How long an atom of oxygen waits before it gives off green light, and red, in seconds. */
export const WAITS = { green: 0.8, red: 100 };
/** How long nitrogen can hold on to energy that it could hand to oxygen, s. */
const HOLDS = 2;

/** What becomes of the energy at a height: each is a share from 0 to 1. */
export interface Fate {
  /** How long nitrogen really holds on to it before one of the two happens, s. */
  held: number;
  /** Of the energy that nitrogen holds on to, what it hands to single atoms of oxygen. The rest goes to other bumps. */
  handed: number;
  /** Of the atoms that wait to shine green, those that do before they are bumped. And the same for red. */
  green: number;
  red: number;
}
export function fate({ nitrogen, atoms, oxygen, temperature }: Air): Fate {
  // How often each kind of bump happens in a second. The rates are in m³/s.
  const [toAtoms, toOxygen] = [2.8e-17 * atoms, 4.2e-18 * (temperature / 300) ** 0.55 * oxygen];
  const bumpsGreen = 4e-18 * Math.exp(-865 / temperature) * oxygen;
  const bumpsRed = 2.15e-17 * Math.exp(110 / temperature) * nitrogen + 5.2e-17 * oxygen;
  return {
    held: 1 / (toAtoms + toOxygen + 1 / HOLDS),
    handed: toAtoms / (toAtoms + toOxygen + 1 / HOLDS),
    green: 1 / (1 + WAITS.green * bumpsGreen),
    red: 1 / (1 + WAITS.red * bumpsRed),
  };
}

/**
 * Light for each mW/m² of energy that goes this way, in kilorayleighs. These three make the whole sky as bright as it was
 * measured from the ground, for electrons with a typical energy of 1.8 keV (green, blue) and 2 keV (red).
 */
const MAKES = { nitrogen: 0.385, green: 3.39, red: 33.1 };

/** Every array has one entry for each kilometre, from FLOOR up. Light is in kilorayleighs for each mW/m² that comes down. */
export interface Glow {
  /** The share of all energy that the air takes. */
  taken: Float64Array;
  /** The blue line of nitrogen, 427.8 nm. It stands for the blue and deep red together that look purple. */
  nitrogen: Float64Array;
  /** Oxygen, 557.7 nm. */
  green: Float64Array;
  /** Oxygen, 630 nm. */
  red: Float64Array;
  /** The share of all energy that gets below FLOOR. */
  below: number;
}

/** Electrons of many energies, for a typical energy of 1, each with its share of the energy that comes down: Maxwell's spread. */
const SPREAD: readonly (readonly [energy: number, share: number])[] = (() => {
  const all = Array.from({ length: 44 }, (_, i) => 0.06 * 1.13 ** i).map((x) => [x, x ** 3 * Math.exp(-x)] as const);
  const sum = all.reduce((total, [, share]) => total + share, 0);
  return all.map(([x, share]) => [x, share / sum] as const);
})();
/** They come from every side of the sky, so more of them cross level ground steeply. 1 is straight down. */
const SLANTS = Array.from({ length: 14 }, (_, i) => Math.sqrt((i + 0.5) / 14));

/** All the air above the bottom of each kilometre, kg/m². */
export function airAbove(air: (height: number) => Air = airAt): Float64Array {
  const above = new Float64Array(HEIGHTS + 1);
  for (let i = HEIGHTS - 1; i >= 0; i--) above[i] = (above[i + 1] as number) + 1000 * density(air(FLOOR + i + 0.5));
  return above;
}
const ABOVE = airAbove();
const FATES = Array.from({ length: HEIGHTS }, (_, i) => {
  const air = airAt(FLOOR + i + 0.5);
  // An atom takes energy by how many electrons it has: 14 in nitrogen, 8 in an atom of oxygen and 16 in a pair.
  const all = 14 * air.nitrogen + 8 * air.atoms + 16 * air.oxygen;
  return { ...fate(air), toNitrogen: (14 * air.nitrogen) / all, toAtoms: (8 * air.atoms) / all };
});

/** Where electrons of one energy, in keV, and one slant leave it. Adds `share` in all to `taken`, and returns what got through. */
export function stop(
  energy: number,
  slant: number,
  share: number,
  taken: Float64Array,
  above: Float64Array = ABOVE,
): number {
  const whole = range(energy);
  const start = energyLeft(whole);
  let had = start;
  for (let i = HEIGHTS - 1; i >= 0 && had > 0; i--) {
    const has = energyLeft(whole - (above[i] as number) / slant);
    taken[i] = (taken[i] as number) + (share * (had - has)) / start;
    had = has;
  }
  return (share * had) / start;
}

/** The typical energy in Maxwell's spread, in keV: electrons with twice as much have the typical speed, in m/s. */
export const spreadAt = (speed: number): number => energyAt(speed) / 2;

/** How the air glows when electrons rain down that have this speed on average, m/s. */
export function glowAt(speed: number): Glow {
  const taken = new Float64Array(HEIGHTS);
  let below = 0;
  for (const [energy, share] of SPREAD)
    for (const slant of SLANTS) below += stop(energy * spreadAt(speed), slant, share / SLANTS.length, taken);
  const light = (made: (fates: (typeof FATES)[number]) => number) =>
    taken.map((energy, i) => energy * made(FATES[i] as (typeof FATES)[number]));
  return {
    taken,
    nitrogen: light(({ toNitrogen }) => MAKES.nitrogen * toNitrogen),
    green: light(({ toNitrogen, handed, green }) => MAKES.green * toNitrogen * handed * green),
    red: light(({ toAtoms, red }) => MAKES.red * toAtoms * red),
    below,
  };
}

/** How dark it is before any electron has come down. */
export const noGlow = (): Glow => {
  const dark = () => new Float64Array(HEIGHTS);
  return { taken: dark(), nitrogen: dark(), green: dark(), red: dark(), below: 0 };
};

const COLORS = ['taken', 'nitrogen', 'green', 'red'] as const;

/** Writes in `into` the glow on the way from one to another: 0 is `from`, 1 is `to`. Half of each rain gives half of each glow. */
export function between(from: Glow, to: Glow, share: number, into: Glow): void {
  into.below = from.below + (to.below - from.below) * share;
  for (const color of COLORS)
    for (let i = 0; i < HEIGHTS; i++) {
      const [a, b] = [from[color][i] as number, to[color][i] as number];
      into[color][i] = a + (b - a) * share;
    }
}

/** Seconds until 63% of the light is there, at each height, once the rain begins. A bump ends the wait of an atom early. */
const LAGS = FATES.map(({ held, green, red }) => ({ green: held + WAITS.green * green, red: WAITS.red * red }));

/**
 * Lets the light of the sky follow the rain for some seconds. `steady` is the glow that this rain ends up with. While the rain
 * stays the same this is exact, so many short steps and one long one give the same sky. Green has two waits, one after the
 * other, and they count as one here. Both are over in a second or two.
 */
export function follow(sky: Glow, steady: Glow, seconds: number): void {
  sky.taken.set(steady.taken);
  sky.nitrogen.set(steady.nitrogen);
  sky.below = steady.below;
  for (let i = 0; i < HEIGHTS; i++) {
    const lag = LAGS[i] as (typeof LAGS)[number];
    for (const color of ['green', 'red'] as const) {
      const [now, end] = [sky[color][i] as number, steady[color][i] as number];
      sky[color][i] = end + (now - end) * Math.exp(-seconds / lag[color]);
    }
  }
}

/**
 * How many times a gas gives off light for each keV that goes the way of `MAKES`: a kilorayleigh is 10¹³ of them a second from
 * above one square metre, and 1 mW/m² is 6.24 × 10¹² keV a second.
 */
const TIMES = 1e13 / 6.2415e12;

/** What happens to one atom that an electron has hit, or that got its energy from nitrogen that was hit. */
export interface Bump {
  /** km */
  height: number;
  gas: 'oxygen' | 'nitrogen';
  /** Seconds from the hit until its wait is over. */
  wait: number;
  /** The light that ends the wait, or null if another bump came first. */
  shines: 'red' | 'green' | 'purple' | null;
}

/** One electron on its way down. */
export interface Fall {
  /** keV, before it meets any air. */
  energy: number;
  /** How steeply it crosses level ground. 1 is straight down. */
  slant: number;
  /** Where it stops, km. An electron that gets through has FLOOR here. */
  end: number;
  /** From the highest to the lowest. */
  bumps: Bump[];
}

/** The energy, in keV, that an electron of this energy and slant still has at a height in km. */
export function energyAtHeight({ energy, slant }: Pick<Fall, 'energy' | 'slant'>, height: number): number {
  const at = Math.min(HEIGHTS, Math.max(0, height - FLOOR));
  const i = Math.min(HEIGHTS - 1, Math.floor(at));
  // Between two kilometres the air thins out evenly. The very top has no air above it.
  const [below, above] = [ABOVE[i] as number, Math.max(ABOVE[i + 1] as number, 1e-3 * (ABOVE[i] as number))];
  return energyLeft(range(energy) - (below * (above / below) ** (at - i)) / slant);
}

/** How many atoms an electron stirs up in each kilometre on average, whatever becomes of them. */
export function stirs(energy: number, slant: number): Record<'nitrogen' | 'green' | 'red', Float64Array> {
  const taken = new Float64Array(HEIGHTS);
  stop(energy, slant, 1, taken);
  const all = (made: (fates: (typeof FATES)[number]) => number) =>
    taken.map((share, i) => TIMES * energy * share * made(FATES[i] as (typeof FATES)[number]));
  return {
    nitrogen: all(({ toNitrogen }) => MAKES.nitrogen * toNitrogen),
    green: all(({ toNitrogen, handed }) => MAKES.green * toNitrogen * handed),
    red: all(({ toAtoms }) => MAKES.red * toAtoms),
  };
}

/**
 * One electron from the rain that `glowAt` describes, with every atom that it makes shine or wait. Many of them together give
 * that glow. `random` gives numbers from 0 up to 1.
 */
export function fall(speed: number, random: () => number): Fall {
  const chance = () => 1 - random(); // never 0
  // Maxwell's spread by number. Its energies are each the sum of two waits, and slants come as often as they cross the ground.
  const energy = -spreadAt(speed) * Math.log(chance() * chance());
  const slant = Math.sqrt(chance());
  const { nitrogen, green, red } = stirs(energy, slant);
  const bumps: Bump[] = [];
  const hit = (
    mean: Float64Array,
    gas: Bump['gas'],
    light: Exclude<Bump['shines'], null>,
    fateAt: (i: number) => { wait: number; share: number },
  ) => {
    // The atoms are stirred up one after another, each after a random stretch of the way. All stretches together are the exact chances.
    let next = -Math.log(chance());
    for (let i = HEIGHTS - 1; i >= 0; i--) {
      const here = mean[i] as number;
      while (next < here) {
        const { wait, share } = fateAt(i);
        const height = FLOOR + i + 1 - next / here;
        bumps.push({ height, gas, wait: -wait * Math.log(chance()), shines: random() < share ? light : null });
        next -= Math.log(chance());
      }
      next -= here;
    }
  };
  const lag = (i: number) => LAGS[i] as (typeof LAGS)[number];
  const share = (i: number, light: 'green' | 'red') => (FATES[i] as Fate)[light];
  hit(nitrogen, 'nitrogen', 'purple', () => ({ wait: 0, share: 1 }));
  hit(green, 'oxygen', 'green', (i) => ({ wait: lag(i).green, share: share(i, 'green') }));
  hit(red, 'oxygen', 'red', (i) => ({ wait: lag(i).red, share: share(i, 'red') }));
  bumps.sort((a, b) => b.height - a.height);
  let [low, high] = [FLOOR, CEILING];
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (energyAtHeight({ energy, slant }, middle) > 0) high = middle;
    else low = middle;
  }
  return { energy, slant, end: high, bumps };
}
