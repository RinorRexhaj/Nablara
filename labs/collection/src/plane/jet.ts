import { type BufferGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, SphereGeometry, Vector2 } from 'three';
import { plate } from '../shared/shapes.ts';

/**
 * An airliner of our own, 1.6 units long, that looks toward +x. `skin` is the part that is metal or plastic. The solver has the
 * same body and wings in pieces.
 */
export function jet(): { skin: BufferGeometry[]; glass: BufferGeometry[]; dark: BufferGeometry[] } {
  // The body, from the tail to the nose.
  const outline = [
    [0.012, -0.84],
    [0.035, -0.8],
    [0.066, -0.68],
    [0.096, -0.52],
    [0.114, -0.36],
    [0.12, -0.2],
    [0.12, 0.5],
    [0.116, 0.6],
    [0.104, 0.68],
    [0.083, 0.745],
    [0.055, 0.785],
    [0.026, 0.805],
    [0, 0.81],
  ].map(([r = 0, x = 0]) => new Vector2(r, x));
  const body = new LatheGeometry(outline, 28).rotateZ(-Math.PI / 2);
  // The tail points up a little, so that the belly doesn't touch the runway.
  const at = body.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const back = Math.max(0, -0.3 - at.getX(i));
    at.setY(i, at.getY(i) + 0.26 * back ** 2);
  }
  body.computeVertexNormals();
  const wing = (side: number, root: number, tip: number, span: number, back: number, thick: number, rise: number) =>
    plate(
      [
        [root / 2, 0],
        [root / 2 - back * 0.34, span * 0.34],
        [root / 2 - back, span],
        [root / 2 - back - tip, span],
        [-root / 2 - back * 0.02, span * 0.34],
        [-root / 2, 0],
      ],
      thick,
    ).rotateX(side * (Math.PI / 2 - rise));
  const sides = [-1, 1];
  const winglet = (side: number) =>
    plate(
      [
        [0.06, 0],
        [-0.03, 0.13],
        [-0.08, 0.13],
        [-0.075, 0],
      ],
      0.012,
    ).translate(-0.29, 0.06, side * 0.945);
  const engine = (side: number) =>
    new LatheGeometry(
      [
        [0.03, -0.13],
        [0.045, -0.12],
        [0.062, -0.02],
        [0.066, 0.08],
        [0.06, 0.12],
        [0.05, 0.125],
      ].map(([r = 0, x = 0]) => new Vector2(r, x)),
      18,
    )
      .rotateZ(-Math.PI / 2)
      .translate(0.13, -0.095, side * 0.34);
  // Windows lie a hair outside the skin, on both sides.
  const panes = sides.flatMap((side) =>
    Array.from({ length: 19 }, (_, i) =>
      new PlaneGeometry(0.018, 0.028)
        .rotateY(side > 0 ? 0 : Math.PI)
        .rotateX(side * -0.3)
        .translate(0.52 - i * 0.05, 0.036, side * 0.1158),
    ),
  );
  const cockpit = new SphereGeometry(0.1035, 16, 6, Math.PI * 0.66, Math.PI * 0.68, Math.PI * 0.26, Math.PI * 0.15)
    .scale(1.25, 1, 1)
    .translate(0.628, 0.012, 0);
  return {
    skin: [
      body,
      ...sides.flatMap((side) => [
        wing(side, 0.4, 0.13, 0.95, 0.42, 0.024, 0.085).translate(0, -0.045, 0),
        wing(side, 0.2, 0.08, 0.36, 0.17, 0.016, 0.06).translate(-0.68, 0.05, 0),
        winglet(side),
        engine(side),
      ]),
      plate(
        [
          [0.2, 0],
          [0.06, 0.06],
          [-0.12, 0.36],
          [-0.25, 0.36],
          [-0.19, 0],
        ],
        0.02,
      ).translate(-0.58, 0.07, 0),
    ],
    glass: [...panes, cockpit],
    dark: sides.map((side) =>
      new CylinderGeometry(0.05, 0.05, 0.01, 18).rotateZ(Math.PI / 2).translate(0.245, -0.095, side * 0.34),
    ),
  };
}
