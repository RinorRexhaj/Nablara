import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { addressOf, catalogue } from './pages.ts';
import { arrive } from './src/arrive.ts';
import { EARTH_IN_PICTURE } from './src/card-picture.ts';
import { ALL_LABS, BUILT, type BuiltLab, CHARGED_PARTICLE, type Lab, NOT_BUILT, REAL_WORLD } from './src/labs.ts';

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
        const labs = (await catalogue(server)).flatMap(({ labs }) => labs);
        const question =
          BUILT.find(({ page }) => page === lab)?.question ?? labs.find((one) => addressOf(one) === lab)?.question;
        return html
          .replace('<!-- sidebar -->', () => sidebar(lab, question, /<body[^>]*side-open/.test(html)))
          .replace('<!-- parts -->', () => parts(lab, here))
          .replace('<!-- labs -->', cards)
          .replace('<!-- arrive -->', arrival)
          .replace('<!-- question -->', () => `<h1>${question}</h1>`);
      },
    },
  };
}

/**
 * The same on every page. On small screens the browser's own popover turns it into a menu, which also needs no script.
 * There a lab's question stands in the top bar. Its page has the same words as a heading, so screen readers skip these.
 */
function sidebar(here: string, question: string | undefined, open: boolean): string {
  const link = (page: string, inside: string, title = '') =>
    `<li><a href="${page}"${page === here ? ' aria-current="page"' : ''}${title && ` title="${title}"`}>${inside}</a></li>`;
  const names = [
    ...BUILT.map(({ name, idea, page }) => link(page, words(name, idea))),
    ...NOT_BUILT.map(({ name }) => `<li class="later"><span>${words(name, 'Not built yet')}</span></li>`),
  ];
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
          <h2 id="subject">Physics</h2>
          <ul aria-labelledby="subject">${names.join('')}</ul>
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
function parts(lab: string, here: string): string {
  const tab = (url: string, ground: string, step: number, name: string) =>
    `<a href="${url}" data-ground="${ground}"${url === here ? ' aria-current="page"' : ''}><span class="step">${step}</span><span>${name}</span></a>`;
  return `<nav class="parts" aria-label="Parts of this lab">
    ${tab(lab, 'bench', 1, 'The idea')}${tab(lab + REAL_WORLD, 'world', 2, 'In the real world')}
  </nav>`;
}

/** Both have to be in the page itself. From a file they come after the page is drawn for the first time, which is too late. */
function arrival(): string {
  return `<style id="may-animate">@view-transition { navigation: auto }</style>
    <script>(${arrive})(${JSON.stringify(CHARGED_PARTICLE.page)}, ${JSON.stringify(EARTH_IN_PICTURE)})</script>`;
}

/** What can be opened comes first and large. The rest is a list of what is coming, and nothing in it is a link. */
function cards(): string {
  return `
      <h2>Ready to try</h2>
      <ul>${BUILT.map(card).join('')}</ul>
      <h2>Not built yet</h2>
      <ul>${NOT_BUILT.map(row).join('')}</ul>`;
}

function card({ name, question, idea, andThen, pictures, page }: BuiltLab): string {
  return `
        <li class="card">
          ${pair(pictures)}
          <div>
            <p class="lab-name">${name}</p>
            <h3><a href="${page}">${question}</a></h3>
            <p>${idea}, then ${andThen}.</p>
            <p class="open" aria-hidden="true">Open the lab →</p>
          </div>
        </li>`;
}

function row({ name, question, pictures }: Lab): string {
  return `
        <li class="row">
          ${pair(pictures)}
          <h3>${question}</h3>
          <p class="lab-name">${name}</p>
        </li>`;
}

/** Every lab has this pair: the drawing on the left, the real place on the right. */
function pair(pictures: Lab['pictures']): string {
  const [idea, world] = pictures.map(picture);
  return `<div class="pair" aria-hidden="true"><div data-ground="bench">${idea}</div><div data-ground="world">${world}</div></div>`;
}

/** Drawings go into the page itself, because they take their colours from tokens.css. */
function picture(file: string): string {
  return file.endsWith('.svg')
    ? readFileSync(new URL(`src/${file}`, import.meta.url), 'utf8')
    : `<img src="/src/${file}" alt="" />`;
}
