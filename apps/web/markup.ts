import type { Plugin } from 'vite';
import { type Subject, subjects } from './pages.ts';
import { arrive } from './src/arrive.ts';
import { EARTH_IN_PICTURE } from './src/card-picture.ts';
import { ALL_LABS, addressOf, type Card, CHARGED_PARTICLE, REAL_WORLD } from './src/labs.ts';

/**
 * Fills in the parts of a page that come from the list of labs, so they are there before any script runs:
 * `<!-- sidebar -->`, `<!-- labs -->`, and on a lab's own pages `<!-- parts -->` and `<!-- question -->`. `<!-- arrive -->`
 * is what the page of labs needs for the way in from the opening page.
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
          .replace('<!-- sidebar -->', () => sidebar(all, lab, question, /<body[^>]*side-open/.test(html)))
          .replace('<!-- parts -->', () => parts(lab, here, card?.day))
          .replace('<!-- labs -->', () => labs(all))
          .replace('<!-- arrive -->', arrival)
          .replace('<!-- question -->', () => `<h1>${question}</h1>`);
      },
    },
  };
}

/** Subjects have names like "Heat and engines", and addresses like "heat-and-engines". */
const anchor = (subject: string): string => subject.toLowerCase().replaceAll(/[^a-z]+/g, '-');

/**
 * The same on every page. On small screens the browser's own popover turns it into a menu, which also needs no script.
 * There a lab's question stands in the top bar. Its page has the same words as a heading, so screen readers skip these.
 * Each subject folds open, and the one with this page's lab is open from the start.
 */
function sidebar(all: readonly Subject[], here: string, question: string | undefined, open: boolean): string {
  const link = (page: string, inside: string, title = '') =>
    `<li><a href="${page}"${page === here ? ' aria-current="page"' : ''}${title && ` title="${title}"`}>${inside}</a></li>`;
  const names = all.map(({ name, cards }) => {
    const isHere = cards.some(({ id }) => addressOf(id) === here);
    const links = cards.map(({ id, name }) => link(addressOf(id), `<span class="name">${name}</span>`));
    return `
          <details${isHere ? ' open' : ''}>
            <summary><span>${name}</span><span class="sub">${cards.length}<span class="sr"> labs</span></span></summary>
            <ul aria-label="${name}">${links.join('')}</ul>
          </details>`;
  });
  const fold = open ? 'Hide the list of labs' : 'Show the list of labs';
  return `
    <header class="topbar">
      <button type="button" class="menu" popovertarget="side">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1.5 4h13M1.5 8h13M1.5 12h13"/></svg><span${question ? ' class="sr"' : ''}>Menu</span>
      </button>
      ${question ? `<p class="question" aria-hidden="true">${question}</p>` : '<a class="wordmark" href="/">Nablara</a>'}
    </header>
    <div class="side" id="side" popover>
      <nav aria-label="Nablara">
        <a class="wordmark" href="/" title="Nablara, home"><span class="words">Nablara</span><span class="initial" aria-hidden="true">N</span></a>
        <ul>${link(ALL_LABS, `${GRID}${words('All labs')}`, 'All labs')}</ul>
        <div class="names-of-labs">
          <h2>Labs by subject</h2>${names.join('')}
        </div>
      </nav>
      <button type="button" class="btn close" popovertarget="side" popovertargetaction="hide">Close menu</button>
      <button type="button" class="fold" aria-controls="side" aria-expanded="${open}" aria-label="${fold}" title="${fold}">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 2.5h12v11H2zM6 2.5v11"/></svg>
      </button>
    </div>`;
}

const GRID =
  '<b class="icon" aria-hidden="true"><svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z"/></svg></b>';

function words(name: string, about?: string): string {
  return `<span class="words"><span class="name">${name}</span>${about ? ` <span class="sub">${about}</span>` : ''}</span>`;
}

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

/** All labs, subject by subject. The links on top are the quick way down a long page. */
function labs(all: readonly Subject[]): string {
  const jumps = all.map(({ name }) => `<li><a href="#${anchor(name)}">${name}</a></li>`);
  const lists = all.map(
    ({ name, cards }) => `
      <h2 id="${anchor(name)}">${name}</h2>
      <ul class="cards" aria-labelledby="${anchor(name)}">${cards.map(card).join('')}</ul>`,
  );
  return `<nav class="jumps" aria-label="Subjects"><ul>${jumps.join('')}</ul></nav>${lists.join('')}`;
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
