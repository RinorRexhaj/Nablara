import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import site from '../../apps/web/vite.config.ts';

/**
 * Serves the real opening page and the real page of labs, and adds a transition between them. Nothing in apps/web changes:
 * the pages and the opening script are patched on their way to the browser.
 */
const here = (file: string) => `/@fs/${fileURLToPath(new URL(file, import.meta.url)).replaceAll('\\', '/')}`;
const PAGES = ['/index.html', '/labs/index.html'];

/**
 * The lab has the sun in front of Earth on the left, and the opening page has it behind Earth on the right. Here both have the
 * opening page's sun, so that the light stays the same when Earth reaches the card.
 */
const LAB_SUN = ['new Vector3(-6, 2.5, 3)', 'new Vector3(7, 2.2, -3.2)'] as const;
/**
 * Retaken with that sun, the way apps/web/stills.ts takes them. The card's picture is also taken from the opening page's side
 * of Earth: 0.1 radians to the left of the front, which is the middle of its swing, and 0.4 above the equator.
 */
const STILLS = /^\/src\/stills\/(charged-particle-world(?:-start)?\.jpg)/;

/** The part of Vite's server that is used here. This folder installs nothing, so it can't import Vite's own type. */
interface Server {
  middlewares: { use(handle: (request: { url?: string }, response: unknown, next: () => void) => void): void };
}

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
          { tag: 'script', children: readFileSync(new URL('arrive.js', import.meta.url), 'utf8'), injectTo: 'head-prepend' as const },
          { tag: 'link', attrs: { rel: 'stylesheet', href: here('ways.css') }, injectTo: 'head' as const },
          { tag: 'div', attrs: { class: 'proto', role: 'group', 'aria-label': 'Prototype: choose a transition' }, injectTo: 'body' as const },
          { tag: 'script', attrs: { type: 'module', src: here('bar.ts') }, injectTo: 'body' as const },
        ]
      : [],
  configureServer(server: Server) {
    server.middlewares.use((request, _response, next) => {
      const still = request.url?.match(STILLS);
      if (still) request.url = here(`stills/${still[1]}`);
      next();
    });
  },
  transform(code: string, id: string) {
    const file = id.replaceAll('\\', '/');
    if (file.endsWith('labs/charged-particle/src/world/scene.ts')) {
      if (!code.includes(LAB_SUN[0])) throw new Error("The lab's sun has moved: check LAB_SUN");
      return code.replace(...LAB_SUN);
    }
    if (!file.endsWith('apps/web/src/opening.ts')) return;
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
