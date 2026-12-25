import type { SliderProps } from '@nablara/controls';
import { EARTH_FIELD } from '@nablara/sim/charged-particle';
import { aimWords, SLOWDOWN } from './model.ts';

type SliderCopy = Omit<SliderProps, 'value' | 'onChange'> & { key: 'aim' | 'field' | 'speed' };

export const SLIDERS: readonly SliderCopy[] = [
  {
    key: 'aim',
    label: 'Aim',
    min: 0,
    max: 90,
    step: 1,
    ends: ['Along the lines', 'Across them'],
    show: (aim) => `${aim}°`,
    say: (aim) => (aim === 0 || aim === 90 ? `${aim}°, ${aimWords(aim)}` : aimWords(aim)),
  },
  {
    key: 'field',
    label: 'Magnet strength',
    min: 5e-4,
    max: 2e-3,
    step: 1e-4,
    ends: ['Weaker', 'Stronger'],
    show: (field) => `${Math.round(field / EARTH_FIELD)} × Earth’s`,
  },
  {
    key: 'speed',
    label: 'Speed',
    min: 5e3,
    max: 1.5e4,
    step: 500,
    ends: ['Slower', 'Faster'],
    show: (speed) => `${speed / 1000} km per second`,
  },
];

export const CHARGES = [
  { value: 1, text: '+ Positive' },
  { value: -1, text: '− Negative' },
] as const;

export const SIMPLIFIED: readonly string[] = [
  'This magnet is perfectly even: the same strength everywhere in the box. A real one never is.',
  'The two rings only show where the magnet is. Two real rings this far apart would be about four times weaker in the middle than at each ring.',
  'There is one particle in an empty box. It has the charge and the mass of a proton, and “Negative” changes only its charge.',
  `Time is slowed down ${SLOWDOWN.toLocaleString('en')} times.`,
  'Arrow lengths are in proportion. A push arrow twice as long means twice the push.',
  '“Earth’s” is the strength of Earth’s own magnet on the ground at the equator.',
];

export function Rule() {
  return (
    <>
      <p>
        The push equals charge × speed × magnet strength, for a particle that moves straight across the lines. It gets
        weaker as the aim turns toward the lines, and along them it is zero.
      </p>
      <p>The push is always at right angles to both the motion and the lines.</p>
      <p className="eq">
        <i>F</i> = <i>q</i> <b>v</b> × <b>B</b>
      </p>
    </>
  );
}

/** Drawn with the same line styles as the scene. `before` is the charge of the launch before this one, once there is one to see. */
export function Key({ before }: { before: 1 | -1 | null }) {
  return (
    <ul className="key" aria-label="What the lines and arrows mean">
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 6h30" stroke="var(--field)" strokeWidth="1.5" />
          <path d="m13 2.5 8 3.5-8 3.5z" fill="var(--field)" />
        </svg>
        The magnet’s lines
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 6h22" stroke="var(--going)" strokeWidth="2" />
          <path d="m21 2.5 9 3.5-9 3.5z" fill="var(--going)" />
        </svg>
        Where it’s going
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 6h18" stroke="var(--push)" strokeWidth="4" />
          <path d="m17 0 12 6-12 6z" fill="var(--push)" />
        </svg>
        Push from the magnet
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 8q7-8 15-2t15-2" stroke="var(--sign)" strokeWidth="3.5" fill="none" />
        </svg>
        Its path
      </li>
      {before && (
        <li data-sign={before}>
          <svg viewBox="0 0 30 12" aria-hidden="true">
            <path d="M0 8q7-8 15-2t15-2" stroke="var(--sign)" strokeWidth="1.5" fill="none" opacity=".85" />
          </svg>
          The path before
        </li>
      )}
    </ul>
  );
}
