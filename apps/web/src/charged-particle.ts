import { ALL_LABS, CHARGED_PARTICLE, REAL_WORLD } from './labs.ts';
import { whileLoading } from './loading.ts';

void whileLoading(async (main) => {
  const lab = await import('@nablara/lab-charged-particle');
  const { question, page, name, world } = CHARGED_PARTICLE;
  lab.start(main, {
    question,
    pages: {
      idea: { url: page, title: `${name} | Nablara` },
      world: { url: page + REAL_WORLD, title: `${world} | Nablara` },
    },
    allLabs: ALL_LABS,
  });
});
