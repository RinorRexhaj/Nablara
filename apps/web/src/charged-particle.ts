import { ALL_LABS, CHARGED_PARTICLE, REAL_WORLD } from './labs.ts';
import './sidebar.ts';

/**
 * The question, the words and a still of the first moment are plain HTML, so they show at once. The running lab takes
 * their place as soon as it arrives.
 */
const main = document.querySelector<HTMLElement>('#main');
const note = document.querySelector<HTMLElement>('#note');
const reload = document.querySelector<HTMLButtonElement>('#reload');

if (main && note && reload) {
  note.textContent = 'Setting up the 3D scene…';
  const lab = await import('@nablara/lab-charged-particle').catch(() => null);
  if (lab) {
    const { question, page, name, world } = CHARGED_PARTICLE;
    lab.start(main, {
      question,
      pages: {
        idea: { url: page, title: `${name} | Nablara` },
        world: { url: page + REAL_WORLD, title: `${world} | Nablara` },
      },
      allLabs: ALL_LABS,
    });
  } else {
    note.textContent = 'The lab didn’t load. Check your connection, then try again.';
    for (const place of document.querySelectorAll('.loading .run > span')) place.remove();
    reload.hidden = false;
    reload.addEventListener('click', () => location.reload());
  }
}
