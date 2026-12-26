import type { Lab } from '@nablara/lab/define';
import { ALL_LABS, REAL_WORLD } from './labs.ts';
import { whileLoading } from './loading.ts';

/** Starts a lab of the collection on its page. `load` brings the lab itself. */
export function open(load: () => Promise<{ default: Lab }>): Promise<void> {
  return whileLoading(async (main) => {
    const [{ start }, { default: lab }] = await Promise.all([import('@nablara/lab'), load()]);
    const url = `${ALL_LABS}${lab.id}/`;
    const pages = {
      idea: { url, title: `${lab.name} | Nablara` },
      world: { url: url + REAL_WORLD, title: `${lab.world.place ?? lab.name} | Nablara` },
    };
    await start(main, lab, { pages, allLabs: `${ALL_LABS}#${lab.id}` });
  });
}
