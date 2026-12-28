import type { Plugin } from 'vite';
import { type Subject, subjects } from './pages.ts';
import { anchor, field, sidebar } from './sidebar.ts';
import { arrive } from './src/arrive.ts';
import { EARTH_IN_PICTURE } from './src/card-picture.ts';
import { addressOf, type Card, CHARGED_PARTICLE, REAL_WORLD } from './src/labs.ts';

/**
 * Fills in the parts of a page that come from the list of labs, so they are there before any script runs:
 * `<!-- sidebar -->`, `<!-- labs -->`, and on a lab's own pages `<!-- parts -->` and `<!-- question -->`. `<!-- arrive -->`
 * is what the page of labs needs for the way in from the opening page, and `<!-- icon -->` is on every page.
 */
export function markup(): Plugin {
  return {
    name: 'nablara-markup',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { path, server }) {
        const here = path.replace(/index\.html$/, '');
        const lab = here.replace(REAL_WORLD, '');
        const all = await subjects(server);
        const card = all.flatMap(({ cards }) => cards).find(({ id }) => addressOf(id) === lab);
        const question = card?.question;
        return html
          .replace('<!-- icon -->', ICON)
          .replace('<!-- sidebar -->', () => sidebar(all, lab))
          .replace('<!-- parts -->', () => parts(lab, here, card?.day))
          .replace('<!-- labs -->', () => labs(all))
          .replace('<!-- arrive -->', arrival)
          .replace('<!-- question -->', () => `<h1>${question}</h1>`);
      },
    },
  };
}

/** The icon in the browser's tab, and on the home screen of a phone. `icon.ts` makes the pictures from the drawing. */
const ICON = `<link rel="icon" href="/icon-32.png" sizes="32x32" type="image/png" />
    <link rel="icon" href="/icon.svg" sizes="any" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />`;

/** The two tabs of a lab, the same as the running lab draws them. */
function parts(lab: string, here: string, day = false): string {
  const tab = (url: string, ground: string, step: number, name: string) =>
    `<a href="${url}" data-ground="${ground}"${url === here ? ' aria-current="page"' : ''}><span class="step">${step}</span><span>${name}</span></a>`;
  return `<nav class="parts" aria-label="Parts of this lab">
    ${tab(lab, 'bench', 1, 'The idea')}${tab(lab + REAL_WORLD, day ? 'day' : 'world', 2, 'In the real world')}
  </nav>`;
}

/** Both have to be in the page itself. From a file they come after the page is drawn for the first time, which is too late. */
function arrival(): string {
  return `<style id="may-animate">@view-transition { navigation: auto }</style>
    <script>(${arrive})(${JSON.stringify(addressOf(CHARGED_PARTICLE.id))}, ${JSON.stringify(EARTH_IN_PICTURE)})</script>`;
}

/**
 * All labs, subject by subject. The field on top narrows them down (src/page-of-labs.ts). The links are the quick way down a long
 * page on small screens. With more room the strip has the same links, always in view.
 */
function labs(all: readonly Subject[]): string {
  const jumps = all.map(({ name }) => `<li><a href="#${anchor(name)}">${name}</a></li>`);
  const lists = all.map(
    ({ name, cards }) => `
      <h2 id="${anchor(name)}">${name}</h2>
      <ul class="cards" aria-labelledby="${anchor(name)}">${cards.map(card).join('')}</ul>`,
  );
  return `<div class="search with-script">${field('find-field', 'Find a lab', 'Find a lab: magnet, car, sky')}</div>
    <nav class="jumps" aria-label="Subjects"><ul>${jumps.join('')}</ul></nav>${lists.join('')}`;
}

/** The pictures show both parts: the drawing on the left, the real place on the right. Those far down load when they are needed. */
function card({ id, name, question, idea, andThen, day }: Card): string {
  const load = id === CHARGED_PARTICLE.id ? '' : ' loading="lazy"';
  const picture = (part: string, ground: string) =>
    `<div data-ground="${ground}"><img src="/src/stills/${id}-${part}.jpg" alt=""${load} /></div>`;
  return `
        <li class="card" id="${id}">
          <div class="pair" aria-hidden="true">${picture('idea', 'bench')}${picture('world', day ? 'day' : 'world')}</div>
          <div class="about">
            <p class="lab-name">${name}</p>
            <h3><a href="${addressOf(id)}">${question}</a></h3>
            <p>${idea}, then ${andThen}.</p>
          </div>
        </li>`;
}
