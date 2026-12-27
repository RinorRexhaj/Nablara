import { readFileSync } from 'node:fs';
import { EARTH_IN_PICTURE } from '../src/card-picture.ts';
import { button, expect, type Page, test, watchForAnimation } from './setup.ts';

/** The way from the opening page to the page of labs: src/leave.ts, then src/arrive.ts. */

/** The page's own clock, so that how busy this machine is decides nothing. */
test.beforeEach(({ page }) => page.clock.install());

/** On narrow pages the picture takes the whole screen first. */
const SCREENS = [
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
];
const explore = (page: Page) => page.getByRole('link', { name: 'Explore the labs' });
/** Presses it and stops the clock while the next page loads, because the movement only plays if that is quick. */
async function pressExplore(page: Page, press = () => explore(page).click()) {
  // On a busy machine that second can be over before the clock is asked to stop. It stands still from then on, so the next try fits.
  await expect(async () => {
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  }).toPass();
  await press();
  await expect(page.locator('.opening')).toHaveClass(/leaving/);
}
/** The same, and lets the movement play. */
async function leave(page: Page) {
  await pressExplore(page);
  await page.clock.resume();
}
/** The scene first works out some seconds of flight, which takes a while on a busy machine. */
const ready = (page: Page, name: 'Play' | 'Pause') => expect(button(page, name)).toBeVisible({ timeout: 20_000 });
const running = (page: Page) => ready(page, 'Pause');
const scene = (page: Page) =>
  page.locator('.picture canvas').screenshot({ style: readFileSync('tests/only-the-scene.css', 'utf8') });

/** Stops the browser's animation between the pages as soon as it starts, and leaves it there. */
async function holdTheAnimation(page: Page) {
  await page.addInitScript(() =>
    addEventListener('pagereveal', async ({ viewTransition }) => {
      if (!viewTransition) return;
      Object.assign(window, { earth: sessionStorage.getItem('earth') }); // the page throws it away
      await viewTransition.ready;
      for (const animation of document.getAnimations()) animation.pause();
      document.documentElement.classList.add('held');
    }),
  );
  return () => expect(page.locator('html.held')).toBeAttached({ timeout: 20_000 });
}
const goTo = (page: Page, moment: 'start' | 'end') =>
  page.evaluate((moment) => {
    for (const animation of document.getAnimations())
      animation.currentTime = moment === 'start' ? 0 : Number(animation.effect?.getComputedTiming().endTime) - 0.01;
  }, moment);

/** Pauses the scene before its first frame, so that every run shows the same moment. */
const pauseAtOnce = (page: Page) =>
  page.addInitScript(() =>
    new MutationObserver((_, observer) => {
      const play = document.querySelector<HTMLElement>('#play');
      if (play?.dataset.icon !== 'pause') return;
      observer.disconnect();
      play.click();
    }).observe(document, { subtree: true, childList: true }),
  );

/** A visitor who stops the next page from loading stays on this one. */
const stopTheNextPage = (page: Page) => page.route('**/labs/', (route) => route.fulfill({ status: 204 }));
/** What the browser tells a page that it kept, when the visitor comes back to it. */
const comeBack = (page: Page) =>
  page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

for (const viewport of SCREENS)
  test(`Earth becomes the one on the card, at ${viewport.width} × ${viewport.height}`, async ({ page, context }) => {
    const held = await holdTheAnimation(page);
    await page.setViewportSize(viewport);
    await page.goto('/');
    await running(page);
    await leave(page);
    await held();
    expect(new URL(page.url()).pathname).toBe('/labs/');

    /** Where Earth is on the page: first where the opening page had it, then on the card. */
    const places = await page
      .locator('#charged-particle [data-ground="world"] img')
      .evaluate(async (img: HTMLImageElement, earth) => {
        await img.decode(); // it may still be loading, and would be an empty square in the photographs
        const { x, y, width, height } = img.getBoundingClientRect();
        const size = Math.max(width, height);
        const onCard = {
          x: x + width / 2 + (earth.x - 0.5) * size,
          y: y + height / 2 + (earth.y - 0.5) * size,
          radius: earth.radius * size,
        };
        const before = JSON.parse((window as unknown as { earth: string }).earth);
        const { left, top } = before.picture;
        return { start: { x: before.x + left, y: before.y + top, radius: before.radius }, end: onCard };
      }, EARTH_IN_PICTURE);

    // Photograph each Earth without the other. The page can't answer Playwright's own screenshots while it is held.
    const devtools = await context.newCDPSession(page);
    const only = async (shown: string, hidden: string, place: Square) => {
      const style = `html::view-transition-${shown}(picture) { opacity: 1 !important }
        html::view-transition-${hidden}(picture) { opacity: 0 !important }`;
      const tag = await page.addStyleTag({ content: style });
      const { data } = await devtools.send('Page.captureScreenshot', { format: 'png', clip: { ...place, scale: 1 } });
      await tag.evaluate((element: Element) => element.remove());
      return data;
    };

    // Lay them on each other, a few pixels apart each time. They have to fit best, and well, where they are.
    const blank = await context.newPage();
    for (const moment of ['start', 'end'] as const) {
      await goTo(page, moment);
      const earth = places[moment];
      const half = Math.ceil(earth.radius) + 6;
      const place = { x: Math.round(earth.x) - half, y: Math.round(earth.y) - half, width: 2 * half, height: 2 * half };
      const pictures = [await only('old', 'new', place), await only('new', 'old', place)];
      const fit = await blank.evaluate(layOnEachOther, { pictures, radius: Math.floor(earth.radius * 0.8) });
      // The browser photographs the card at its small size, on whole pixels, and blows that up for the start. Nobody sees it
      // yet: it fades in once Earth is nearly there. One pixel of the card covers about four then, and half of one may be off.
      const allowed = Math.max(1.5, earth.radius / places.end.radius / 2);
      const between = Math.hypot(fit?.right ?? 99, fit?.down ?? 99);
      expect(between, `pixels between the two, ${moment}`).toBeLessThanOrEqual(allowed);
      expect(fit?.difference, `average difference in colour, out of 255, ${moment}`).toBeLessThan(12);
    }
  });

