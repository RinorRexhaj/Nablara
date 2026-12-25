import { accessibilityProblems, expect, type Page, test } from './setup.ts';

const LAB = '/labs/charged-particle/';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const slider = (page: Page, name: string) => page.getByRole('slider', { name });
const now = (page: Page) => page.locator('.now');

/**
 * Opens the lab, paused at the start, so that every press of Step reaches the same moment on any machine. The first flight
 * lasts as long as this machine takes to press Pause, so a second one of a fixed length replaces it as "the path before".
 */
async function openPaused(page: Page) {
  await page.goto(LAB);
  await button(page, 'Launch a particle').click();
  await button(page, 'Pause').click();
  await slider(page, 'Aim').fill('40');
  await step(page, 10);
  await slider(page, 'Aim').fill('65');
}
async function step(page: Page, times: number) {
  for (let i = 0; i < times; i++) await button(page, 'Step').click();
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the question, the button and the names of the labs are already there', async ({ page }) => {
    await page.goto(LAB);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('northern lights');
    await expect(button(page, 'Launch a particle')).toBeVisible();
    await expect(page.locator('noscript p')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Charged particle' })).toHaveAttribute('aria-current', 'page');
  });
});

test('pressing the button before the script has arrived still starts the lab', async ({ page }) => {
  let arrive = () => {};
  const pressed = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  await page.route(/\.js$/, async (route) => {
    await pressed;
    await route.continue();
  });
  await page.goto(LAB, { waitUntil: 'commit' });
  await button(page, 'Launch a particle').click();
  arrive();
  await expect(slider(page, 'Aim')).toBeFocused();
});

test('if the lab cannot be downloaded, it says so', async ({ page, errors }) => {
  await page.route(/\/src-.*\.js$/, (route) => route.abort());
  await page.goto(LAB);
  await button(page, 'Launch a particle').click();
  await expect(page.getByText('The lab didn’t load.')).toBeVisible();
  expect(errors.splice(0).join()).toContain('ERR_FAILED'); // the browser's own message, and proof that this check sees errors
});

test('from the home page to all three goals, with the keyboard only', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveTitle('Charged particle | Nablara');
  await button(page, 'Launch a particle').focus();
  await page.keyboard.press('Enter');
  await expect(slider(page, 'Aim')).toBeFocused();

  await page.keyboard.press('Home');
  await expect(now(page)).toHaveText('It flies straight. Moving along the lines, it feels no push at all.');
  await expect(now(page)).toHaveText('Dead straight. Along the lines there is no push.', { timeout: 15_000 });
  await page.keyboard.press('End');
  await expect(now(page)).toHaveText('Round and round. It never gets anywhere.', { timeout: 15_000 });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Tab');
  await expect(slider(page, 'Magnet strength')).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await expect(slider(page, 'Speed')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(now(page)).toHaveText('Strong magnet, slow particle: a tight spiral.', { timeout: 15_000 });

  await expect(page.getByText('(done)')).toHaveCount(4); // three goals and the tab
  await expect(page.getByText('That part isn’t built yet.')).toBeInViewport();
});

test('pause and step say where both arrows point, as seen from here', async ({ page }) => {
  await openPaused(page);
  await step(page, 10);
  await expect(button(page, 'Play')).toBeVisible();
  const from3D = await now(page).textContent();
  expect(from3D).toMatch(/^It is moving .+, 65° off the lines\. The push points .+\.$/);
  await button(page, 'Along the lines').click();
  await expect(button(page, 'Along the lines')).toHaveAttribute('aria-pressed', 'true');
  await expect(now(page)).not.toHaveText(from3D ?? '');
  await page.getByText('− Negative').click();
  await expect(page.getByRole('radio', { name: '− Negative' })).toBeChecked();
  await expect(button(page, 'Play')).toBeVisible(); // changing something doesn't start it again
});

