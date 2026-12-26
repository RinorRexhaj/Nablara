import type { SliderProps } from '@nablara/controls';
import type { ParticleParams } from '@nablara/sim/charged-particle';
import { aimWords } from './idea/model.ts';

export type SliderCopy = Omit<SliderProps, 'value' | 'onChange' | 'onLetGo'> & {
  key: Exclude<keyof ParticleParams, 'sign'>;
  /** One of the learner's units, in the solver's. */
  size: number;
};

/** The one control that both parts have: what the learner practises in the first is what they need in the second. */
export const AIM: SliderCopy = {
  key: 'aim',
  label: 'Aim',
  min: 0,
  max: 90,
  step: 1,
  ends: ['Along the lines', 'Across them'],
  unit: '°',
  size: 1,
  say: (aim) => (aim === 0 || aim === 90 ? `${aim}°, ${aimWords(aim)}` : aimWords(aim)),
};
