import { LABS, SUBJECT, labUrl } from './labs.ts';

/** The left sidebar: the same on every page. A rail of numbers when closed, a drawer behind a button on small screens. */
const ICON = {
  grid: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z"/></svg>',
  fold: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 2.5h12v11H2zM6 2.5v11"/></svg>',
  menu: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M1.5 4h13M1.5 8h13M1.5 12h13"/></svg>',
};
export function navHtml(o: { here: 'explore' | number; slots?: number }) {
  const item = (l: (typeof LABS)[number]) => `<li><a href="${labUrl(l.id)}" ${o.here === l.id ? 'aria-current="page"' : ''} class="${l.ready ? '' : 'later'}" title="${l.name}">
      <b class="num" aria-hidden="true">${l.id}</b><span class="words"><span class="name">${l.name}</span><span class="sub">${l.ready ? l.world : 'Not built yet'}</span></span></a></li>`;
  const extra = o.slots ? Array.from({ length: 5 }, (_, i) => `<details class="more words"><summary>[SUBJECT ${i + 2}] <span class="sub">9 labs</span></summary><p class="sub">[LAB NAMES]</p></details>`).join('') : '';
  return `<a class="wordmark" href="./open.html" title="Nablara opening page"><span class="words">Nablara</span><span class="initial" aria-hidden="true">N</span></a>
    <ul><li><a href="./explore.html" ${o.here === 'explore' ? 'aria-current="page"' : ''} title="Explore all labs"><b class="num">${ICON.grid}</b><span class="words"><span class="name">Explore all labs</span></span></a></li></ul>
    <h2 class="words" id="subject">${SUBJECT}</h2><ul aria-label="${SUBJECT} labs">${LABS.map(item).join('')}</ul>${extra}`;
}

const remember = { get: () => { try { return localStorage.getItem('side'); } catch { return null; } }, set: (v: string) => { try { localStorage.setItem('side', v); } catch { /* private window: just forget */ } } };
export function mountShell(o: { here: 'explore' | number; startOpen: boolean; slots?: number }) {
  const app = document.getElementById('app')!, side = document.getElementById('side')!, top = document.getElementById('topbar')!;
  side.innerHTML = `<nav aria-label="Nablara">${navHtml(o)}</nav><button type="button" class="fold">${ICON.fold}<span class="words">Close sidebar</span></button>`;
  const fold = side.querySelector<HTMLButtonElement>('.fold')!;
  const set = (open: boolean) => { app.dataset.side = open ? 'open' : 'rail'; fold.setAttribute('aria-expanded', String(open)); fold.title = open ? 'Close sidebar' : 'Open sidebar'; fold.setAttribute('aria-label', fold.title); };
  const saved = new URLSearchParams(location.search).get('side') ?? remember.get(); set(saved ? saved === 'open' : o.startOpen);
  fold.addEventListener('click', () => { const open = app.dataset.side !== 'open'; set(open); remember.set(open ? 'open' : 'rail'); });
  // small screens: a top bar, and the same links in a drawer. <dialog> traps focus and closes on Escape by itself.
  top.innerHTML = `<button type="button" class="menu" aria-haspopup="dialog">${ICON.menu}<span>Menu</span></button><a class="wordmark" href="./open.html">Nablara</a><span class="where"></span>`;
  const drawer = document.createElement('dialog'); drawer.className = 'drawer'; drawer.setAttribute('aria-label', 'Menu');
  drawer.innerHTML = `<button type="button" class="btn close">Close menu</button><nav aria-label="Nablara">${navHtml(o)}</nav>`; document.body.append(drawer);
  top.querySelector('.menu')!.addEventListener('click', () => drawer.showModal());
  drawer.addEventListener('click', e => { if (e.target === drawer || (e.target as Element).closest('.close')) drawer.close(); });
}