type Square = { x: number; y: number; width: number; height: number };
/** How far to move the first picture so that its middle looks most like that of the second, and how alike they are then. */
async function layOnEachOther({ pictures, radius }: { pictures: string[]; radius: number }) {
  const [moving = [], card = []] = await Promise.all(
    pictures.map(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const paper = new OffscreenCanvas(image.width, image.height).getContext('2d');
      paper?.drawImage(image, 0, 0);
      return paper?.getImageData(0, 0, image.width, image.height).data;
    }),
  );
  const width = Math.round(Math.sqrt(moving.length / 4));
  const middle = width / 2;
  const difference = (right: number, down: number) => {
    let [sum, count] = [0, 0];
    for (let v = -radius; v <= radius; v++)
      for (let h = -radius; h <= radius; h++) {
        if (h * h + v * v > radius * radius) continue;
        for (let colour = 0; colour < 3; colour++) {
          const a = moving[((middle + v + down) * width + middle + h + right) * 4 + colour] ?? 0;
          const b = card[((middle + v) * width + middle + h) * 4 + colour] ?? 0;
          sum += Math.abs(a - b);
          count++;
        }
      }
    return sum / count;
  };
  const shifts = [-3, -2, -1, 0, 1, 2, 3];
  const tried = shifts.flatMap((right) => shifts.map((down) => ({ right, down, difference: difference(right, down) })));
  return tried.sort((a, b) => a.difference - b.difference)[0];
}

/** Opens the page paused at its first moment and presses "Explore the labs". From then on only the test moves the clock. */
async function openAndPress(page: Page) {
  await pauseAtOnce(page);
  await stopTheNextPage(page);
  await page.goto('/');
  await ready(page, 'Play');
  await pressExplore(page, () => explore(page).press('Enter'));
}

