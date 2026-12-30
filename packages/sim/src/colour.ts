/** Red, green and blue as a screen shows them, in linear light. 1 is as bright as a white page. */
export type Rgb = readonly [r: number, g: number, b: number];

/** One hill of the curves below. It falls off differently to the left and to the right. */
const hill = (nm: number, middle: number, left: number, right: number) =>
  Math.exp(-0.5 * ((nm - middle) / (nm < middle ? left : right)) ** 2);

/**
 * How strongly light of one wavelength excites the eye of the CIE 1931 standard observer. The hills are the fit by Wyman,
 * Sloan and Shirley (2013), which stays within about a percent of the measured curves.
 */
export function eye(nm: number): [x: number, y: number, z: number] {
  return [
    1.056 * hill(nm, 599.8, 37.9, 31) + 0.362 * hill(nm, 442, 16, 26.7) - 0.065 * hill(nm, 501.1, 20.4, 26.2),
    0.821 * hill(nm, 568.8, 46.9, 40.5) + 0.286 * hill(nm, 530.9, 16.3, 31.1),
    1.217 * hill(nm, 437, 11.8, 36) + 0.681 * hill(nm, 459, 26, 13.8),
  ];
}

const toScreen = ([x, y, z]: readonly [number, number, number]): [number, number, number] => [
  3.2406 * x - 1.5372 * y - 0.4986 * z,
  -0.9689 * x + 1.8758 * y + 0.0415 * z,
  0.0557 * x - 0.204 * y + 1.057 * z,
];

/** How bright the sun is at a wavelength, against its brightest one: a black body of 5,772 K. */
export function sunlight(nm: number): number {
  const at = (l: number) => l ** -5 / (Math.exp(1.4388e7 / (l * 5772)) - 1);
  return at(nm) / at(502);
}

/** The wavelengths that colours are added up from, nm. */
export const SPECTRUM: readonly number[] = Array.from({ length: 16 }, (_, i) => 400 + i * 20);
const EXCITED = SPECTRUM.map(eye);

/** The colour of light that holds this much of each wavelength. Colours that no screen can show get some white. */
export function seen(amount: (nm: number) => number): [number, number, number] {
  const sum: [number, number, number] = [0, 0, 0];
  for (const [n, nm] of SPECTRUM.entries()) {
    const much = amount(nm);
    const [x, y, z] = EXCITED[n] as readonly [number, number, number];
    sum[0] += much * x;
    sum[1] += much * y;
    sum[2] += much * z;
  }
  const rgb = toScreen(sum);
  const least = Math.min(...rgb, 0);
  return [rgb[0] - least, rgb[1] - least, rgb[2] - least];
}

const SENT = new Map(SPECTRUM.map((nm) => [nm, sunlight(nm)]));
const [R, G, B] = seen(sunlight);
/** The colour of sunlight that was changed on its way. Untouched sunlight is white: 1, 1, 1. */
export function sunSeen(left: (nm: number) => number): [number, number, number] {
  const [r, g, b] = seen((nm) => (SENT.get(nm) as number) * left(nm));
  return [r / R, g / G, b / B];
}

/** The colour of one single wavelength, as bright as a screen can show it. It gets dark at both ends of what we can see. */
export function pure(nm: number): Rgb {
  const rgb = toScreen(eye(nm));
  const least = Math.min(...rgb, 0);
  const lifted = rgb.map((v) => v - least);
  const most = Math.max(...lifted, 1e-9);
  const ends = Math.min(1, Math.max(0.15, (nm - 385) / 40), Math.max(0.15, (760 - nm) / 60));
  return [((lifted[0] ?? 0) / most) * ends, ((lifted[1] ?? 0) / most) * ends, ((lifted[2] ?? 0) / most) * ends];
}
