import {
  accessibilityProblems,
  button,
  countFrames,
  expect,
  fits,
  forbid3D,
  holdScripts,
  loseGraphicsMemory,
  type Page,
  SIZES,
  test,
} from './setup.ts';

const LAB = '/labs/charged-particle/';
const WORLD = `${LAB}real-world/`;
const slider = (page: Page, name: string) => page.getByRole('slider', { name });
const now = (page: Page) => page.locator('.now');
/** Letters of the same width on Linux and on Windows, whose own monospace is narrower. */
const WIDE_FONT = '"DejaVu Sans Mono", "Courier New", monospace';

/**
 * Opens the lab, paused at the start, so that every press of Step reaches the same moment on any machine. The first flight
 * lasts as long as this machine takes to press Pause, so a second one of a fixed length replaces it as "the path before".
 */
async function openPaused(page: Page) {
  await page.goto(LAB);
  await button(page, 'Pause').click();
  await slider(page, 'Aim').fill('40');
  await step(page, 10);
  await slider(page, 'Aim').fill('65');
}
/** The same for part 2. */
async function openWorldPaused(page: Page, aim: number) {
  await page.goto(WORLD);
  await button(page, 'Pause').click();
  await slider(page, 'Aim').fill('45');
  await step(page, 10);
  await slider(page, 'Aim').fill(`${aim}`);
}
/** On all but the tiniest screens only the panel scrolls, never the page around it. */
async function onlyThePanelScrolls(page: Page) {
  const beyond = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  if ((page.viewportSize()?.height ?? 0) > 320) expect(beyond).toBe(0);
}
/** One real press, then the rest at once: the physics runs every step, and the picture is drawn only at the end. */
async function step(page: Page, times: number) {
  await button(page, 'Step').click();
  await button(page, 'Step').evaluate((step: HTMLElement, more) => {
    for (let i = 0; i < more; i++) step.click();
  }, times - 1);
}
/** What the lines mean is a fold only where the key has no room in the scene. */
async function openAllFolds(page: Page) {
  for (const fold of await page.locator('.panel:not([hidden]) summary').all())
    if (await fold.isVisible()) await fold.click();
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const [path, tab, title] of [
    [LAB, 'The idea', 'Magnets push sideways'],
    [WORLD, 'In the real world', 'Now the magnet is Earth'],
  ] as const)
    test(`the question, a picture, both tabs and the way to all labs are already there: ${tab}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('northern lights');
      await expect(page.locator('.title')).toHaveText(title);
      await expect(page.locator('.still')).toBeVisible();
      await expect(now(page).locator('noscript span')).toBeVisible();
      await expect(page.getByRole('link', { name: 'All labs' })).toBeVisible();
      await expect(page.locator('.parts [aria-current=page]')).toContainText(tab);
      await expect(page.locator('.parts a')).toHaveCount(2);
    });
});

test.describe('opening the lab', () => {
  test('it runs at once, and leaves the keyboard where it was', async ({ page }) => {
    await page.goto(LAB);
    await expect(button(page, 'Pause')).toBeVisible();
    await expect(now(page)).toContainText('It spirals.');
    await expect(page.locator('body')).toBeFocused();
  });

  test.describe('for people who turn motion off', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    test('it waits, paused, until they press Play', async ({ page }) => {
      await page.goto(LAB);
      await expect(now(page)).toContainText('It is moving');
      await button(page, 'Play').click();
      await expect(now(page)).toContainText('It spirals.');
    });

    for (const [path, width, height, change, font] of [
      [LAB, 1280, 720, 0.01, ''],
      [LAB, 375, 812, 0.06, ''], // the live scene draws its ball and arrows bigger on small screens
      [LAB, 360, 740, 0.06, ''],
      [LAB, 360, 740, 0.06, WIDE_FONT],
      [LAB, 768, 1024, 0.03, ''],
      [LAB, 640, 400, 0.06, ''],
      [WORLD, 1280, 720, 0.01, ''],
      [WORLD, 375, 812, 0.06, ''],
      [WORLD, 360, 740, 0.06, WIDE_FONT],
    ] as const)
      test(`nothing moves when the live scene replaces the still: ${path} ${width} × ${height}${font && ', in a wide font'}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        const arrive = await holdScripts(page);
        await page.goto(path, { waitUntil: 'commit' });
        await page.locator('.title').waitFor();
        if (font) await page.addStyleTag({ content: `:root { --font-body: ${font} !important }` });
        const places = async () => {
          const items = ['.parts a:first-child', '.parts a:last-child', '.stage', '.panel', 'h1', '.title'];
          return Promise.all(items.map((item) => page.locator(item).boundingBox()));
        };
        const picture = async () => (await page.locator('.stage').screenshot({ style: ONLY_3D })).toString('base64');
        await page.locator('.still').evaluate((still: HTMLImageElement) => still.decode());
        await page.evaluate(() => document.fonts.ready);
        const before = { places: await places(), picture: await picture() };
        arrive();
        await expect(button(page, 'Play')).toBeVisible();
        expect(await places()).toEqual(before.places);
        expect(await difference(page, before.picture, await picture())).toBeLessThan(change);
      });
  });

  test('if the lab cannot be downloaded, it says so and offers to try again', async ({ page, errors }) => {
    await page.route(/\/src-.*\.js$/, (route) => route.abort());
    await page.goto(LAB);
    await expect(page.getByText('The lab didn’t load.')).toBeVisible();
    expect(errors.splice(0).join()).toContain('ERR_FAILED'); // the browser's own message, and proof that this check sees errors
    await page.unrouteAll();
    await button(page, 'Try again').click();
    await expect(button(page, 'Pause')).toBeVisible();
  });
});