for (const viewport of SCREENS)
  test(`Earth stays where it is until only Earth is left, at ${viewport.width} × ${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      // On the narrow page the picture gets the room that the words leave, and each system has its own font.
      const rows = new CSSStyleSheet();
      rows.replaceSync('.opening { grid-template-rows: 38px 284px 301px 68px 121px }');
      document.adoptedStyleSheets = [rows];
      // The knob of the line is on the middle of Earth.
      addEventListener('keydown', () => {
        const { x, y, width, height } = document.querySelector('#line i')?.getBoundingClientRect() ?? new DOMRect();
        Object.assign(window, { knob: { x: x + width / 2, y: y + height / 2 } });
      });
    });
    await openAndPress(page);
    await page.clock.runFor(1000);
    await expect(page.locator('.opening')).toHaveClass(/swept/);
    await page.waitForFunction(() => sessionStorage.length > 0);
    const { before, after } = await page.evaluate(() => {
      const { x, y, picture } = JSON.parse(sessionStorage.getItem('earth') ?? '');
      const { knob } = window as unknown as { knob: { x: number; y: number } };
      return { before: knob, after: { x: x + picture.left, y: y + picture.top } };
    });
    expect(Math.hypot(after.x - before.x, after.y - before.y), 'pixels that Earth has moved').toBeLessThan(0.5);
    // No line of the magnet, no particle, no arrow, and no dark lines where they were in front of the lights.
    await expect(page.locator('.picture canvas')).toHaveScreenshot(`only-earth-${viewport.width}.png`, {
      stylePath: 'tests/only-the-scene.css',
    });

    // The next page was stopped, so this one comes back, with the keyboard where it was.
    await page.clock.runFor(3000);
    await expect(page.locator('.opening')).not.toHaveClass(/leaving|swept/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(explore(page)).toBeFocused();
  });

for (const [slow, address] of [
  ['the next page', '**/labs/'],
  ["the card's picture", /charged-particle-world-(?!start)[^/]*\.jpg$/],
] as const)
  test(`while ${slow} is slow to come the opening page stays as it is, and then the other simply opens`, async ({
    page,
  }) => {
    let send = () => {};
    const sent = new Promise<void>((resolve) => {
      send = resolve;
    });
    await page.route(address, async (route) => {
      await sent;
      await route.continue();
    });
    const animated = await watchForAnimation(page);
    // The browser answers no questions while a page is on its way, so this one writes down whether it ever took its words away.
    await page.addInitScript(() =>
      new MutationObserver(() => {
        if (document.querySelector('.leaving')) sessionStorage.setItem('left', 'too early');
      }).observe(document, { subtree: true, attributeFilter: ['class'] }),
    );
    await pauseAtOnce(page); // drawing without a graphics card can keep the browser too busy to change pages
    await page.goto('/');
    await ready(page, 'Play');
    const opened = page.waitForRequest((request) => request.isNavigationRequest() && request.url().endsWith('/labs/'));
    await explore(page).click();
    await opened;
    send();
    await expect(page).toHaveURL('/labs/');
    await expect.poll(animated).toBe(false);
    expect(await page.evaluate(() => sessionStorage.getItem('left'))).toBeNull();
  });

test('on phones the name changes colour where the line is', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openAndPress(page);
  await page.clock.runFor(240);
  const [line, change] = await page.evaluate(() => {
    const { style } = document.querySelector<HTMLElement>('.opening') ?? document.body;
    const name = document.querySelector('.wordmark')?.getBoundingClientRect().left ?? 0;
    const at = (property: string) => Number.parseFloat(style.getPropertyValue(property));
    return [(at('--split') / 100) * innerWidth, name + at('--passed')];
  });
  expect(Math.abs(change - line)).toBeLessThan(1);
});

test('a key goes straight to the page of labs, from either half of the way', async ({ page }) => {
  const held = await holdTheAnimation(page);
  await page.goto('/');
  await running(page);
  await pressExplore(page, () => explore(page).press('Enter'));
  await page.clock.runFor(100);
  await expect(page.locator('.opening')).not.toHaveClass(/swept/);
  await page.keyboard.press('Escape');
  await page.clock.runFor(100);
  await held();
  await expect(page.locator('html')).toHaveAttribute('data-arriving');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

for (const viewport of SCREENS)
  test(`coming back finds the opening page as it was, at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await stopTheNextPage(page);
    await page.setViewportSize(viewport);
    await page.goto('/');
    await running(page);
    await button(page, 'Pause').click();
    await expect(page.locator('.picture canvas')).toHaveCSS('opacity', '1'); // it fades in, also while paused
    const before = await scene(page);
    const heading = page.getByRole('heading', { level: 1 });
    await leave(page);
    await expect(page.locator('.opening')).toHaveClass(/swept/);
    await expect(heading).toBeHidden();
    await page.waitForFunction(() => sessionStorage.length > 0);
    await comeBack(page);
    await expect(page.locator('.opening')).not.toHaveClass(/leaving|swept/);
    await expect(heading).toBeVisible();
    await expect(heading.locator('..')).toHaveCSS('opacity', '1');
    await expect(explore(page)).toBeFocused();
    await expect.poll(async () => before.equals(await scene(page))).toBe(true);
    await leave(page);
    await expect(page.locator('.opening')).toHaveClass(/swept/);
  });

test("the browser's Back button returns to the opening page, and no other link animates", async ({ page }) => {
  const animated = await watchForAnimation(page);
  await page.goto('/');
  await running(page);
  await leave(page);
  await expect(page).toHaveURL('/labs/');
  await expect.poll(animated).toBe(true);
  await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
  await page.goBack();
  await running(page);
  await expect(explore(page)).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL('/labs/');
  await expect(page.locator('html')).not.toHaveAttribute('data-arriving');

  await page.getByRole('link', { name: 'All labs' }).click();
  await expect.poll(animated).toBe(false);
});

test('into a new tab, it is an ordinary link', async ({ page, context }) => {
  await page.goto('/');
  await running(page);
  const opened = context.waitForEvent('page');
  await explore(page).click({ modifiers: ['ControlOrMeta'] });
  await expect(await opened).toHaveURL('/labs/');
  await expect(page.locator('.opening')).not.toHaveClass(/leaving/);
});

test.describe('for people who turn motion off', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the next page simply opens', async ({ page }) => {
    const animated = await watchForAnimation(page);
    await page.goto('/');
    await expect(button(page, 'Play')).toBeVisible();
    await explore(page).click();
    await expect(page).toHaveURL('/labs/');
    await expect.poll(animated).toBe(false);
  });
});
