import { readFileSync } from 'node:fs';
import { EARTH_IN_PICTURE } from '../src/card-picture.ts';
import { button, expect, type Page, test } from './setup.ts';

/** The way from the opening page to the page of labs: src/leave.ts, then src/arrive.ts. */

/** On narrow pages the picture takes the whole screen first. */
const SCREENS = [
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
];
const explore = (page: Page) => page.getByRole('link', { name: 'Explore the labs' });
const running = (page: Page) => expect(button(page, 'Pause')).toBeVisible();
const scene = (page: Page) =>
  page.locator('.picture canvas').screenshot({ style: readFileSync('tests/only-the-scene.css', 'utf8') });

/** Stops the browser's animation between the pages at its last moment, and leaves it there. */
async function holdAtTheEnd(page: Page) {
  await page.addInitScript(() =>
    addEventListener('pagereveal', async ({ viewTransition }) => {
      if (!viewTransition) return;
      await viewTransition.ready;
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = Number(animation.effect?.getComputedTiming().endTime) - 0.01;
      }
      document.documentElement.classList.add('held');
    }),
  );
  return () => expect(page.locator('html.held')).toBeAttached({ timeout: 20_000 });
}

/** A visitor who stops the next page from loading stays on this one. */
const stopTheNextPage = (page: Page) => page.route('**/labs/', (route) => route.fulfill({ status: 204 }));
/** What the browser tells a page that it kept, when the visitor comes back to it. */
const comeBack = (page: Page) =>
  page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

for (const viewport of SCREENS)
  test(`Earth becomes the one on the card, at ${viewport.width} × ${viewport.height}`, async ({ page, context }) => {
    const held = await holdAtTheEnd(page);
    await page.setViewportSize(viewport);
    await page.goto('/');
    await running(page);
    await explore(page).click();
    await held();
    expect(new URL(page.url()).pathname).toBe('/labs/');

    // Photograph each Earth without the other. The page can't answer Playwright's own screenshots while it is held.
    const place = await page.locator('.card [data-ground="world"] img').evaluate((img) => {
      const { x, y, width, height } = img.getBoundingClientRect();
      return { x, y, width, height, scale: 1 };
    });
    const devtools = await context.newCDPSession(page);
    const only = async (shown: string, hidden: string) => {
      const style = `html::view-transition-${shown}(picture) { opacity: 1 !important }
        html::view-transition-${hidden}(picture) { opacity: 0 !important }`;
      const tag = await page.addStyleTag({ content: style });
      const { data } = await devtools.send('Page.captureScreenshot', { format: 'png', clip: place });
      await tag.evaluate((element: Element) => element.remove());
      return data;
    };
    const pictures = [await only('old', 'new'), await only('new', 'old')];

    // Lay them on each other, a few pixels apart each time. They have to fit best, and well, where they are.
    const blank = await context.newPage();
    const fit = await blank.evaluate(
      async ({ pictures, place, earth }) => {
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
        const size = Math.max(place.width, place.height);
        const x = Math.round(place.width / 2 + (earth.x - 0.5) * size);
        const y = Math.round(place.height / 2 + (earth.y - 0.5) * size);
        const radius = Math.floor(earth.radius * size * 0.8); // without the lights, which are not the same
        const width = Math.round(Math.sqrt((moving.length / 4) * (place.width / place.height)));
        const difference = (right: number, down: number) => {
          let [sum, count] = [0, 0];
          for (let v = -radius; v <= radius; v++)
            for (let h = -radius; h <= radius; h++) {
              if (h * h + v * v > radius * radius) continue;
              for (let colour = 0; colour < 3; colour++) {
                const a = moving[((y + v + down) * width + x + h + right) * 4 + colour] ?? 0;
                const b = card[((y + v) * width + x + h) * 4 + colour] ?? 0;
                sum += Math.abs(a - b);
                count++;
              }
            }
          return sum / count;
        };
        const shifts = [-3, -2, -1, 0, 1, 2, 3];
        const tried = shifts.flatMap((right) =>
          shifts.map((down) => ({ right, down, difference: difference(right, down) })),
        );
        return tried.sort((a, b) => a.difference - b.difference)[0];
      },
      { pictures, place, earth: EARTH_IN_PICTURE },
    );
    expect(Math.hypot(fit?.right ?? 9, fit?.down ?? 9), 'pixels between the two').toBeLessThanOrEqual(1.5);
    expect(fit?.difference, 'average difference in colour, out of 255').toBeLessThan(12);
  });

test('a key goes straight to the page of labs, from either half of the way', async ({ page }) => {
  const held = await holdAtTheEnd(page);
  await page.clock.install();
  await page.goto('/');
  await running(page);
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await explore(page).focus();
  await page.keyboard.press('Enter');
  await page.clock.runFor(100);
  await expect(page.locator('.opening')).toHaveClass(/leaving/);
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
    const before = await scene(page);
    const heading = page.getByRole('heading', { level: 1 });
    await explore(page).click();
    await expect(page.locator('.opening')).toHaveClass(/swept/);
    await expect(heading).toBeHidden();
    await page.waitForFunction(() => sessionStorage.length > 0);
    await comeBack(page);
    await expect(page.locator('.opening')).not.toHaveClass(/leaving|swept/);
    await expect(heading).toBeVisible();
    await expect(heading.locator('..')).toHaveCSS('opacity', '1');
    await expect.poll(async () => before.equals(await scene(page))).toBe(true);
    await explore(page).click();
    await expect(page.locator('.opening')).toHaveClass(/swept/);
  });

test("the browser's Back button returns to the opening page", async ({ page }) => {
  await page.goto('/');
  await running(page);
  await explore(page).click();
  await expect(page).toHaveURL('/labs/');
  await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
  await page.goBack();
  await running(page);
  await expect(explore(page)).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL('/labs/');
  await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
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
    await page.addInitScript(() =>
      addEventListener('pagereveal', ({ viewTransition }) => Object.assign(window, { animated: !!viewTransition })),
    );
    await page.goto('/');
    await expect(button(page, 'Play')).toBeVisible();
    await explore(page).click();
    await expect(page).toHaveURL('/labs/');
    const animated = () => page.evaluate(() => (window as unknown as { animated?: boolean }).animated);
    await expect.poll(animated).toBe(false); // the browser says so with the first frame, after the address has changed
  });
});
