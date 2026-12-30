import assert from 'node:assert/strict';
import test from 'node:test';
import { Sea } from '@nablara/scene/sea';
import {
  CARGO,
  righting,
  SHIP,
  ShipSolver,
  type ShipState,
  shipAt,
  stackOf,
  swellAt,
  swellSlope,
} from '@nablara/sim/float';
import { waterAt } from '@nablara/sim/sea';
import { Color, MeshLambertMaterial, type Vector4 } from 'three';
import ship from '../src/ship/index.ts';
import { Load } from '../src/ship/model.ts';
import { BOW, BOX, DECK, EACH, FLOOR, filled, HALF, half, SLOTS, STERN, waterline } from '../src/ship/shape.ts';
import { ALONG, SMALL, swellNow, UNIT } from '../src/ship/size.ts';

const sea = (waves: typeof SMALL) =>
  new Sea({
    unit: UNIT,
    waves,
    roughness: 0.03,
    sun: [0, 1, 0],
    heaven: () => new Color(),
    haze: new Color(),
    swell: ALONG,
  });

test('the water at the hull is drawn as high as in the solver, at every wave height and every lean', () => {
  const water = sea([]);
  for (let waves = 0; waves <= 8; waves++) {
    const solver = new ShipSolver();
    const p = { boxes: 16000, top: 0, aside: 0, waves };
    solver.reset(p, 1);
    for (let i = 0; i < 50 * 40; i++) {
      solver.step();
      if (i % 97) continue;
      const s = solver.read({} as ShipState);
      water.swell(...swellNow(waves, s.wave));
      // What the shader gets: how close the crests are, half the height, and the turn.
      const { x: kx, y: kz, z: size, w: turn } = (water.material.uniforms.swell as { value: Vector4 }).value;
      const heave = swellAt(0, waves, s.wave);
      for (const z of [-150, 0, 60, 170]) {
        const { draught } = shipAt(p);
        const sides = waterline(z, s.lean, draught, (x) => swellAt(x, waves, s.wave) - heave);
        for (const x of sides) {
          const solved = swellAt(x, waves, s.wave);
          const drawn = UNIT * water.at(x / UNIT, z / UNIT, 0)[0];
          const shaded = UNIT * size * Math.cos((kx * x) / UNIT + (kz * z) / UNIT + turn);
          assert.ok(
            Math.abs(drawn - solved) < 1e-6 && Math.abs(shaded - solved) < 1e-6,
            `${waves} m: ${drawn}, ${solved}`,
          );
          // And there the hull is: turned back upright, this point lies on its side.
          const [sin, cos] = [Math.sin(s.lean), Math.cos(s.lean)];
          const y = solved - heave;
          const [across, up] = [x * cos - y * sin, x * sin + y * cos + draught];
          assert.ok(Math.abs(Math.abs(across) - half(z, up)) < 0.12, `${across} and ${half(z, up)}`);
        }
      }
    }
  }
});

test('the small drawn waves can’t tilt the ship, or be taken for the solver’s', () => {
  for (const { kx, kz } of SMALL) assert.ok((2 * Math.PI) / Math.hypot(kx, kz) < SHIP.wide);
  // How much the water leans from one side of the ship to the other, taken over its whole length.
  let most = 0;
  const waves = SMALL.map(({ kz, ...wave }) => ({ ...wave, ky: kz }));
  for (let time = 0; time < 60; time += 1.7) {
    let [tilt, n] = [0, 0];
    for (let z = STERN; z <= BOW; z += 7, n++)
      tilt += (waterAt(waves, HALF, z, time)[0] - waterAt(waves, -HALF, z, time)[0]) / SHIP.wide;
    most = Math.max(most, Math.abs(tilt / n));
  }
  // Even the lowest waves that one can set lean the water more than that.
  assert.ok(most < swellSlope(1, Math.PI / 2) / 3, `${most}`);
});

test('the arrows are as far apart as the push that turns the ship back is long', () => {
  // A plain box: the middle of its part under water, worked out from its shape, against what the solver uses.
  const p = { boxes: 20000, top: 1, aside: 0, waves: 0 };
  const { draught, middle } = shipAt(p);
  for (const lean of [-0.25, -0.05, 0.02, 0.1, 0.3]) {
    let [area, x, y] = [0, 0, 0];
    const strips = 4000;
    for (let i = 0; i < strips; i++) {
      const across = -HALF + (SHIP.wide * (i + 0.5)) / strips;
      const deep = draught + across * Math.tan(lean);
      area += deep;
      x += across * deep;
      y += (deep * deep) / 2;
    }
    const gap = (x / area) * Math.cos(lean) + (y / area - middle) * Math.sin(lean);
    assert.ok(Math.abs(gap - righting(lean, shipAt(p))) < 0.001, `${gap}`);
  }
});

test('the hull is as long, as wide and as high as in the solver, and every drawn box is inside it', () => {
  assert.equal(BOW - STERN, SHIP.long);
  let widest = 0;
  for (let z = STERN; z <= BOW; z++) widest = Math.max(widest, half(z, DECK));
  assert.equal(2 * widest, SHIP.wide);
  assert.equal(DECK, SHIP.high);
  for (const { x, y, z } of SLOTS)
    for (const end of [-1, 1])
      assert.ok(half(z + (end * BOX.long) / 2, Math.min(DECK, y - BOX.high / 2)) > Math.abs(x) + BOX.wide / 2);
});

test('the boxes are drawn as high as the solver takes them to be, and four in ten are heavy', () => {
  const load = new Load(new MeshLambertMaterial());
  for (let boxes = 1000; boxes <= CARGO.most; boxes += 1000) {
    const top = SLOTS[filled(boxes) - 1]?.y ?? 0;
    // The solver's stack begins at the bottom of the ship.
    assert.ok(Math.abs(top + BOX.high / 2 - (FLOOR + stackOf(boxes))) < 6, `${boxes}: ${top} m, ${stackOf(boxes)} m`);
    for (const where of [0, 0.5, 1]) {
      load.show(boxes, where);
      assert.ok(Math.abs(load.heavy / load.filled - 0.4) < 0.08, `${load.heavy} of ${load.filled}`);
    }
  }
  assert.equal(filled(0), 0);
  assert.equal(filled(CARGO.most), SLOTS.length);
  assert.equal(Math.round(EACH), 5);
  assert.match(ship.world.simplified.join(' '), /about five containers/);
});

test('it starts upright, and the page says which waves are only drawn', () => {
  assert.match(ship.world.simplified.join(' '), /small ones are just drawn/);
  const { start } = ship.world;
  assert.ok(shipAt(start).steady > 0);
});