const ONLY_3D = '.key, .slow, .views, .names { display: none }';
/** The share of all pixels that clearly differ between two pictures of the same size. */
function difference(page: Page, a: string, b: string): Promise<number> {
  return page.evaluate(
    async (pictures) => {
      const [one, two] = await Promise.all(
        pictures.map(async (base64) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const { width, height } = image;
          const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
          pen?.drawImage(image, 0, 0);
          return pen?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray();
        }),
      );
      if (!one || one.length !== two?.length) return 1;
      let far = 0;
      for (let i = 0; i < one.length; i += 4) if (Math.abs((one[i] ?? 0) - (two[i] ?? 0)) > 40) far++;
      return far / (one.length / 4);
    },
    [a, b],
  );
}

test('from the opening page to the northern lights, with the keyboard only', async ({ page }) => {
  test.setTimeout(240_000); // it waits for real flights, one after another, and on GitHub they took all of 90 seconds
  const press = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key);
  };
  await page.goto('/');
  await press('Tab', 'Enter');
  await expect(page).toHaveTitle('All labs | Nablara');
  await press('Tab', 'Enter'); // past the sidebar
  await press('Tab', 'Tab'); // the search, and then the first card
  await expect(page.getByRole('link', { name: /northern lights/ })).toBeFocused();
  await press('Enter');
  await expect(page).toHaveTitle('Charged particle | Nablara');
  await expect(button(page, 'Pause')).toBeVisible();
  await press('Tab', 'Enter');
  for (let i = 0; i < 8; i++) await press('Tab'); // two parts, three views, the panel, the first number, its slider
  await expect(slider(page, 'Aim')).toBeFocused();

  await press('Home');
  await expect(now(page)).toHaveText('It flies straight. Moving along the lines, it feels no push at all.');
  await expect(now(page)).toHaveText('Dead straight. Along the lines there is no push.', { timeout: 15_000 });
  await press('End');
  await expect(now(page)).toHaveText('Round and round. It never gets anywhere.', { timeout: 15_000 });
  await press('ArrowLeft', 'Tab', 'Tab');
  await expect(slider(page, 'Magnet strength')).toBeFocused();
  await press('End', 'Tab', 'Tab');
  await expect(slider(page, 'Speed')).toBeFocused();
  await press('Home');
  await expect(now(page)).toHaveText(/^Small turns, close together: a tight spiral\. Now try a magnet/, {
    timeout: 15_000,
  });

  await expect(page.getByText('(done)')).toHaveCount(4); // three goals and the tab
  for (let i = 0; i < 8; i++) await press('Tab'); // the charge, reset, two folds, three run buttons, the next step
  await expect(page.getByRole('link', { name: 'Next part' })).toBeFocused();
  await press('Enter');

  await expect(page).toHaveURL(WORLD);
  await expect(page).toHaveTitle('The northern lights | Nablara');
  await expect(slider(page, 'Aim')).toBeFocused();
  await press('PageDown'); // from straight across the lines, where it only circles, to a little less
  await expect(now(page)).toHaveText(/^Trapped\./, { timeout: 20_000 });
  await press('Home');
  await expect(now(page)).toHaveText(/^You made the northern lights\./, { timeout: 15_000 });
  await expect(page.getByText('(done)')).toHaveCount(4); // two goals and both tabs
  await expect(page.getByRole('link', { name: 'From the ground' })).toBeVisible(); // once the ground has been fetched
  for (let i = 0; i < 7; i++) await press('Tab');
  await expect(page.getByRole('link', { name: 'From the ground' })).toBeFocused();
  await press('Enter');

  await expect(slider(page, 'Electron speed')).toBeFocused();
  await expect(now(page)).toHaveText(/^Most of this light is green\./);
  await press('Home');
  await expect(now(page)).toHaveText(/^Red\./, { timeout: 30_000 }); // that oxygen waits long, and longer on a slow computer
  await press('End');
  await expect(now(page)).toHaveText(/^Purple\./);
  await expect(page.getByText('(done)').filter({ visible: true })).toHaveCount(4); // the two goals here and both tabs
  for (let i = 0; i < 7; i++) await press('Tab');
  await expect(page.getByRole('link', { name: 'See all labs' })).toBeFocused();
  await press('Enter');
  await expect(page).toHaveTitle('All labs | Nablara');
});

