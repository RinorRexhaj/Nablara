import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, type DataTexture, SRGBColorSpace } from 'three';
import { Sheet } from '../src/pieces/surface.ts';

test('a sheet shows exactly the colours that three.js would give', () => {
  const sheet = new Sheet(256, 64, 1, 1);
  const out = { r: 0, g: 0, b: 0 };
  // One colour that is used again for every spot, as some scenes do. From quite dark to a bit too bright.
  const color = new Color();
  const light = (k: number) => (k % 16384) / 16384;
  const at = (i: number, j: number) =>
    color.setRGB(light(j * 256 + i), light((j * 256 + i) * 7) ** 4, 0.002 * light(i * 77));
  sheet.show((i, j) => [at(i, j), i / 255]);
  const { data } = (sheet.material.map as DataTexture).image;
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 256; i++) {
      at(i, j).getRGB(out as Color, SRGBColorSpace);
      const k = (j * 256 + i) * 4;
      const wanted = [out.r, out.g, out.b, i / 255].map((v) => Math.floor(v * 255));
      assert.deepEqual([...(data as Uint8Array).subarray(k, k + 4)], wanted, `${i} ${j}`);
    }
  sheet.show(() => [color.setRGB(1.2, 1, -0.1), 1]);
  assert.deepEqual([...(data as Uint8Array).subarray(0, 4)], [255, 255, 0, 255]);
});
