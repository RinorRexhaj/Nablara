import { fileURLToPath } from 'node:url';
import site from '../../apps/web/vite.config.ts';

/**
 * Serves the real opening page and the real page of labs, and adds a transition between them. Nothing in apps/web changes:
 * the pages and the opening script are patched on their way to the browser.
 */
const here = (file: string) => `/@fs/${fileURLToPath(new URL(file, import.meta.url)).replaceAll('\\', '/')}`;
const PAGES = ['/index.html', '/labs/index.html'];

/** Runs before the page is drawn: which way are we arriving, and how slowly should it play? */
const early = `{
  const root = document.documentElement, asked = new URLSearchParams(location.search);
  for (const key of ['way', 'slow']) if (asked.has(key)) sessionStorage[key] = asked.get(key);
  root.style.setProperty('--slow', sessionStorage.slow || 1);
  if (sessionStorage.arriving && location.pathname === '/labs/') {
    // The fourth way arrives like the second, only quicker.
    const quick = sessionStorage.arriving === 'all';
    root.dataset.arriving = quick ? 'card' : sessionStorage.arriving;
    root.classList.toggle('quick', quick);
    if (quick) root.style.setProperty('--slow', 0.66 * (sessionStorage.slow || 1));
  }
  sessionStorage.removeItem('arriving');
  addEventListener('pagereveal', async ({ viewTransition }) => {
    await viewTransition?.finished;
    delete root.dataset.arriving;
  });
}`;

const transition = {
  name: 'opening-transition',
  enforce: 'pre' as const,
  transformIndexHtml: (_html: string, { path }: { path: string }) =>
    PAGES.includes(path)
      ? [
          // In the page itself: the browser asks for this rule before it has read the other styles.
          {
            tag: 'style',
            children: '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto } }',
            injectTo: 'head-prepend' as const,
          },
          { tag: 'script', children: early, injectTo: 'head-prepend' as const },
          { tag: 'link', attrs: { rel: 'stylesheet', href: here('ways.css') }, injectTo: 'head' as const },
          { tag: 'div', attrs: { class: 'proto', role: 'group', 'aria-label': 'Prototype: choose a transition' }, injectTo: 'body' as const },
          { tag: 'script', attrs: { type: 'module', src: here('bar.ts') }, injectTo: 'body' as const },
        ]
      : [],
  transform(code: string, id: string) {
    if (!id.replaceAll('\\', '/').endsWith('apps/web/src/opening.ts')) return;
    const start = 'void start();';
    if (!code.includes(start)) throw new Error('opening.ts has changed: find the new place to add the transition');
    return code.replace(
      start,
      `${start}\nvoid import('${here('leave.ts')}').then(({ setUp }) => setUp({ page, picture, narrow, reducedMotion, place, live: () => scene }));`,
    );
  },
};

export default {
  ...site,
  root: fileURLToPath(new URL('../../apps/web', import.meta.url)),
  cacheDir: fileURLToPath(new URL('../../apps/web/node_modules/.vite-opening-transition', import.meta.url)),
  server: { port: 5183, strictPort: true },
  plugins: [...(site.plugins ?? []), transition],
};
