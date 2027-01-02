import type { Control } from './define.ts';

export type Values = Record<string, number>;

/** A value that the control could have given too: between a slider's ends and on one of its steps, or one of the choices. */
export function settle(controls: readonly Control<Values>[], values: Values): Values {
  const all: Values = {};
  for (const [key, value] of Object.entries(values)) {
    const control = controls.find((one) => one.key === key);
    if (control?.kind === 'choice' && control.options.some((option) => option.value === value)) all[key] = value;
    if (control?.kind !== 'slider' || !Number.isFinite(value)) continue;
    const { min, max, step, size = 1, zero = 0 } = control;
    const steps = Math.round(((value - zero) / size - min) / step);
    all[key] = Math.min(max, Math.max(min, min + steps * step)) * size + zero;
  }
  return all;
}
