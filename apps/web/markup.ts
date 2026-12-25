import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { ALL_LABS, LABS, type Lab, REAL_WORLD } from './src/labs.ts';

/**
 * Fills in the parts of a page that come from the list of labs, so they are there before any script runs:
 * `<!-- sidebar -->`, `<!-- cards -->`, and on a lab's own pages `<!-- parts -->` and `<!-- question -->`.
 */
export function markup(): Plugin {
  return {
    name: 'nablara-markup',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        const here = path.replace(/index\.html$/, '');
        const lab = here.replace(REAL_WORLD, '');
        return html
          .replace('<!-- sidebar -->', () => sidebar(lab, /<body[^>]*side-open/.test(html)))
          .replace('<!-- parts -->', () => parts(lab, here))
          .replace('<!-- cards -->', () => LABS.map(card).join(''))
          .replace('<!-- question -->', () => `<h1>${LABS.find(({ page }) => page === lab)?.question}</h1>`);
      },
    },
  };
}

/** The same on every page. On small screens the browser's own popover turns it into a menu, which also needs no script. */
function sidebar(here: string, open: boolean): string {
  const link = (page: string, name: string, about: string, mark: string) =>
    `<li><a href="${page}" title="${name}"${page === here ? ' aria-current="page"' : ''}>${words(name, about, mark)}</a></li>`;
  const labs = LABS.map(({ name, idea, page }, i) =>
    page
      ? link(page, name, idea, `${i + 1}`)
      : `<li class="later" title="${name}: not built yet"><span>${words(name, 'Not built yet', `${i + 1}`)}</span></li>`,
  );
  const where = here === ALL_LABS ? 'All labs' : LABS.find(({ page }) => page === here)?.name;
  const fold = open ? 'Show only the numbers of the labs' : 'Show the names of the labs';
  return `
    <header class="topbar">
      <button type="button" class="menu" popovertarget="side">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1.5 4h13M1.5 8h13M1.5 12h13"/></svg>Menu
      </button>
      <a class="wordmark" href="/">Nablara</a>
      <span class="where">${where ?? ''}</span>
    </header>
    <div class="side" id="side" popover>
      <nav aria-label="Nablara">
        <a class="wordmark" href="/" title="Nablara, home"><span class="words">Nablara</span><span class="initial" aria-hidden="true">N</span></a>
        <ul>${link(ALL_LABS, 'All labs', '', GRID)}</ul>
        <h2 class="words" id="subject">Physics</h2>
        <ul aria-labelledby="subject">${labs.join('')}</ul>
      </nav>
      <button type="button" class="btn close" popovertarget="side" popovertargetaction="hide">Close menu</button>
      <button type="button" class="fold" aria-controls="side" aria-expanded="${open}" aria-label="${fold}" title="${fold}">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 2.5h12v11H2zM6 2.5v11"/></svg>
      </button>
    </div>`;
}

const GRID =
  '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z"/></svg>';

function words(name: string, about: string, mark: string): string {
  return `<b class="num" aria-hidden="true">${mark}</b><span class="words"><span class="name">${name}</span>${about && ` <span class="sub">${about}</span>`}</span>`;
}

/** The two tabs of a lab, the same as the running lab draws them. */
function parts(lab: string, here: string): string {
  const tab = (url: string, ground: string, step: number, name: string) =>
    `<a href="${url}" data-ground="${ground}"${url === here ? ' aria-current="page"' : ''}><span class="step">${step}</span><span>${name}</span></a>`;
  return `<nav class="parts" aria-label="Parts of this lab">
    ${tab(lab, 'bench', 1, 'The idea')}${tab(lab + REAL_WORLD, 'world', 2, 'In the real world')}
  </nav>`;
}

/** One lab: its two scenes, its question and what each part is. Only a lab that works is a link. */
function card({ name, question, idea, world, pictures, page }: Lab): string {
  const [ideaPicture, worldPicture] = pictures.map(picture);
  return `
    <li class="card${page ? '' : ' later'}">
      <div class="pair" aria-hidden="true">
        <div data-ground="bench">${ideaPicture}</div>
        <div data-ground="world">${worldPicture}</div>
      </div>
      <p class="card-top"><span>${name}</span> <b>${page ? 'Ready' : 'Not built yet'}</b></p>
      <h2>${page ? `<a href="${page}">${question}</a>` : question}</h2>
      <dl>
        <div><dt>The idea</dt><dd>${idea}</dd></div>
        <div><dt>In the real world</dt><dd>${world}</dd></div>
      </dl>
    </li>`;
}

/** Drawings go into the page itself, because they take their colours from tokens.css. */
function picture(file: string): string {
  return file.endsWith('.svg')
    ? readFileSync(new URL(`src/${file}`, import.meta.url), 'utf8')
    : `<img src="/src/${file}" alt="" />`;
}
