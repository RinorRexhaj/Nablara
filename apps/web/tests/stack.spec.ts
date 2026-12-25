import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Fails the test on any console error or uncaught exception. */
test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => expect(error, 'uncaught error').toBeUndefined());
  page.on('console', (message) => expect(message.type(), message.text()).not.toBe('error'));
});

/** How many pixels of the canvas have the trail's colour, and which renderer drew them. */
const readCanvas = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('no WebGL 2');
    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let trail = 0;
    for (let i = 0; i < pixels.length; i += 4) if ((pixels[i] ?? 0) - (pixels[i + 1] ?? 0) > 60) trail++;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return { trail, renderer: info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown' };
  });

test('3D draws without a graphics card, and the same settings give the same picture', async ({ page }) => {
  await page.goto('/stack-check.html');
  await expect(page.getByRole('status')).toContainText('65°');
  const { trail, renderer } = await readCanvas(page);
  console.log(`renderer: ${renderer}; trail pixels: ${trail}`);
  expect(renderer).toContain('SwiftShader');
  expect(trail).toBeGreaterThan(200);
  const first = await page.locator('canvas').screenshot({ path: 'test-results/stack-check.png' });
  await page.reload();
  await expect(page.getByRole('status')).toContainText('65°');
  expect((await page.locator('canvas').screenshot()).equals(first)).toBe(true);
});

test('the control works from the keyboard and changes the physics', async ({ page }) => {
  await page.goto('/stack-check.html');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('slider', { name: 'Aim' })).toBeFocused();
  const spiral = await readCanvas(page);
  await page.keyboard.press('Home');
  await expect(page.getByRole('status')).toHaveText('0° off the lines. It left the chamber.');
  expect((await readCanvas(page)).trail).toBeLessThan(spiral.trail);
  await page.keyboard.press('End');
  await expect(page.getByRole('status')).toHaveText('90° off the lines. It is still flying.');
});

for (const path of ['/', '/stack-check.html'])
  test(`accessibility: ${path} has no problems that a tool can find`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, where: nodes.map((node) => node.target) }))).toEqual([]);
  });
