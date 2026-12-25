import {
  accessibilityProblems,
  button,
  countFrames,
  expect,
  fits,
  forbid3D,
  loseGraphicsMemory,
  type Page,
  SIZES,
  test,
} from './setup.ts';

const picture = (page: Page) => page.locator('.picture canvas');
const line = (page: Page) => page.getByRole('slider', { name: 'Move the line between The idea and In the real world' });
const landed = async (page: Page) => Number(await page.locator('#facts [data-fact="landed"]').textContent());
const enter = (page: Page) => page.getByRole('link', { name: 'Explore the labs' });

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the words, a still picture and the way in are already there', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Science you can steer' })).toBeVisible();
    await expect(page.locator('noscript img')).toBeVisible();
    await enter(page).click();
    await expect(page).toHaveURL('/labs/');
  });
});

test('it runs by itself, and Pause stops everything', async ({ page }) => {
  const framesAsked = await countFrames(page);
  await page.goto('/');
  await expect(button(page, 'Pause')).toBeVisible();
  const first = await landed(page);
  await expect.poll(() => landed(page), { timeout: 20_000 }).toBeGreaterThan(first);
  await button(page, 'Pause').click();
  await page.waitForTimeout(200);
  const [frames, count] = [await framesAsked(), await landed(page)];
  await page.waitForTimeout(500);
  expect([await framesAsked(), await landed(page)]).toEqual([frames, count]);
  await button(page, 'Play').click();
  await expect.poll(framesAsked).toBeGreaterThan(frames + 3);
});

test('the explanation opens from the keyboard, and Escape closes it', async ({ page }) => {
  await page.goto('/');
  const summary = page.getByText('What am I looking at?');
  await expect(summary).toBeVisible();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('It is one calculation, shown two ways.')).toBeInViewport();
  expect(await accessibilityProblems(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByText('It is one calculation, shown two ways.')).toBeHidden();
  await expect(summary).toBeFocused();
});

test.describe('for people who turn motion off', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('it waits, paused, on a picture that is the same every time', async ({ page }) => {
    await page.goto('/');
    await expect(button(page, 'Play')).toBeVisible();
    await expect(picture(page)).toHaveScreenshot('opening.png', { stylePath: 'tests/only-the-scene.css' });
  });

  test('the line moves with the arrow keys, and with a press or a drag on the picture', async ({ page }) => {
    await page.goto('/');
    await expect(line(page)).toHaveValue('62');
    const at = () => page.locator('#line').evaluate((element) => element.getBoundingClientRect().left / innerWidth);
    await line(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(at).toBeCloseTo(0.625, 3);
    await page.mouse.click(1280 * 0.7, 100);
    await expect.poll(at).toBeCloseTo(0.7, 2);
    await page.mouse.move(1280 * 0.7, 100);
    await page.mouse.down();
    await page.mouse.move(1280 * 0.8, 200);
    await expect.poll(at).toBeCloseTo(0.8, 2);
    await page.mouse.move(100, 200);
    await expect.poll(at).toBeCloseTo(0.48, 2); // it stops before it reaches the words
    await page.mouse.up();
  });
});

test.describe('when 3D fails', () => {
  test('without WebGL there is a still picture, and the way in works', async ({ page }) => {
    await forbid3D(page);
    await page.goto('/');
    await expect(page.getByText('This is a still picture.')).toBeVisible();
    await expect(button(page, 'Pause')).toBeHidden();
    expect(await accessibilityProblems(page)).toEqual([]);
    await enter(page).click();
    await expect(page).toHaveURL('/labs/');
  });

  test('when the browser takes the graphics memory, the still picture takes over', async ({ page }) => {
    await page.goto('/');
    await expect(button(page, 'Pause')).toBeVisible();
    await loseGraphicsMemory(picture(page));
    await expect(page.getByText('This is a still picture.')).toBeVisible();
    await expect(picture(page)).toHaveCount(0);
  });
});

for (const viewport of SIZES)
  test(`it fits ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await button(page, 'Pause').click();
    await fits(page, ['.wordmark', 'h1', '.words p', '.words a', '.tools .btn', '#facts dd:visible', '#line b']);
  });

test.describe('on a sharp screen', () => {
  test.use({ deviceScaleFactor: 2 });
  test('the picture is as big as its place on the page', async ({ page }) => {
    await page.goto('/');
    await expect(button(page, 'Pause')).toBeVisible();
    expect(await picture(page).boundingBox()).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
  });
});
