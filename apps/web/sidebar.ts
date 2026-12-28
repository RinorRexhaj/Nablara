import type { Subject } from './pages.ts';
import { ALL_LABS, addressOf } from './src/labs.ts';

/**
 * The sidebar, which the build writes into every page: a strip with the way home, the search, the page of labs and all subjects.
 * A subject opens its labs in a second column, over the scene, so the scene keeps its size. Both are the browser's own popovers,
 * so everything but the search works without a script. On small screens the strip itself is one too, behind a menu button.
 */
export function sidebar(all: readonly Subject[], here: string): string {
  const onPageOfLabs = here === ALL_LABS;
  const card = all.flatMap(({ cards }) => cards).find(({ id }) => addressOf(id) === here);
  // In a lab, Find opens a list of every lab: src/find-lab.ts. The page of labs has them all, so there it leads to the field on the page.
  const find = onPageOfLabs
    ? `<button type="button" class="stop to-field">${ICONS.find}${word('Find')}</button>`
    : `<button type="button" class="stop" popovertarget="find">${ICONS.find}${word('Find')}</button>
          <div class="column" id="find" popover>
            ${top('Find a lab', 'find')}
            ${field('find-field', 'A word that the lab is about', 'Magnet, car, sky')}
            <div class="results"></div>
          </div>`;
  return `
    <header class="topbar">
      <button type="button" class="menu" popovertarget="side">${ICONS.menu}<span${card ? ' class="sr"' : ''}>Menu</span></button>
      ${card ? `<p class="question" aria-hidden="true">${card.question}</p>` : '<a class="wordmark" href="/">Nablara</a>'}
    </header>
    <nav class="side" id="side" popover aria-label="Nablara">
      <div class="head">
        <a class="wordmark" href="/" title="Nablara, home"><span aria-hidden="true">N</span><span class="sr">Nablara, home</span></a>
        ${closeButton('side', 'Close menu')}
      </div>
      <ul class="stops">
        <li class="with-script">${find}</li>
        <li><a class="stop" href="${ALL_LABS}"${onPageOfLabs ? ' aria-current="page"' : ''}>${ICONS.grid}${word('All labs')}</a></li>
        ${all.map((subject) => stop(subject, here)).join('')}
      </ul>
      <p class="hint">Choose a subject to see its labs.</p>
    </nav>`;
}

/** A subject in the strip, with its labs. On the page of labs and with enough room it leads down the page instead. */
function stop({ name, cards }: Subject, here: string): string {
  const { short, icon } = SUBJECTS[name] ?? {};
  if (!short || !icon) throw new Error(`"${name}" needs a short word and a picture in apps/web/sidebar.ts`);
  const id = `labs-${anchor(name)}`;
  const inside = `aria-label="${name}" title="${name}"`;
  const face = `${svg(icon)}${word(short)}`;
  const isHere = cards.some(({ id }) => addressOf(id) === here);
  const labs = cards.map(
    ({ id, name, question }) =>
      `<li><a href="${addressOf(id)}"${addressOf(id) === here ? ' aria-current="page"' : ''}><span class="name">${name}</span> <span class="sub">${question}</span></a></li>`,
  );
  return `<li>
          ${here === ALL_LABS ? `<a class="stop jump" href="#${anchor(name)}" ${inside}>${face}</a>` : ''}
          <button type="button" class="stop" popovertarget="${id}" ${inside}${isHere ? ' aria-current="true"' : ''}>${face}</button>
          <div class="column" id="${id}" popover>
            ${top(name, id)}
            <ul>${labs.join('')}</ul>
          </div>
        </li>`;
}

/** Subjects have names like "Heat and engines", and addresses like "heat-and-engines". */
export const anchor = (subject: string): string => subject.toLowerCase().replaceAll(/[^a-z]+/g, '-');

/** The search. In a lab it stands over a list, and on the page of labs over the cards. */
export const field = (id: string, label: string, example: string): string => `
            <div class="find" role="search">
              <label for="${id}">${label}</label>
              <div class="box">${ICONS.find}<input id="${id}" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${example}" /><kbd aria-hidden="true">Ctrl K</kbd></div>
              <p class="found" role="status"></p>
            </div>`;

const word = (text: string) => `<span class="word">${text}</span>`;
const top = (name: string, id: string) => `<div class="top"><h2>${name}</h2>${closeButton(id, 'Close')}</div>`;
const closeButton = (id: string, name: string) =>
  `<button type="button" class="close" popovertarget="${id}" popovertargetaction="hide" aria-label="${name}" title="${name}">${ICONS.close}</button>`;

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  find: svg('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
  grid: svg('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>'),
};

/** One word and a picture of our own for each subject. The word is part of the name, so people who speak to their computer can say it. */
const SUBJECTS: Record<string, { short: string; icon: string }> = {
  'Electricity and magnetism': { short: 'Electricity', icon: '<path d="M13.5 3L6 13.5h5L10 21l8-11h-5.2z"/>' },
  'Motion and forces': { short: 'Motion', icon: '<circle cx="15" cy="13" r="5"/><path d="M3 9.5h6M5 13h3M3 16.5h6"/>' },
  'Flight, wind and water': {
    short: 'Flight',
    icon: '<path d="M3 9h11a2.8 2.8 0 1 0-2.8-2.8M3 13h15.5a2.6 2.6 0 1 1-2.6 2.6M3 17h7.5"/>',
  },
  Light: { short: 'Light', icon: '<path d="M12 5l7 13H5zM2.5 13.5l6-1.5M15.6 11.5l6-2M16.2 13l5.6.8"/>' },
  'Waves and signals': { short: 'Waves', icon: '<path d="M2.5 12c2.4-8.5 4.4-8.5 6.4 0s4 8.5 6.3 0 4.1-8.5 6.3 0"/>' },
  'Heat and engines': {
    short: 'Heat',
    icon: '<path d="M12 21c-3.6 0-6-2.3-6-5.6 0-4.4 4.5-6 4-11.9 4.5 2 8 6.3 8 11.5 0 3.7-2.4 6-6 6zM12 21c-1.7 0-2.6-1.3-2.6-2.9 0-2 1.7-2.8 2.3-4.6 1.7 1.2 2.8 2.8 2.8 4.6 0 1.7-.9 2.9-2.5 2.9z"/>',
  },
  'Atoms and chemistry': {
    short: 'Atoms',
    icon: '<ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(35 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-35 12 12)"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  },
  Space: {
    short: 'Space',
    icon: '<circle cx="12" cy="12" r="5"/><path d="M16.5 9.8c3 .3 5 .9 5 1.9 0 1.7-5 3.7-11 4.3-4.5.4-8 0-8-1.2 0-1 2-2.1 4.9-3"/>',
  },
  'Earth and weather': {
    short: 'Earth',
    icon: '<path d="M7 16a4 4 0 0 1-.3-8 5.5 5.5 0 0 1 10.5 1A3.5 3.5 0 0 1 17 16zM8 19.5l-.6 1.5M12 19.5l-.6 1.5M16 19.5l-.6 1.5"/>',
  },
  'The body': {
    short: 'Body',
    icon: '<path d="M12 20C6 15.5 3.5 12.3 3.5 8.9 3.5 6.3 5.5 4.5 7.9 4.5c1.7 0 3.2.9 4.1 2.5.9-1.6 2.4-2.5 4.1-2.5 2.4 0 4.4 1.8 4.4 4.4 0 3.4-2.5 6.6-8.5 11.1z"/>',
  },
};