test('after changing the charge, the key shows the old path in the old colour', async ({ page }) => {
  await openPaused(page);
  await step(page, 20);
  await page.getByText('− Negative').click();
  const colour = (name: string) =>
    page
      .locator('.key li', { hasText: name })
      .locator('path')
      .evaluate((line) => getComputedStyle(line).stroke);
  expect(await colour('The path before')).not.toBe(await colour('Its path'));
});

test('nothing is drawn while paused', async ({ page }) => {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    Object.assign(window, { asked: 0 });
    window.requestAnimationFrame = (callback) => {
      (window as unknown as { asked: number }).asked++;
      return ask(callback);
    };
  });
  const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
  await openPaused(page);
  await step(page, 1);
  await page.waitForTimeout(200);
  const before = await asked();
  await page.waitForTimeout(500);
  expect(await asked()).toBe(before);
  await button(page, 'Play').click();
  await expect.poll(asked).toBeGreaterThan(before + 3);
});

test.describe('the picture', () => {
  for (const [view, name] of [
    ['3D', '3d'],
    ['From the side', 'side'],
    ['Along the lines', 'along'],
  ] as const)
    test(`looks right: ${view}`, async ({ page }) => {
      await openPaused(page);
      await button(page, view).click();
      await step(page, 40);
      await expect(page.locator('.scene canvas')).toHaveScreenshot(`charged-particle-${name}.png`, {
        stylePath: 'tests/only-the-scene.css', // words are drawn with each system's own font
      });
    });

  test('a flat view is true to scale: the circle on screen has the exact radius, within a pixel', async ({ page }) => {
    await openPaused(page);
    await button(page, 'Along the lines').click();
    await slider(page, 'Aim').fill('90');
    await step(page, 14); // just over one turn
    await page.getByText('− Negative').click(); // keeps the finished circle, as the thin line of "the path before"
    const picture = await page.locator('.scene canvas').screenshot({ style: '.key, .names { display: none }' });
    const { left, right, height } = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const { width, height } = image;
      const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
      pen?.drawImage(image, 0, 0);
      // One row of pixels through the middle of the circle, which is 0.06 m above the middle of this view.
      const row = pen?.getImageData(0, Math.round(height / 2 - (0.06 * height) / 2 / 0.76), width, 1).data ?? [];
      /** Where the line crosses the row, to a fraction of a pixel: the average place of its pink. */
      const crossing = (from: number, to: number) => {
        let sum = 0;
        let weight = 0;
        for (let x = from; x < to; x++) {
          const pink = Math.max(0, (row[x * 4] ?? 0) - (row[x * 4 + 1] ?? 0));
          sum += pink * (x + 0.5);
          weight += pink;
        }
        return sum / weight;
      };
      const arrow = 25; // the push arrow crosses the middle of the row
      return { left: crossing(0, width / 2 - arrow), right: crossing(width / 2 + arrow, width), height };
    }, picture.toString('base64'));
    const radius = 1e4 / (9.5788e7 * 1e-3); // m: speed / (charge-to-mass × field)
    const pixelsPerMetre = height / 2 / 0.76; // this view fits 0.76 m from the middle to the top
    expect(Math.abs((right - left) / 2 - radius * pixelsPerMetre)).toBeLessThan(0.5); // so the width is within a pixel
  });
});

test.describe('when 3D fails', () => {
  test('without WebGL it says what to do, and trying again works', async ({ page }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      Object.assign(window, { broken: true });
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        const off = (window as unknown as { broken: boolean }).broken && args[0] === 'webgl2';
        return off ? null : Reflect.apply(real, this, args);
      } as typeof real;
    });
    await page.goto(LAB);
    await button(page, 'Launch a particle').click();
    await expect(page.getByRole('alert')).toContainText('This browser can’t show the 3D scene');
    await expect(page.getByText('What you would see')).toBeVisible();
    await expect(button(page, 'Try again')).toBeFocused();
    expect(await accessibilityProblems(page)).toEqual([]);
    await page.evaluate(() => Object.assign(window, { broken: false }));
    await button(page, 'Try again').click();
    await expect(page.locator('.scene canvas')).toBeVisible();
    await expect(slider(page, 'Aim')).toBeFocused();
  });

  test('when the browser takes the graphics memory, it starts again with the same settings', async ({ page }) => {
    await openPaused(page);
    await slider(page, 'Aim').fill('40');
    await page
      .locator('.scene canvas')
      .evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(),
      );
    await expect(page.getByRole('alert')).toContainText('Your settings are safe');
    await expect(button(page, 'Start it again')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(slider(page, 'Aim')).toBeFocused();
    await expect(page.locator('.scene canvas')).toHaveCount(1);
    await expect(slider(page, 'Aim')).toHaveValue('40');
    await expect(page.getByText('The path before')).toBeHidden(); // it went with the picture, so the key leaves it out
    await expect(button(page, 'Pause')).toBeVisible();
  });
});

