import type { Term } from './define.ts';

/** A number of the formula as people read it. */
export function shown(
  {
    size = 1,
    unit = '',
    decimals,
    endless = 'endless',
  }: Pick<Term<never, never>, 'size' | 'unit' | 'decimals' | 'endless'>,
  value: number,
): string {
  if (Number.isNaN(value)) return '–';
  const number = value / size;
  if (!Number.isFinite(number)) return endless;
  const large = Math.abs(number);
  const places = decimals ?? (large >= 100 || large === 0 ? 0 : large >= 10 ? 1 : large >= 1 ? 2 : 3);
  const rounded = large >= 1000 && decimals === undefined ? Number(number.toPrecision(3)) : number;
  const text = rounded
    .toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places })
    .replace(/^-(?=[0.,]*$)/, '') // no minus zero
    .replace('-', '−');
  return `${text}${unit && unit !== '°' ? '\u00a0' : ''}${unit}`;
}
