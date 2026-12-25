import type { Plugin } from 'vite';
import { LABS } from './src/labs.ts';

/**
 * Writes the same sidebar into every page that has `<!-- sidebar -->`, so it is there before any script runs. On small
 * screens the browser's own popover turns it into a menu, which also needs no script.
 */
export function sidebar(): Plugin {
  return {
    name: 'nablara-sidebar',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, { path }) => html.replace('<!-- sidebar -->', () => markup(path.replace(/index\.html$/, ''))),
    },
  };
}

function markup(here: string): string {
  const current = LABS.find(({ page }) => page === here);
  const items = LABS.map(({ name, about, page }, i) => {
    const inside = `<b class="num" aria-hidden="true">${i + 1}</b><span class="words"><span class="name">${name}</span> <span class="sub">${about}</span></span>`;
    return page
      ? `<li><a href="${page}" title="${name}"${page === here ? ' aria-current="page"' : ''}>${inside}</a></li>`
      : `<li class="later" title="${name}: not built yet"><span>${inside}</span></li>`;
  });
  return `
    <header class="topbar">
      <button type="button" class="menu" popovertarget="side">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1.5 4h13M1.5 8h13M1.5 12h13"/></svg>Menu
      </button>
      <a class="wordmark" href="/">Nablara</a>
      <span class="where">${current?.name ?? ''}</span>
    </header>
    <div class="side" id="side" popover>
      <nav aria-label="Nablara">
        <a class="wordmark" href="/" title="Nablara, home"><span class="words">Nablara</span><span class="initial" aria-hidden="true">N</span></a>
        <h2 class="words" id="subject">Physics</h2>
        <ul aria-labelledby="subject">${items.join('')}</ul>
      </nav>
      <button type="button" class="btn close" popovertarget="side" popovertargetaction="hide">Close menu</button>
      <button type="button" class="fold" aria-controls="side" aria-expanded="false" aria-label="Show the names of the labs" title="Show the names of the labs">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 2.5h12v11H2zM6 2.5v11"/></svg>
      </button>
    </div>`;
}
