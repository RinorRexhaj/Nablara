import {
  accessibilityProblems,
  button,
  countFrames,
  expect,
  fits,
  forbid3D,
  loseGraphicsMemory,
  moveToScreen,
  type Page,
  SIZES,
  sharpness,
  test,
} from './setup.ts';

const picture = (page: Page) => page.locator('.picture canvas');
const line = (page: Page) => page.getByRole('slider', { name: 'Move the line between The idea and In the real world' });
const landed = async (page: Page) => Number(await page.locator('#facts [data-fact="landed"]').textContent());
const note = (page: Page) => page.getByRole('status');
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

test('nothing is drawn while the picture is out of sight, or the tab is', async ({ page }) => {
  const framesAsked = await countFrames(page);
  await page.goto('/');
  await expect(button(page, 'Pause')).toBeVisible();
  const rests = async () => {
    await page.waitForTimeout(300);
    const before = await framesAsked();
    await page.waitForTimeout(500);
    expect(await framesAsked()).toBe(before);
  };
  const runs = async () => {
    const before = await framesAsked();
    await expect.poll(framesAsked).toBeGreaterThan(before + 3);
  };
  await page.locator('body').evaluate((body) => {
    body.style.paddingTop = '200vh';
  });
  await rests();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await runs();
  const hideTab = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hideTab(true);
  await rests();
  await hideTab(false);
  await runs();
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

  test('the numbers are those of the marked particle at that moment', async ({ page }) => {
    await page.goto('/');
    const fact = (name: string) => page.locator(`#facts [data-fact="${name}"]`);
    await expect(fact('speed')).toHaveText('56,000'); // every particle here flies this fast: EARTH_SPEED in swarm.ts
    await expect(fact('height')).toHaveText('9,200'); // it started at 12,740 km and has swung closer to Earth
    await expect(fact('landed')).toHaveText('50');
    await expect(fact('launched')).toHaveText('86');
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
    await expect(note(page)).toContainText('Your browser can’t draw the live 3D version.');
    await expect(button(page, 'Pause')).toBeHidden();
    expect(await accessibilityProblems(page)).toEqual([]);
    await enter(page).click();
    await expect(page).toHaveURL('/labs/');
  });

  test('when the live picture cannot be downloaded, it says that and nothing else', async ({ page, errors }) => {
    await page.route(/\/opening-.*\.js$/, (route) => route.abort());
    await page.goto('/');
    await expect(note(page)).toContainText('The live 3D version didn’t load.');
    expect(errors.splice(0).join()).toContain('ERR_FAILED');
    await enter(page).click();
    await expect(page).toHaveURL('/labs/');
  });

  test('when the browser takes the graphics memory, the still picture takes over, and the keyboard has a place', async ({
    page,
  }) => {
    await page.goto('/');
    await button(page, 'Pause').focus();
    await loseGraphicsMemory(picture(page));
    await expect(note(page)).toContainText('needed the graphics memory for something else');
    await expect(picture(page)).toHaveCount(0);
    await expect(enter(page)).toBeFocused();
  });

  test('the same while the first seconds are still being worked out: no tools and no numbers appear later', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        const context = Reflect.apply(real, this, args);
        if (args[0] === 'webgl2') setTimeout(() => context.getExtension('WEBGL_lose_context').loseContext());
        return context;
      } as typeof real;
    });
    await page.goto('/');
    await expect(note(page)).toContainText('needed the graphics memory for something else');
    await page.waitForTimeout(3000); // longer than the first seconds take to work out
    for (const live of ['#line', '#tools', '#facts']) await expect(page.locator(live)).toBeHidden();
    await expect(page.locator('.ready')).toHaveCount(0);
  });
});

for (const viewport of SIZES)
  test(`it fits ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await button(page, 'Pause').click();
    await expect(note(page), 'an empty note lies over nothing').toHaveCSS('height', '0px');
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

test.describe('with several screens', () => {
  test.use({ viewport: null });
  for (const [path, canvas] of [
    ['/', '.picture canvas'],
    ['/labs/charged-particle/', '.scene canvas'],
  ] as const)
    test(`the picture is as sharp as the screen that the window is on: ${path}`, async ({ page }) => {
      await page.goto(path);
      await button(page, 'Pause').click();
      for (const [pixels, drawn] of [
        [2, 1.5], // more than this only makes it slower
        [1.25, 1.25],
        [1, 1],
      ] as const) {
        await moveToScreen(page, pixels);
        await expect.poll(() => sharpness(page.locator(canvas))).toBeCloseTo(drawn, 2);
      }
    });
});
