import { ALL_LABS, addressOf, CHARGED_PARTICLE, REAL_WORLD } from './labs.ts';
import { whileLoading } from './loading.ts';

void whileLoading(async (main) => {
  const lab = await import('@nablara/lab-charged-particle');
  const ready = lab.withEarth(Promise.resolve());
  const { id, question, name, world } = CHARGED_PARTICLE;
  const page = addressOf(id);
  await ready;
  lab.start(main, {
    question,
    pages: {
      idea: { url: page, title: `${name} | Nablara` },
      world: { url: page + REAL_WORLD, title: `${world} | Nablara` },
    },
    allLabs: ALL_LABS,
  });
});