for (const [width, height] of [
  [1440, 900],
  [1280, 720],
  [640, 400],
  [375, 812],
  [320, 256], // a 1280 × 1024 screen zoomed to 400%, which WCAG asks for
] as const)
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height } });
    /** Everything is on the page, nothing makes it scroll sideways and no text is cut off. */
    async function fits(page: Page, mustSee: string[], mayScroll = height < 300) {
      for (const selector of mustSee)
        for (const item of await page.locator(selector).all()) {
          if (mayScroll) await item.scrollIntoViewIfNeeded();
          await expect(item, selector).toBeInViewport({ ratio: mayScroll ? 0.9 : 0.99 });
        }
      const problems = await page.evaluate(() => {
        const cut = [...document.querySelectorAll<HTMLElement>('button, .btn, li, h1, p, output, label')]
          .filter((e) => e.checkVisibility() && !e.closest('.sr, .words, .names') && e.clientWidth > 1)
          .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1);
        return { sideways: document.documentElement.scrollWidth - innerWidth, cut: cut.map((e) => e.textContent) };
      });
      expect(problems).toEqual({ sideways: 0, cut: [] });
      expect(await accessibilityProblems(page)).toEqual([]);
    }

    test('the start screen fits', async ({ page }) => {
      await page.goto(LAB);
      await fits(page, ['.parts li', 'h1', '#launch']);
    });

    test('the lab fits', async ({ page }) => {
      await openPaused(page);
      await step(page, 33);
      await fits(page, ['.parts li', '.views button', '.run button', '.now']);
    });

    test('it still fits with every goal done, both explanations open and a negative charge', async ({ page }) => {
      await openPaused(page);
      await page.getByText('− Negative').click();
      await slider(page, 'Aim').fill('0');
      await step(page, 11);
      await slider(page, 'Aim').fill('90');
      await step(page, 14);
      await slider(page, 'Aim').fill('65');
      await slider(page, 'Magnet strength').fill('0.002');
      await slider(page, 'Speed').fill('5000');
      await step(page, 14);
      await expect(page.locator('.goals .done')).toHaveCount(3);
      await page.getByText('What’s simplified here?').click();
      await page.getByText('The rule behind it').click();
      await fits(page, ['.next-note', 'details p', 'details li'], true);
    });
  });

test('small screens: the menu lists every lab, and Escape closes it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(LAB);
  await button(page, 'Menu').click();
  const menu = page.getByRole('navigation', { name: 'Nablara' });
  await expect(menu.getByRole('listitem')).toHaveCount(5);
  await expect(menu.getByText('Not built yet')).toHaveCount(4);
  await expect(menu.getByRole('link', { name: /Charged particle/ })).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('wide screens: the strip of numbers opens to show the names', async ({ page }) => {
  await page.goto(LAB);
  await button(page, 'Show the names of the labs').click();
  await expect(page.getByText('Lenses and mirrors')).toBeInViewport();
  await expect(button(page, 'Show only the numbers of the labs')).toHaveAttribute('aria-expanded', 'true');
  expect(await accessibilityProblems(page)).toEqual([]);
});

test('the home page has no problems a tool can find', async ({ page }) => {
  await page.goto('/');
  expect(await accessibilityProblems(page)).toEqual([]);
});
