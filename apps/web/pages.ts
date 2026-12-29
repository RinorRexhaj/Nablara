import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Lab } from '@nablara/lab/define';
import type { Category } from '@nablara/labs/catalogue';
import type { Plugin, ViteDevServer } from 'vite';
import { type OnSite, onSite } from './on-site.ts';
import { ALL_LABS, addressOf, type Card, CHARGED_PARTICLE, REAL_WORLD } from './src/labs.ts';

const ROOT = import.meta.dirname;

/** The labs as they are now. While you work on them, the next visit to a page shows every change, without a restart. */
async function catalogue(server?: ViteDevServer): Promise<OnSite> {
  if (!server) return onSite();
  const { CATEGORIES, ARCHIVED } = await server.ssrLoadModule('@nablara/labs/catalogue');
  return onSite({ CATEGORIES, ARCHIVED });
}

/** The labs of one subject, as the page of labs and the sidebar show them. */
export interface Subject {
  name: string;
  cards: readonly Card[];
}
/** Every lab on the site by subject. */
export const subjects = async (server?: ViteDevServer): Promise<readonly Subject[]> =>
  subjectsOf((await catalogue(server)).categories);
/** Lab 1 has a package of its own, and stands first. */
export function subjectsOf(categories: readonly Category[]): readonly Subject[] {
  return categories.map(({ name, labs }, i) => ({
    name,
    cards: [
      ...(i === 0 ? [CHARGED_PARTICLE] : []),
      ...labs.map(({ id, name, question, card: [idea, andThen], world }) => ({
        id,
        name,
        question,
        idea,
        andThen,
        place: world.place,
        day: world.day,
      })),
    ],
  }));
}

/** Every page has its words and a picture before any script loads, so it is an HTML file of its own. These are written here. */
export const pagesOf = ({ categories, resting }: OnSite): ReadonlyMap<string, () => string> =>
  new Map([
    ...categories
      .flatMap(({ labs }) => labs)
      .flatMap((lab): [string, () => string][] => [
        [addressOf(lab.id), () => page(lab, 'idea')],
        [addressOf(lab.id) + REAL_WORLD, () => page(lab, 'world')],
      ]),
    ...resting.flatMap((id): [string, () => string][] => [
      [addressOf(id), restingPage],
      [addressOf(id) + REAL_WORLD, restingPage],
    ]),
  ]);
const PAGES = pagesOf(onSite());
/** As if they were files. The build names its output after them. */
export const LAB_PAGES: readonly string[] = [...PAGES.keys()].map((url) => path.join(ROOT, url, 'index.html'));

/** Makes the two pages of every lab in the collection, and those that old links to resting labs lead to. */
export function labPages(): Plugin {
  const pageOf = (id: string) =>
    PAGES.get(`/${path.relative(ROOT, id).replaceAll('\\', '/')}`.replace(/index\.html$/, ''));
  return {
    name: 'nablara-lab-pages',
    enforce: 'pre',
    resolveId: (id) => (id.endsWith('.html') && pageOf(id) ? id : null),
    load: (id) => (id.endsWith('.html') ? pageOf(id)?.() : null),
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = request.url?.split('?')[0] ?? '';
        const html = url.startsWith('/labs/') && pagesOf(await catalogue(server)).get(url)?.();
        if (!html) return next();
        response.setHeader('Content-Type', 'text/html');
        response.end(await server.transformIndexHtml(`${url}index.html`, html));
      });
    },
  };
}

/** For old links to a lab that rests. Search engines leave it out, also when they may list the rest of the site one day. */
function restingPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>This lab is resting | Nablara</title>
    <!-- icon -->
    <link rel="stylesheet" href="/src/labs.css" />
  </head>
  <body>
    <main class="simple">
      <h1>This lab is resting.</h1>
      <p>It may come back.</p>
      <a class="btn main" href="${ALL_LABS}">See all labs</a>
    </main>
  </body>
</html>
`;
}

/** The same frame as the running lab, so nothing moves when it takes over. */
function page(lab: Lab, part: 'idea' | 'world'): string {
  const { title, intro, place, views, pace, again = 'Start' } = lab[part];
  const [halfWidth, halfHeight] = views[0]?.fit ?? [1, 1];
  const still = `/src/stills/${lab.id}${part === 'world' ? '-world' : ''}-start.jpg`;
  const waiting = (words: string, kind = '') =>
    `<span class="btn${kind}"><svg viewBox="0 0 16 16" aria-hidden="true"></svg>${words}</span>`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>${(part === 'world' && place) || lab.name} | Nablara</title>
    <!-- icon -->
    <link rel="stylesheet" href="/src/site.css" />
  </head>
  <body class="platform">
    <a class="skip" href="#main">Skip to the lab</a>
    <!-- sidebar -->
    <main id="main" tabindex="-1">
      <div class="lab loading">
        <!-- parts -->
        <div class="stage" data-ground="${part === 'idea' ? 'bench' : lab.world.day ? 'day' : 'world'}" style="--fit: ${(halfWidth / halfHeight).toFixed(4)}">
          ${existsSync(path.join(ROOT, still)) ? `<img class="still" src="${still}" alt="" fetchpriority="low" />` : ''}
        </div>
        <section class="panel" aria-label="About this lab">
          <!-- question -->
          <h2 class="title">${title}</h2>
          <p>${intro}</p>
        </section>
        <div class="bar">
          <div class="run">
            ${pace ? `${waiting(`<span>${again}<span class="more"> again</span></span>`)}${waiting('Pause', ' play')}${waiting('Step')}` : ''}
            <button type="button" class="btn main" id="reload" hidden>Try again</button>
          </div>
          <p class="now" id="note" role="status"><noscript><span>The lab needs JavaScript, because it works out the physics on your device.</span></noscript></p>
        </div>
      </div>
    </main>
    <script type="module">
      import { open } from '/src/lab.ts';
      open(() => import('@nablara/labs/${lab.id}'));
    </script>
  </body>
</html>
`;
}
