import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
function block(selector: string) { const i = css.indexOf(selector + ' {'); assert.ok(i >= 0, selector); return Object.fromEntries([...css.slice(i, css.indexOf('\n}', i)).matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})/g)].map(m => [m[1], m[2]])); }
const base = block(':root'), themes: Record<string, Record<string, string>> = { 'drawn and real': base, filings: { ...base, ...block('[data-direction="filings"]') }, tracks: { ...base, ...block('[data-direction="tracks"]') } };
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => { const [r, g, b] = rgb(h).map(c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('WCAG 2.2 AA: text at 4.5 to 1, control outlines and marks in the scene at 3 to 1', () => {
  const low: string[] = []; let least = 99;
  for (const [name, t] of Object.entries(themes)) {
    const check = (a: string, b: string, min: number) => { const r = ratio(t[a], t[b]); if (min === 4.5) least = Math.min(least, r); if (r < min) low.push(`${name}: ${a} on ${b} is ${r.toFixed(2)}, needs ${min}`); };
    for (const g of ['room', 'panel', 'raised']) { check('--ui-text', `--ui-${g}`, 4.5); check('--ui-soft', `--ui-${g}`, 4.5); } check('--ui-on-solid', '--ui-solid', 4.5); check('--ui-edge', '--ui-room', 3); check('--ui-edge', '--ui-panel', 3);
    const grounds = name === 'tracks' ? ['world'] : name === 'filings' ? ['bench'] : ['bench', 'world'];
    for (const g of grounds) { check(`--${g}-ink`, `--${g}`, 4.5); check(`--${g}-soft`, `--${g}`, 4.5); check(`--phys-going-${g}`, `--${g}`, 4.5); check(`--phys-push-${g}`, `--${g}`, 4.5); for (const c of ['plus', 'minus', 'field']) check(`--phys-${c}-${g}`, `--${g}`, 3); }
  }
  assert.deepEqual(low, []); console.log('lowest text contrast', least.toFixed(2));
});
test('the recommended interface has no hue: colour is left for the physics', () => {
  for (const [k, v] of Object.entries(base)) if (k.startsWith('--ui-')) { const c = rgb(v); assert.ok(Math.max(...c) - Math.min(...c) <= 16, `${k} ${v} is tinted`); }
});