test.describe('from the ground', () => {
  // Everything opens paused then, so each picture is of the same moment on any machine.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  const down = (page: Page) => page.getByRole('link', { name: 'From the ground' });
  const title = (page: Page) => page.locator('.title:visible');
  /** Part 2, paused, with a particle that has landed. */
  async function land(page: Page) {
    await page.goto(WORLD);
    await slider(page, 'Aim').fill('0');
    await step(page, 60);
    await expect(down(page)).toBeVisible();
  }

  test('it is a step of its own for Back and Forward, and the keyboard is never lost', async ({ page }) => {
    await land(page);
    await down(page).click();
    await expect(title(page)).toHaveText('The same light, from the ground');
    await expect(page).toHaveURL(WORLD);
    await expect(slider(page, 'Electron speed')).toBeFocused();
    await expect(slider(page, 'Aim')).toHaveCount(0); // what waits behind it is not there for anyone
    await slider(page, 'Electron speed').fill('30');
    await button(page, 'Back to space').click();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    await expect(down(page)).toBeFocused();
    await expect(slider(page, 'Aim')).toHaveValue('0');
    await page.goForward();
    await expect(slider(page, 'Electron speed')).toHaveValue('30');
    await page.locator('.parts').getByRole('link', { name: 'In the real world' }).click(); // the tab leads up too
    await expect(title(page)).toHaveText('Now the magnet is Earth');
  });

  test('without lights there is no way down, and with motion off a landing never moves the learner', async ({
    page,
  }) => {
    await land(page);
    await down(page).click();
    await page.goBack();
    await button(page, 'Launch').click();
    await expect(down(page)).toBeHidden();
    await page.goForward();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    await expect(down(page)).toBeVisible({ timeout: 15_000 }); // it has landed again
    await expect(now(page)).toHaveText(/^That is why/, { timeout: 15_000 }); // and so have all the others
    await expect(page.locator('.notice p')).toHaveCount(0);
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    await down(page).click();
    await expect(page.locator('.cover')).toHaveCount(0); // the picture changes at once
    await expect(title(page)).toHaveText('The same light, from the ground');
    await button(page, 'Back to space').click();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
  });

  test('loaded anew it starts in space, and Back to space still works after that', async ({ page }) => {
    await land(page);
    await down(page).click();
    await expect(title(page)).toHaveText('The same light, from the ground');
    await page.reload();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    await slider(page, 'Aim').fill('0');
    await step(page, 60);
    await down(page).click();
    await button(page, 'Back to space').click();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
  });

  test('paused, neither the ground nor the space behind it is drawn, and Step moves the folds', async ({ page }) => {
    const framesAsked = await countFrames(page);
    await land(page);
    await down(page).click();
    await expect(button(page, 'Play')).toBeVisible();
    const scene = page.locator('.scene canvas:visible');
    const picture = async () => (await scene.screenshot({ style: ONLY_3D })).toString('base64');
    await page.waitForLoadState('networkidle');
    // The hills come once their rock is worked out, in a frame of their own. After that no frame is asked for in a whole second.
    const quiet = async () => {
      const asked = await framesAsked();
      await page.waitForTimeout(1000);
      return (await framesAsked()) - asked;
    };
    await expect.poll(quiet).toBe(0);
    const before = { frames: await framesAsked(), picture: await picture() };
    await page.waitForTimeout(500);
    expect(await framesAsked()).toBe(before.frames);
    // Later, the view up close is made ready, unseen.
    await page.waitForTimeout(3000);
    expect(await framesAsked()).toBe(before.frames);
    expect(await difference(page, before.picture, await picture())).toBe(0);
    await step(page, 2);
    expect(await difference(page, before.picture, await picture())).toBeGreaterThan(0.005);
  });

  test('dragging turns the viewer around, and the view button turns them back', async ({ page }) => {
    await land(page);
    await down(page).click();
    const view = button(page, 'From the ground');
    await expect(view).toHaveAttribute('aria-pressed', 'true');
    const box = await page.locator('.scene canvas:visible').boundingBox();
    await page.mouse.move((box?.x ?? 0) + 500, (box?.y ?? 0) + 200);
    await page.mouse.down();
    await page.mouse.move((box?.x ?? 0) + 100, (box?.y ?? 0) + 200, { steps: 4 });
    await page.mouse.up();
    await expect(view).toHaveAttribute('aria-pressed', 'false');
    await view.click();
    await expect(view).toHaveAttribute('aria-pressed', 'true');
  });

  test('up close is another view of the same light, with words of its own', async ({ page }) => {
    await land(page);
    await down(page).click();
    await slider(page, 'Electron speed').fill('30');
    const close = button(page, 'Up close');
    await close.press('Enter');
    await expect(title(page)).toHaveText('Inside the lights'); // with motion off it is there at once
    await expect(close).toBeFocused();
    await expect(close).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'From the ground')).toHaveAttribute('aria-pressed', 'false');
    await expect(slider(page, 'Electron speed')).toHaveValue('30');
    await expect(page.locator('.slow:visible')).toHaveText('Electrons slowed 200 times, atoms speeded up 10 times');
    // Step moves the electrons, and a turned view is no view until its button is pressed again.
    const scene = page.locator('.scene canvas:visible');
    const picture = async () => (await scene.screenshot({ style: ONLY_3D })).toString('base64');
    const before = await picture();
    await step(page, 2);
    expect(await difference(page, before, await picture())).toBeGreaterThan(0.002);
    const box = await scene.boundingBox();
    await page.mouse.move((box?.x ?? 0) + 500, (box?.y ?? 0) + 200);
    await page.mouse.down();
    await page.mouse.move((box?.x ?? 0) + 300, (box?.y ?? 0) + 200, { steps: 4 });
    await page.mouse.up();
    await expect(close).toHaveAttribute('aria-pressed', 'false');
    await close.click();
    await expect(close).toHaveAttribute('aria-pressed', 'true');
    // Up to space and down again: that leads to the ground, with the ground's words.
    await button(page, 'Back to space').click();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    await down(page).click();
    await expect(title(page)).toHaveText('The same light, from the ground');
    await expect(button(page, 'From the ground')).toHaveAttribute('aria-pressed', 'true');
  });

  test('when its graphics memory is taken, it starts again with the same speed', async ({ page }) => {
    await land(page);
    await down(page).click();
    await slider(page, 'Electron speed').fill('30');
    await loseGraphicsMemory(page.locator('.scene canvas:visible'));
    await expect(page.getByRole('alert')).toContainText('Your settings are safe');
    await expect(button(page, 'Back to space')).toBeVisible();
    await button(page, 'Start it again').click();
    await expect(page.locator('.scene canvas:visible')).toHaveCount(1);
    await expect(slider(page, 'Electron speed')).toHaveValue('30');
  });

  test('if it cannot be downloaded, part 2 goes on without it', async ({ page, errors }) => {
    await page.route(/\/ground-.*\.js$/, (route) => route.abort());
    await page.goto(WORLD);
    await slider(page, 'Aim').fill('0');
    await step(page, 60);
    await expect(page.getByRole('link', { name: 'See all labs' })).toBeVisible();
    await expect(down(page)).toHaveCount(0);
    expect(errors.splice(0).join()).toContain('ERR_FAILED');
  });

  test('looks right up close', async ({ page }) => {
    await land(page);
    await down(page).click();
    await button(page, 'Up close').click();
    // The words below take three lines or four, as each system's font needs, and the scene gets what is left.
    await page.addStyleTag({ content: '.now { height: 68px; overflow: hidden; }' });
    await expect(page.locator('.scene canvas:visible')).toHaveScreenshot('northern-lights-up-close.png', {
      stylePath: 'tests/only-the-scene.css',
    });
  });

  for (const speed of [4, 13, 30])
    test(`looks right with electrons at ${speed}% of the speed of light`, async ({ page }) => {
      await land(page);
      await down(page).click();
      await page.waitForLoadState('networkidle'); // the hills
      await slider(page, 'Electron speed').fill(`${speed}`);
      await expect(page.locator('.scene canvas:visible')).toHaveScreenshot(`northern-lights-${speed}.png`, {
        stylePath: 'tests/only-the-scene.css',
      });
    });

  for (const viewport of SIZES)
    test(`it fits: ${viewport.width} × ${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await land(page);
      await fits(page, ['.go']);
      // The words on the scene have plates, and a plate that is too big hides the scene.
      expect((await page.locator('.slow:visible').boundingBox())?.height).toBeLessThan(40);
      await down(page).click();
      expect((await page.locator('.slow:visible').boundingBox())?.height).toBeLessThan(40);
      await page.addStyleTag({ content: ':root { --font-body: Verdana, "DejaVu Sans", sans-serif !important }' });
      for (const speed of ['4', '30']) await slider(page, 'Electron speed').fill(speed);
      await expect(page.locator('.goals:visible .done')).toHaveCount(2);
      await fits(page, ['.parts a', '.views:visible button', '.run button', '.now', '.go']);
      await onlyThePanelScrolls(page);
      await openAllFolds(page);
      await fits(page, ['.panel:not([hidden]) details[open] p', '.panel:not([hidden]) details[open] li'], true);
    });
});

test.describe('the way down to the lights', () => {
  const title = (page: Page) => page.locator('.title:visible');
  const notice = (page: Page) => page.locator('.notice p');
  /** How often the camera has set off by itself. A flight takes only 2 seconds, so the page counts them. */
  const flights = (page: Page) => page.evaluate(() => (window as unknown as { flights: number }).flights);
  /** Part 2 with a particle that is on its way down. `stopAfter`: a key is pressed so many ms after the camera has set off. */
  async function aimed(page: Page, stopAfter = 0) {
    await page.addInitScript((stopAfter) => {
      const count = { flights: 0 };
      Object.assign(window, count);
      const look = () => {
        if (!document.querySelector('.lab[data-flying]')) return;
        Object.assign(window, { flights: ++count.flights });
        if (!stopAfter || count.flights > 1) return;
        setTimeout(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' })), stopAfter);
      };
      new MutationObserver(look).observe(document, { subtree: true, attributeFilter: ['data-flying'] });
    }, stopAfter);
    await page.goto(WORLD);
    await slider(page, 'Aim').fill('5');
  }

  test('the first time the camera goes down by itself, and never again', async ({ page }) => {
    test.slow(); // it waits until the lights are up, twice
    await aimed(page);
    await expect(notice(page)).toHaveText('Going down to the lights. Press anything to stay.', { timeout: 30_000 });
    await expect(title(page)).toHaveText('The same light, from the ground', { timeout: 30_000 });
    expect(await flights(page)).toBe(1);
    await expect(slider(page, 'Electron speed')).toBeFocused(); // the keyboard was on a slider that is gone
    await expect(page.locator('.cover')).toHaveCount(0);
    await button(page, 'Back to space').click();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    await expect(button(page, '3D')).toHaveAttribute('aria-pressed', 'true');
    await button(page, 'Launch').click();
    await expect(now(page)).toHaveText(/^That is why/, { timeout: 30_000 });
    await page.waitForTimeout(500);
    await expect(notice(page)).toHaveCount(0);
  });

  test('a key keeps the learner in space, even in the middle of the flight', async ({ page }) => {
    test.slow();
    await aimed(page, 700);
    await expect.poll(() => flights(page), { timeout: 45_000 }).toBe(1);
    await expect(page.locator('.lab[data-flying]')).toHaveCount(0);
    await expect(notice(page)).toHaveCount(0);
    const scene = page.locator('.scene canvas:visible');
    const picture = async () => (await scene.screenshot({ style: ONLY_3D })).toString('base64');
    const after = await picture();
    await button(page, '3D').click();
    expect(await difference(page, after, await picture())).toBe(0); // the camera was back where it had set off
    await page.waitForTimeout(3000);
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    expect(await flights(page)).toBe(1);
  });

  test('the button flies there, and pressed again on the way it is there at once', async ({ page }) => {
    test.slow();
    await aimed(page);
    const down = page.getByRole('link', { name: 'From the ground' });
    await expect(down).toBeVisible({ timeout: 30_000 });
    // "See all labs" comes to the same place. Until the light has cleared, a second press must not leave the lab.
    const buttons = await down.evaluate(async (link: HTMLElement) => {
      const seen = new Set<string>();
      link.click();
      const later = Date.now() + 30_000;
      do {
        await new Promise(requestAnimationFrame);
        for (const { textContent } of document.querySelectorAll('.lab:has(.cover) .go')) seen.add(`${textContent}`);
      } while (document.querySelector('.cover') && Date.now() < later);
      return [...seen];
    });
    expect(buttons).toEqual(['From the ground →']);
    await expect(title(page)).toHaveText('The same light, from the ground');
    await expect(page.getByRole('link', { name: 'See all labs' })).toBeVisible();
    expect(await flights(page)).toBe(1);
    await page.goBack();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    const titles = await down.evaluate(async (link: HTMLElement) => {
      const last = () => [...document.querySelectorAll('.title')].at(-1)?.textContent;
      link.click();
      await new Promise((then) => setTimeout(then, 300));
      const onTheWay = last();
      link.click();
      return [onTheWay, last()];
    });
    expect(titles).toEqual(['Now the magnet is Earth', 'The same light, from the ground']);
    expect(await flights(page)).toBe(2);
    await expect(page.locator('.cover')).toHaveCount(0);
  });

  test('with the scene scrolled out of view, the button leads there all the same', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 320, height: 256 }); // the whole page scrolls here
    await aimed(page);
    const down = page.getByRole('link', { name: 'From the ground' });
    await page.evaluate(() => scrollTo(0, 0));
    await expect(down).toHaveCount(1, { timeout: 30_000 });
    const press = (link: HTMLElement) => {
      scrollTo(0, 1e4);
      link.click();
    };
    await down.evaluate(press);
    await expect(title(page)).toHaveText('The same light, from the ground', { timeout: 1000 });
    expect(await flights(page)).toBe(0);
    await page.goBack();
    await expect(title(page)).toHaveText('Now the magnet is Earth');
    // And if it goes out of view on the way.
    await page.evaluate(() => scrollTo(0, 0));
    await down.evaluate(async (link: HTMLElement) => {
      link.click();
      await new Promise((then) => setTimeout(then, 200));
      scrollTo(0, 1e4);
    });
    await expect(title(page)).toHaveText('The same light, from the ground', { timeout: 15_000 });
    expect(await flights(page)).toBe(1);
  });

  test('from the ground into the light and back, and pressed twice it is there at once', async ({ page }) => {
    test.slow();
    await aimed(page);
    await page.getByRole('link', { name: 'From the ground' }).click({ timeout: 30_000 });
    await expect(title(page)).toHaveText('The same light, from the ground', { timeout: 30_000 });
    await button(page, 'Up close').click();
    await expect(page.locator('.veil')).toBeVisible(); // the light that hides the change
    await expect(title(page)).toHaveText('Inside the lights', { timeout: 15_000 });
    await expect(page.locator('.veil')).toBeHidden({ timeout: 15_000 });
    const halfway = await button(page, 'From the ground').evaluate((view: HTMLElement) => {
      view.click();
      const title = document.querySelector('.panel:not([hidden]) .title')?.textContent;
      view.click();
      return title;
    });
    expect(halfway).toBe('Inside the lights');
    await expect(title(page)).toHaveText('The same light, from the ground', { timeout: 1000 });
    await expect(page.locator('.veil')).toBeHidden();
  });

  test('whoever does something while the lights come up stays in space', async ({ page }) => {
    await aimed(page);
    await expect(page.getByRole('link', { name: 'From the ground' })).toBeVisible({ timeout: 30_000 });
    await button(page, 'From the side').click();
    await expect(now(page)).toHaveText(/^That is why/, { timeout: 30_000 });
    await page.waitForTimeout(500);
    await expect(notice(page)).toHaveCount(0);
  });
});

test.describe('the two parts', () => {
  const tab = (page: Page, name: string) => page.locator('.parts').getByRole('link', { name });
  const here = (page: Page) => page.locator('.parts [aria-current=page]');

  test('the tabs switch parts without loading a page, and Back and Forward work', async ({ page }) => {
    await page.goto(LAB);
    await slider(page, 'Aim').fill('30');
    await page.evaluate(() => Object.assign(window, { samePage: true }));
    await tab(page, 'In the real world').click();
    await expect(page).toHaveURL(WORLD);
    await expect(here(page)).toHaveText(/In the real world/);
    await expect(tab(page, 'In the real world')).toBeFocused();
    await expect(page.locator('.title')).toHaveText('Now the magnet is Earth');
    await expect(page.locator('.scene canvas')).toHaveCount(1); // the other part's scene is gone
    await page.goBack();
    await expect(page).toHaveTitle('Charged particle | Nablara');
    await expect(here(page)).toHaveText(/The idea/);
    await expect(slider(page, 'Aim')).toHaveValue('30');
    await page.goForward();
    await expect(here(page)).toHaveText(/In the real world/);
    expect(await page.evaluate(() => 'samePage' in window)).toBe(true);
  });

  test('Back from inside a part puts the keyboard on the first control of the other', async ({ page }) => {
    await page.goto(LAB);
    await expect(button(page, 'Pause')).toBeVisible(); // before the lab runs, the tabs are ordinary links to another page
    await tab(page, 'In the real world').click();
    await slider(page, 'Aim').focus();
    await page.goBack();
    await expect(here(page)).toHaveText(/The idea/);
    await expect(slider(page, 'Aim')).toBeFocused();
    await tab(page, 'The idea').focus(); // the tabs stay, so the keyboard does too
    await page.goForward();
    await expect(here(page)).toHaveText(/In the real world/);
    await expect(tab(page, 'The idea')).toBeFocused();
  });

  test('going back and forth many times leaves nothing behind', async ({ page }) => {
    test.slow(); // it opens twenty scenes, and on GitHub that took 29 of the usual 30 seconds
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      const contexts = new Set<WebGL2RenderingContext>();
      Object.assign(window, { alive: () => [...contexts].filter((gl) => !gl.isContextLost()).length });
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        const context = Reflect.apply(real, this, args);
        if (args[0] === 'webgl2' && context) contexts.add(context);
        return context;
      } as typeof real;
    });
    await page.goto(LAB);
    for (let i = 0; i < 10; i++) {
      await tab(page, 'In the real world').click();
      await tab(page, 'The idea').click();
    }
    await expect(button(page, 'Pause')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { alive(): number }).alive())).toBe(1);
  });

  test('the second part can be opened by its own address', async ({ page }) => {
    await page.goto(WORLD);
    await expect(button(page, 'Pause')).toBeVisible();
    await expect(now(page)).toContainText('It circles high above the equator');
    await tab(page, 'The idea').click();
    await expect(page).toHaveURL(LAB);
    await expect(now(page)).toContainText('It spirals.');
    await page.goto(`${WORLD}index.html`);
    await expect(button(page, 'Pause')).toBeVisible();
    await expect(here(page)).toHaveText(/In the real world/);
  });
});

test.describe('setting a value', () => {
  const box = (page: Page, name: string) => page.getByRole('textbox', { name });

  test('a number can be typed, and Escape puts the old one back', async ({ page }) => {
    await openPaused(page);
    await box(page, 'Aim').click();
    await page.keyboard.type('30'); // replaces what was there
    await expect(slider(page, 'Aim')).toHaveValue('65'); // not before it is finished
    await page.keyboard.press('Enter');
    await expect(slider(page, 'Aim')).toHaveValue('30');
    await expect(now(page)).toContainText('30° off the lines');
    await box(page, 'Aim').fill('80');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    await expect(box(page, 'Aim')).toHaveValue('30');
    await box(page, 'Speed').fill('7,3'); // many countries write it with a comma
    await page.keyboard.press('Tab'); // leaving the box counts too
    await expect(slider(page, 'Speed')).toHaveValue('7.3');
    await expect(box(page, 'Speed')).toHaveValue('7.3');
  });

  test('a number that is too big goes to the end, and anything else changes nothing. Both times it says why', async ({
    page,
  }) => {
    await openPaused(page);
    const why = page.getByText('Aim goes from 0 to 90.');
    await box(page, 'Aim').fill('200');
    await page.keyboard.press('Enter');
    await expect(box(page, 'Aim')).toHaveValue('90');
    await expect(why).toBeVisible();
    await slider(page, 'Aim').fill('50');
    await expect(why).toBeHidden();
    await box(page, 'Aim').fill('straight');
    await page.keyboard.press('Enter');
    await expect(box(page, 'Aim')).toHaveValue('50');
    await expect(why).toBeVisible();
    expect(await accessibilityProblems(page)).toEqual([]);
  });

  test('Reset values is off until something has changed, and keeps the keyboard where it is', async ({ page }) => {
    await openPaused(page);
    const reset = button(page, 'Reset values');
    await expect(reset).toHaveAttribute('aria-disabled', 'true');
    await slider(page, 'Magnet strength').press('ArrowRight');
    await expect(box(page, 'Magnet strength')).toHaveValue('33');
    await page.getByText('− Negative').click();
    await expect(reset).toHaveAttribute('aria-disabled', 'false');
    await reset.press('Enter');
    await expect(box(page, 'Magnet strength')).toHaveValue('32');
    await expect(page.getByRole('radio', { name: '+ Positive' })).toBeChecked();
    await expect(reset).toHaveAttribute('aria-disabled', 'true');
    await expect(reset).toBeFocused();

    await box(page, 'Aim').fill('200');
    await page.keyboard.press('Enter');
    const why = page.getByText('Aim goes from 0 to 90.');
    await expect(why).toBeVisible();
    await reset.click();
    await expect(box(page, 'Aim')).toHaveValue('65');
    await expect(why).toBeHidden();
  });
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

test('around Earth, pause and step say how high it is and where the arrows point', async ({ page }) => {
  await openWorldPaused(page, 50);
  await step(page, 6);
  const words = /^It is [\d,]+ km high, moving .+\. The push points .+\.$/;
  await expect(now(page)).toHaveText(words);
  const from3D = await now(page).textContent();
  await button(page, 'Above the pole').click();
  await expect(now(page)).toHaveText(words);
  await expect(now(page)).not.toHaveText(from3D ?? '');
});

test('the names of the arrows stand still while the arrows turn', async ({ page }) => {
  const names = () => page.locator('.names .arrows').boundingBox();
  /** The names after each of several presses of Step, as far as they move in all: across and down, px. */
  const moves = async (presses: number) => {
    const places: Awaited<ReturnType<typeof names>>[] = [];
    for (let i = 0; i < presses; i++) {
      await step(page, 1);
      await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))));
      places.push(await names());
    }
    const spread = (side: 'x' | 'y') => {
      const all = places.map((place) => place?.[side] ?? Number.NaN);
      return Math.max(...all) - Math.min(...all);
    };
    return { across: spread('x'), down: spread('y') };
  };
  await openPaused(page);
  await button(page, 'Along the lines').click();
  await expect(page.locator('.names .going')).toHaveText('Going');
  const seenAlong = await moves(13); // one turn of the spiral
  expect(Math.max(seenAlong.across, seenAlong.down)).toBeLessThan(1);
  await openWorldPaused(page, 90);
  const aroundEarth = await moves(7);
  expect(Math.max(aroundEarth.across, aroundEarth.down)).toBeLessThan(3);
});

test('after changing the charge, the key shows the old path in the old colour', async ({ page }) => {
  await openPaused(page);
  await step(page, 20);
  await page.getByText('− Negative').click();
  const colour = (name: string) =>
    page
      .locator('.stage .key li', { hasText: name })
      .locator('path')
      .evaluate((line) => getComputedStyle(line).stroke);
  expect(await colour('The path before')).not.toBe(await colour('Its path'));
});

for (const [part, open] of [
  ['The idea', openPaused],
  ['In the real world', (page: Page) => openWorldPaused(page, 50)],
] as const)
  test(`nothing is drawn while paused: ${part}`, async ({ page }) => {
    const framesAsked = await countFrames(page);
    await open(page);
    await step(page, 1);
    await page.waitForTimeout(200);
    const before = await framesAsked();
    await page.waitForTimeout(500);
    expect(await framesAsked()).toBe(before);
    await button(page, 'Play').click();
    await expect.poll(framesAsked).toBeGreaterThan(before + 3);
  });

test('once the last light is up, nothing is drawn any more, and it can be launched again', async ({ page }) => {
  test.slow(); // it waits for every flight to end
  const framesAsked = await countFrames(page);
  await openWorldPaused(page, 0);
  await button(page, 'Play').click();
  await expect(now(page)).toContainText('You made the northern lights', { timeout: 15_000 });
  await expect(button(page, 'Play')).toBeVisible({ timeout: 25_000 });
  await expect(now(page)).toHaveText('That is why the northern lights appear near the poles, and almost nowhere else.');
  await page.waitForTimeout(200);
  const before = await framesAsked();
  await page.waitForTimeout(500);
  expect(await framesAsked()).toBe(before);
  await expect(page.locator('.stage').getByText('Where particles hit the air')).toBeVisible();
  await expect(page.locator('.slow')).toHaveText('Slowed 2 times'); // the others come in faster
  await button(page, 'Play').click();
  await expect(page.locator('.stage').getByText('Where particles hit the air')).toBeHidden();
  await expect(now(page)).toHaveText('It flies along one of Earth’s lines, heading north.');
  await expect(page.locator('.slow')).toHaveText('Slowed 8 times');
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

  for (const [view, aim, steps, name] of [
    ['3D', 50, 25, 'world-3d'],
    ['From the side', 50, 60, 'world-side'],
    ['3D', 13, 110, 'aurora-3d'],
    ['Above the pole', 13, 110, 'aurora-pole'],
  ] as const)
    test(`looks right around Earth: ${name}`, async ({ page }) => {
      await openWorldPaused(page, aim);
      await button(page, view).click();
      await step(page, steps);
      await expect(page.locator('.scene canvas')).toHaveScreenshot(`charged-particle-${name}.png`, {
        stylePath: 'tests/only-the-scene.css',
      });
    });

  test('dragging a flat view turns it into the 3D one, seen from where the drag ends', async ({ page }) => {
    await openPaused(page);
    await button(page, 'From the side').click();
    await step(page, 40);
    const scene = await page.locator('.scene canvas').boundingBox();
    const [x, y] = [(scene?.x ?? 0) + 200, (scene?.y ?? 0) + 200];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + 60, { steps: 4 });
    await page.mouse.up();
    await expect(page.locator('.views [aria-pressed=true]')).toHaveCount(0);
    await expect(page.locator('.scene canvas')).toHaveScreenshot('charged-particle-turned.png', {
      stylePath: 'tests/only-the-scene.css',
    });
  });

  test('a flat view is true to scale: the circle on screen has the exact radius, within a pixel', async ({ page }) => {
    await openPaused(page);
    await button(page, 'Along the lines').click();
    await slider(page, 'Aim').fill('90');
    await step(page, 14); // just over one turn
    await page.getByText('− Negative').click(); // keeps the finished circle, as the thin line of "the path before"
    const picture = await page.locator('.scene canvas').screenshot({ style: '.key, .slow, .names { display: none }' });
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
    const radius = 1e4 / (9.5788e7 * 32 * 3.1e-5); // m: speed / (charge-to-mass × field), at 32 times Earth's
    const pixelsPerMetre = height / 2 / 0.76; // this view fits 0.76 m from the middle to the top
    expect(Math.abs((right - left) / 2 - radius * pixelsPerMetre)).toBeLessThan(0.5); // so the width is within a pixel
  });
});

test.describe('when 3D fails', () => {
  for (const path of [LAB, WORLD])
    test(`without WebGL it says what to do, and trying again works: ${path}`, async ({ page }) => {
      const allow3D = await forbid3D(page);
      await page.goto(path);
      await expect(page.getByRole('alert')).toContainText('This browser can’t show the 3D scene');
      await expect(page.getByText('What you would see')).toBeVisible();
      await expect(button(page, 'Try again')).toBeFocused();
      expect(await accessibilityProblems(page)).toEqual([]);
      await allow3D();
      await button(page, 'Try again').click();
      await expect(page.locator('.scene canvas')).toBeVisible();
      await expect(slider(page, 'Aim')).toBeFocused();
    });

  test('when the browser takes the graphics memory, it starts again with the same settings', async ({ page }) => {
    await openPaused(page);
    await slider(page, 'Aim').fill('40');
    await loseGraphicsMemory(page.locator('.scene canvas'));
    await expect(page.getByRole('alert')).toContainText('Your settings are safe');
    await expect(button(page, 'Start it again')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(slider(page, 'Aim')).toBeFocused();
    await expect(page.locator('.scene canvas')).toHaveCount(1);
    await expect(slider(page, 'Aim')).toHaveValue('40');
    await expect(page.locator('.stage').getByText('The path before')).toBeHidden(); // it went with the picture, so the key leaves it out
    await expect(button(page, 'Pause')).toBeVisible();
  });
});

for (const viewport of SIZES)
  test.describe(`${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test('the lab fits', async ({ page }) => {
      await openPaused(page);
      await step(page, 33);
      await fits(page, ['.parts a', '.views button', '.run button', '.now']);
    });

    test('it still fits with every goal done, both explanations open and a negative charge', async ({ page }) => {
      await openPaused(page);
      await page.getByText('− Negative').click();
      await slider(page, 'Aim').fill('0');
      await step(page, 11);
      await slider(page, 'Aim').fill('90');
      await step(page, 14);
      await slider(page, 'Aim').fill('65');
      await slider(page, 'Magnet strength').fill('64');
      await slider(page, 'Speed').fill('5');
      await step(page, 14);
      await expect(page.locator('.goals .done')).toHaveCount(3);
      await onlyThePanelScrolls(page);
      await openAllFolds(page);
      await fits(page, ['.run button', '.go', '.now']); // still in view, without scrolling
      await fits(page, ['.panel details[open] p', '.panel details[open] li'], true);
    });

    test('the real world fits, first while it is trapped, then with the sky glowing and everything open', async ({
      page,
    }) => {
      const stage = () => page.locator('.stage').evaluate((stage) => [stage.clientWidth, stage.clientHeight]);
      await openWorldPaused(page, 80);
      // Each device has its own font. These are among the widest, so the words need the most lines.
      await page.addStyleTag({ content: ':root { --font-body: Verdana, "DejaVu Sans", sans-serif !important }' });
      const size = await stage();
      await step(page, 85); // it turns back in the north at the 28th press, and in the south at the 83rd
      await expect(page.locator('.goals .done')).toHaveCount(1);
      await fits(page, ['.parts a', '.views button', '.run button', '.now']);
      await slider(page, 'Aim').fill('13');
      const panel = page.locator('.panel');
      const width = await panel.evaluate((panel) => panel.clientWidth);
      await step(page, 70);
      await expect(page.locator('.goals .done')).toHaveCount(2);
      await onlyThePanelScrolls(page);
      expect(await stage()).toEqual(size); // longer words under it don't squeeze the scene
      expect(await panel.evaluate((panel) => panel.clientWidth)).toBe(width); // no scrollbar pushed the words together
      await openAllFolds(page);
      await fits(page, ['.run button', '.go', '.now']);
      await fits(page, ['.panel details[open] p', '.panel details[open] li'], true);
    });
  });
