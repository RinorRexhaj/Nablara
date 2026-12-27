import type { SceneMaker } from '@nablara/lab/kit';
import { HeightField, Sheet } from '@nablara/scene/pieces';
import { pure } from '@nablara/sim/colour';
import { brightness, type WaveParams, type WaveState } from '@nablara/sim/slits';
import { BoxGeometry, Color } from 'three';

/** The wall stands at x = WALL and the screen at x = END. Slits and waves are drawn much larger than they are. */
const [LEFT, WALL, END] = [-2.9, -1.1, 2.5];
const DEEP = 3.6;
const [COLUMNS, ROWS] = [190, 100];
const WAVES = 0.17 / 540e-9;
const SLITS = 0.95 / 50e-6;
const HOLE = 0.2;
/** Light spreads out behind a slit as if the slit were this wide. */
const FAN = 0.3;

const idea: SceneMaker<WaveParams, WaveState> = (kit) => {
  kit.light([-3, 5, 2]);
  const water = new HeightField(COLUMNS, ROWS, END - LEFT, DEEP, kit.color('ground'));
  water.position.x = (LEFT + END) / 2;
  kit.add(water);
  const wall = [0, 1, 2].map(() => kit.solid({ ink: [new BoxGeometry(0.07, 0.6, 1)] }, { edge: null }));
  const plug = kit.solid({ shade: [new BoxGeometry(0.09, 0.6, HOLE)] }, { edge: null });
  const screen = new Sheet(240, 1, DEEP, 1.15, { opacity: 1 });
  screen.position.set(END + 0.04, 0.38, 0);
  screen.rotation.y = -Math.PI / 2;
  kit.add(screen);
  kit.solid({ ink: [new BoxGeometry(0.05, 1.25, DEEP + 0.1).translate(END + 0.09, 0.38, 0)] }, { edge: null });
  const size = COLUMNS * ROWS;
  const [sine, cosine] = [new Float32Array(size), new Float32Array(size)];
  const [low, high, paint] = [new Color(), new Color(), new Color()];
  let shown = '';
  return {
    draw(s, p) {
      const [length, apart] = [p.wave * WAVES, p.apart * SLITS];
      const slits = p.open > 1 ? [-apart / 2, apart / 2] : [-apart / 2];
      const k = (2 * Math.PI) / length;
      const now = `${p.wave} ${p.apart} ${p.open}`;
      if (now !== shown) {
        shown = now;
        high.setRGB(...pure(p.wave * 1e9));
        low.copy(kit.color('ground')).lerp(high, 0.05);
        // Waves from each slit, one half swing for the phase and one for a quarter turn later. Together they give any time.
        for (let j = 0; j < ROWS; j++)
          for (let i = 0; i < COLUMNS; i++) {
            const n = j * COLUMNS + i;
            const [x, z] = [LEFT + ((END - LEFT) * i) / (COLUMNS - 1), DEEP * (j / (ROWS - 1) - 0.5)];
            let [a, b] = [0, 0];
            if (x < WALL) [a, b] = [Math.cos(k * (x - WALL)), Math.sin(k * (x - WALL))];
            else
              for (const at of slits) {
                const r = Math.hypot(x - WALL, z - at);
                // Less light goes to the sides, just as on the screen.
                const side = (Math.PI * FAN * (z - at)) / Math.max(0.1, r) / length;
                const much = (0.72 * Math.sin(side || 1e-6)) / (side || 1e-6) / Math.sqrt(Math.max(0.16, r));
                a += much * Math.cos(k * r);
                b += much * Math.sin(k * r);
              }
            cosine[n] = a;
            sine[n] = b;
          }
        // The wall in three pieces, and a plug in the closed slit.
        const [inner, outer] = [apart / 2 - HOLE / 2, apart / 2 + HOLE / 2];
        const [a, b, c] = wall;
        a?.scale.set(1, 1, DEEP / 2 - outer);
        a?.position.set(WALL, 0.12, -(DEEP / 2 + outer) / 2);
        b?.scale.set(1, 1, 2 * inner);
        b?.position.set(WALL, 0.12, 0);
        c?.scale.set(1, 1, DEEP / 2 - outer);
        c?.position.set(WALL, 0.12, (DEEP / 2 + outer) / 2);
        plug.visible = p.open < 2;
        plug.position.set(WALL, 0.12, apart / 2);
        const at = { apart, wave: length, open: p.open };
        const dark = kit.color('ink');
        screen.show((i) => {
          const z = (i / 239 - 0.5) * DEEP;
          const off = p.open > 1 ? 0 : -apart / 2;
          const light = brightness(z - off, at, FAN, END - WALL) * (p.open > 1 ? 1 : 2.2);
          return [paint.copy(dark).lerp(high, Math.min(1, light) ** 0.7), 1];
        });
      }
      const [c, d] = [Math.cos(s.phase), Math.sin(s.phase)];
      water.shape((i, j) => {
        const n = j * COLUMNS + i;
        return 0.07 * ((cosine[n] ?? 0) * c + (sine[n] ?? 0) * d);
      });
      water.color((i, j) => {
        const n = j * COLUMNS + i;
        const up = (cosine[n] ?? 0) * c + (sine[n] ?? 0) * d;
        return paint.copy(low).lerp(high, Math.max(0, Math.min(0.95, up * 0.85)));
      });
    },
  };
};
export default idea;
