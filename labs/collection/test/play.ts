import type { AnyPart, Control, Lab } from '@nablara/lab/define';
import { LabModel } from '@nablara/lab/model';
import { CATEGORIES } from '../src/catalogue.ts';

export const LABS: readonly Lab[] = CATEGORIES.flatMap(({ labs }) => labs);
/** Every part of every lab, with a name for the test. */
export const PARTS = LABS.flatMap((lab) =>
  (['idea', 'world'] as const).map((which) => ({ name: `${lab.id}, ${which}`, lab, part: lab[which] })),
);

type Values = Record<string, number>;
// biome-ignore lint/suspicious/noExplicitAny: the tests treat every part alike
export type AnyModel = LabModel<any, any>;
export const model = (part: AnyPart): AnyModel => new LabModel(part);

/** Changes settings as a learner would: a button gets pressed, and everything else gets a new value. */
export function change(model: AnyModel, values: Values): void {
  const buttons = new Set(model.part.controls.filter(({ kind }) => kind === 'button').map(({ key }) => key));
  for (const [key, value] of Object.entries(values))
    if (buttons.has(key)) for (let i = 0; i < value; i++) model.press(key);
    else model.change({ [key]: value });
}

/** Lets it run for some real seconds, or until `stop` says so. */
export function run(model: AnyModel, seconds: number, stop = () => false): void {
  for (let i = 0; i < seconds * 60 && model.running && !stop(); i++) model.advance(1 / 60);
}

/** Settings at the ends of all controls, and some in between that are always the same. */
export function settings(part: AnyPart): Values[] {
  const controls: Control<Values>[] = part.controls.filter(({ kind }) => kind !== 'button');
  const choices = controls.map((control) =>
    control.kind === 'slider'
      ? [control.min, control.max].map((v) => v * (control.size ?? 1) + (control.zero ?? 0))
      : control.kind === 'choice'
        ? control.options.map(({ value }) => value)
        : [],
  );
  const all = choices.reduce<number[][]>((sets, values) => sets.flatMap((set) => values.map((v) => [...set, v])), [[]]);
  const corners = all.length <= 24 ? all : all.filter((_, i) => i % Math.ceil(all.length / 24) === 0);
  const between = Array.from({ length: 6 }, (_, n) =>
    controls.map((control, i) => {
      const share = ((n + 1) * 0.618 + i * 0.414) % 1;
      if (control.kind === 'choice') return control.options[Math.floor(share * control.options.length)]?.value ?? 0;
      if (control.kind !== 'slider') return 0;
      const { min, max, step, size = 1, zero = 0 } = control;
      return (min + Math.round((share * (max - min)) / step) * step) * size + zero;
    }),
  );
  return [...corners, ...between].map((values) =>
    Object.fromEntries(controls.map(({ key }, i) => [key, values[i] ?? 0])),
  );
}
