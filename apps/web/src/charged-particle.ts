import { setUpSidebar } from './sidebar.ts';

/**
 * The start screen is plain HTML. React, three.js and the lab download while the learner reads it, and nothing runs until
 * the button is pressed.
 */
const main = document.querySelector<HTMLElement>('#main');
const button = document.querySelector<HTMLButtonElement>('#launch');
const note = document.querySelector<HTMLElement>('#launch-note');
const load = () => import('@nablara/lab-charged-particle');

async function launch() {
  if (!main || !button || !note || button.getAttribute('aria-disabled')) return;
  button.setAttribute('aria-disabled', 'true');
  note.textContent = 'Setting up the 3D scene…';
  const lab = await load().catch(() => null);
  if (lab) return lab.start(main);
  button.removeAttribute('aria-disabled');
  note.textContent = 'The lab didn’t load. Check your connection, then reload the page.';
}

setUpSidebar();
button?.addEventListener('click', launch);
if (button?.dataset.pressed) launch();
else if ('requestIdleCallback' in window) requestIdleCallback(() => load().catch(() => {}));
