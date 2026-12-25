import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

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

/** From a large laptop down to a 1280 × 1024 screen zoomed to 400%, which WCAG asks for. 640 × 400 is the smallest embed. */
export const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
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
  const problems = await page.evaluate(() => {
    const cut = [...document.querySelectorAll<HTMLElement>('button, .btn, li, h1, h2, p, dd, output, label')]
      .filter((e) => e.checkVisibility() && !e.closest('.sr, .words, .names') && e.clientWidth > 1)
      .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1);
    return { sideways: document.documentElement.scrollWidth - innerWidth, cut: cut.map((e) => e.textContent) };
  });
  expect(problems).toEqual({ sideways: 0, cut: [] });
  expect(await accessibilityProblems(page)).toEqual([]);
}
