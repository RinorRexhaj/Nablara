import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

/**
 * Makes the pictures of the tab icon from `public/icon.svg`. After changing that drawing, run
 * `pnpm --filter @nablara/web icon`. The drawing sits on a grid of 16 dots, so its straight lines stay sharp in a tab.
 */
const drawing = await readFile('public/icon.svg', 'utf8');
const globe = `data:image/svg+xml;base64,${Buffer.from(drawing).toString('base64')}`;
const browser = await chromium.launch();

async function save(name: string, size: number, width: number, background: string) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<body style="margin:0;height:100vh;display:grid;place-items:center;background:${background}"><img src="${globe}" width="${width}"></body>`,
  );
  await page.locator('img').evaluate((img: HTMLImageElement) => img.decode());
  await page.screenshot({ path: `public/${name}.png`, omitBackground: true });
  await page.close();
}

/** For browsers that can't draw the SVG in a tab. */
await save('icon-32', 32, 32, 'none');
/** For the home screens of phones. They round the corners themselves, and paint what is see-through black. */
await save('apple-touch-icon', 180, 136, 'linear-gradient(90deg, #e1e5e6 50%, #070a0f 50%)');
await browser.close();
