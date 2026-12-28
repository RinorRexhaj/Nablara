import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

export { expect, type Page };
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Like Playwright's own test, but any console error or uncaught exception on the page fails it. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

/** Problems a tool can find against WCAG 2.2 AA. It finds only some, so it doesn't replace trying the page. */
export async function accessibilityProblems(page: Page) {
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  return violations.map(({ id, nodes }) => ({ id, where: nodes.map((node) => node.target) }));
}

/** From a large laptop and a tablet down to a 1280 × 1024 screen zoomed to 400%, which WCAG asks for. 640 × 400 is the smallest embed. */
export const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 640, height: 400 },
  { width: 375, height: 812 },
  { width: 320, height: 256 },
];

/** Everything in `mustSee` is on the page, nothing makes the page scroll sideways, and no text is cut off. */
export async function fits(page: Page, mustSee: string[], mayScroll = (page.viewportSize()?.height ?? 0) < 300) {
  for (const selector of mustSee)
    for (const item of await page.locator(selector).all()) {
      if (mayScroll) await item.scrollIntoViewIfNeeded();
      await expect(item, selector).toBeInViewport({ ratio: mayScroll ? 0.9 : 0.99 });
    }
  expect(await cutOff(page)).toEqual({ sideways: 0, cut: [] });
  expect(await accessibilityProblems(page)).toEqual([]);
}
/** How far the page scrolls sideways, and texts that don't fit where they are. */
export const cutOff = (page: Page) =>
  page.evaluate(() => {
    const cut = [...document.querySelectorAll<HTMLElement>('button, .btn, li, h1, h2, p, dd, output, label')]
      .filter((e) => e.checkVisibility() && !e.closest('.sr, .names') && e.clientWidth > 1)
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1);
    return { sideways: document.documentElement.scrollWidth - innerWidth, cut: cut.map((e) => e.textContent) };
  });

/** Holds back every script until the returned function is called. */
export async function holdScripts(page: Page) {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  await page.route(/\.js$/, async (route) => {
    await arrived;
    await route.continue();
  });
  return () => arrive();
}

/** Counts the frames the page asks for. Call it before opening the page. */
export async function countFrames(page: Page) {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    Object.assign(window, { asked: 0 });
    window.requestAnimationFrame = (callback) => {
      (window as unknown as { asked: number }).asked++;
      return ask(callback);
    };
  });
  return () => page.evaluate(() => (window as unknown as { asked: number }).asked);
}

/**
 * Waits until the hills under the northern lights are drawn: only their woods have over a hundred trees in one draw. They come in a frame
 * of their own, and how late depends on the machine. Call it before opening the page, and what it returns once the page is on the ground.
 */
export async function watchForHills(page: Page) {
  await page.addInitScript(() => {
    const { drawElementsInstanced } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (...how) {
      if (how[4] > 100) (this.canvas as HTMLCanvasElement).dataset.hills = 'drawn';
      return drawElementsInstanced.apply(this, how);
    };
  });
  // The view from space has many of something too, on a canvas of its own that is hidden by then.
  return () => expect(page.locator('.scene canvas[data-hills]:visible')).toHaveCount(1, { timeout: 30_000 });
}

/** Makes the browser act as if it had no WebGL, until the returned function is called. Call it before opening the page. */
export async function forbid3D(page: Page) {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    Object.assign(window, { broken: true });
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const off = (window as unknown as { broken: boolean }).broken && args[0] === 'webgl2';
      return off ? null : Reflect.apply(real, this, args);
    } as typeof real;
  });
  return () => page.evaluate(() => Object.assign(window, { broken: false }));
}

/** What the browser tells a page about its way in: whether it animates from the page before. Call it before opening the page. */
export async function watchForAnimation(page: Page) {
  await page.addInitScript(() =>
    addEventListener('pagereveal', ({ viewTransition }) => Object.assign(window, { animated: !!viewTransition })),
  );
  // The browser says so with the first frame, after the address has changed.
  return () => page.evaluate(() => (window as unknown as { animated?: boolean }).animated);
}

/** The screens in playwright.config.ts, from left to right: how many pixels each has for one CSS pixel. */
const SCREENS = [1, 2, 1.25];
/**
 * Moves the window to another screen. Playwright's own way to change the number of pixels doesn't tell the page about it, so
 * this needs `viewport: null`.
 */
export async function moveToScreen(page: Page, pixels: number) {
  const devtools = await page.context().newCDPSession(page);
  const { windowId } = await devtools.send('Browser.getWindowForTarget');
  const left = SCREENS.indexOf(pixels) * 1600 + 50;
  await devtools.send('Browser.setWindowBounds', { windowId, bounds: { left, top: 50 } });
  await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBe(pixels);
}
/** How many pixels a canvas has for each CSS pixel. */
export const sharpness = (canvas: Locator) =>
  canvas.evaluate((canvas: HTMLCanvasElement) => canvas.width / canvas.clientWidth);

/** What the browser does when something else needs the graphics card. */
export const loseGraphicsMemory = (canvas: Locator) =>
  canvas.evaluate((canvas: HTMLCanvasElement) =>
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(),
  );
