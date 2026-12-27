import { Land, type LandModel } from '@nablara/scene/land';
import { clouds, scatter } from '@nablara/scene/pieces';
import {
  CanvasTexture,
  CubeCamera,
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MixOperation,
  type Object3D,
  type PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  WebGLCubeRenderTarget,
} from 'three';
import { SKY } from './rink.ts';

/** How much of the lake one picture shows, m: the whole of it, and the part where the skater turns. */
const [ALL, NEAR] = [48, 6.6];

type Pen = CanvasRenderingContext2D;
/** A picture with `wide` metres of ice, drawn in metres around the skater. */
function picture(wide: number, size: number, draw: (pen: Pen) => void): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.scale(size / wide, size / wide);
    pen.translate(wide / 2, wide / 2);
    pen.lineCap = pen.lineJoin = 'round';
    draw(pen);
  }
  return new CanvasTexture(canvas);
}
/** Such a picture, lying on the ice. */
function sheet(wide: number, y: number, draw: (pen: Pen) => void): Mesh<PlaneGeometry, MeshLambertMaterial> {
  const map = picture(wide, 1024, draw);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const material = new MeshLambertMaterial({ map, transparent: true, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  const mesh = new Mesh(new PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

/** A line that turns a little at every step, as a crack does. */
function crack(
  pen: Pen,
  n: number,
  x: number,
  z: number,
  turn: number,
  steps: number,
  step: number,
  wide: number,
): void {
  let [px, pz, to] = [x, z, turn];
  for (let k = 0; k < steps; k++) {
    to += 0.9 * (scatter(n * 40 + k, 61) - 0.5);
    const [qx, qz] = [px + step * Math.cos(to), pz + step * Math.sin(to)];
    pen.lineWidth = wide * (1 - (0.8 * k) / steps);
    pen.beginPath();
    pen.moveTo(px, pz);
    pen.lineTo(qx, qz);
    pen.stroke();
    if (wide > 0.02 && scatter(n * 40 + k, 62) > 0.72)
      crack(pen, n * 7 + k, qx, qz, to + (scatter(k, 63) > 0.5 ? 1.1 : -1.1), steps >> 1, step * 0.6, wide * 0.5);
    [px, pz] = [qx, qz];
  }
}

/**
 * Thin snow that the wind has blown over the ice: long, flat patches, more of them toward the shore. `color` is an RGB triple,
 * and `strong` how much of it lies there.
 */
function drifts(pen: Pen, color: string, strong: number): void {
  for (let i = 0; i < 420; i++) {
    const [turn, far] = [6.3 * scatter(i, 1), 2.2 + 21 * scatter(i, 2) ** 0.6];
    const long = 0.7 + 3.4 * scatter(i, 3) ** 2;
    pen.save();
    pen.translate(far * Math.cos(turn), far * Math.sin(turn));
    pen.rotate(0.5 + 0.5 * (scatter(i, 4) - 0.5));
    pen.scale(1, 0.12 + 0.16 * scatter(i, 10));
    const snow = pen.createRadialGradient(0, 0, 0, 0, 0, long);
    snow.addColorStop(0, `rgba(${color},${strong * (0.1 + 0.03 * far) * (0.4 + 0.6 * scatter(i, 11))})`);
    snow.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = snow;
    pen.fillRect(-long, -long, 2 * long, 2 * long);
    pen.restore();
  }
}

function drawIce(pen: Pen): void {
  // Dark and clear in the middle, and paler where it is thin over the shore.
  const base = pen.createRadialGradient(0, 0, 3, 0, 0, 22);
  base.addColorStop(0, '#93adb9');
  base.addColorStop(0.6, '#a0b8c3');
  base.addColorStop(1, '#c9d9e1');
  pen.fillStyle = base;
  pen.fillRect(-ALL, -ALL, 2 * ALL, 2 * ALL);
  drifts(pen, '248,251,255', 1);
  pen.strokeStyle = 'rgba(226,241,250,.5)';
  for (let i = 0; i < 16; i++)
    crack(pen, i, 36 * (scatter(i, 5) - 0.5), 32 * (scatter(i, 6) - 0.5), 6.3 * scatter(i, 7), 14, 0.9, 0.09);
  // It is clear only around the skater, whose mirror image shows there. Farther out it hides the bed of the lake.
  const clear = pen.createRadialGradient(0, 0, 1.8, 0, 0, 3.4);
  clear.addColorStop(0, 'rgba(0,0,0,.22)');
  clear.addColorStop(1, 'rgba(0,0,0,0)');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = clear;
  pen.fillRect(-4, -4, 8, 8);
}

/** How much of what is around the ice throws back, as a grey: more farther out, where one looks at it flatter, and none from snow. */
function drawShine(pen: Pen): void {
  const flat = pen.createRadialGradient(0, 0, 0, 0, 0, 20);
  flat.addColorStop(0, '#2c2c2c');
  flat.addColorStop(0.25, '#4e4e4e');
  flat.addColorStop(1, '#9a9a9a');
  pen.fillStyle = flat;
  pen.fillRect(-ALL, -ALL, 2 * ALL, 2 * ALL);
  drifts(pen, '0,0,0', 1.1);
}

/** A cut of a blade: part of a circle that begins and ends as thin as a hair. */
function cut(pen: Pen, x: number, z: number, r: number, from: number, long: number, wide: number, color: string): void {
  const pieces = 14;
  for (let k = 0; k < pieces; k++) {
    const press = Math.sin((Math.PI * (k + 0.5)) / pieces) ** 0.7;
    pen.strokeStyle = `rgba(${color},${0.75 * press})`;
    pen.lineWidth = wide * (0.35 + 0.65 * press);
    pen.beginPath();
    pen.arc(x, z, r, from + (long * k) / pieces, from + (long * (k + 1)) / pieces);
    pen.stroke();
  }
}

function drawMarks(pen: Pen): void {
  pen.lineCap = 'butt';
  // Cracks run through the ice here too.
  pen.strokeStyle = 'rgba(232,245,252,.45)';
  for (let i = 0; i < 5; i++)
    crack(pen, 50 + i, 6 * (scatter(i, 15) - 0.5), 6 * (scatter(i, 16) - 0.5), 6.3 * scatter(i, 17), 12, 0.26, 0.018);
  // Skaters who were here before. Fresh cuts are white, and old ones have frozen over.
  for (let i = 0; i < 130; i++) {
    const [r, from] = [0.7 + 6 * scatter(i, 21) ** 2, 6.3 * scatter(i, 22)];
    const [turn, far] = [6.3 * scatter(i, 23), 2.7 * Math.sqrt(scatter(i, 24))];
    const [x, z] = [far * Math.cos(turn) - r * Math.cos(from), far * Math.sin(turn) - r * Math.sin(from)];
    const fresh = scatter(i, 25) > 0.7;
    const long = (0.5 + 1.5 * scatter(i, 27)) / r;
    cut(pen, x, z, r, from - long / 2, long, fresh ? 0.011 : 0.007, fresh ? '255,255,255' : '222,238,247');
  }
  // Where the spin is: small circles, one over the other, and the snow that the blade has scraped off.
  const dust = pen.createRadialGradient(0, 0, 0.05, 0, 0, 0.42);
  dust.addColorStop(0, 'rgba(255,255,255,.5)');
  dust.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = dust;
  pen.fillRect(-0.5, -0.5, 1, 1);
  for (let i = 0; i < 30; i++)
    cut(
      pen,
      0.05 * (scatter(i, 8) - 0.5),
      0.05 * (scatter(i, 9) - 0.5),
      0.05 + 0.17 * scatter(i, 10),
      6.3 * scatter(i, 12),
      3 + 3 * scatter(i, 13),
      0.009,
      '255,255,255',
    );
  pen.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 260; i++) {
    const [turn, far] = [6.3 * scatter(i, 31), 0.1 + 0.55 * scatter(i, 32) ** 2];
    const size = 0.004 + 0.007 * scatter(i, 33);
    pen.fillRect(far * Math.cos(turn), far * Math.sin(turn), size, size);
  }
  const edge = pen.createRadialGradient(0, 0, NEAR * 0.3, 0, 0, NEAR * 0.49);
  edge.addColorStop(0, '#0000');
  edge.addColorStop(1, '#000');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = edge;
  pen.fillRect(-NEAR, -NEAR, 2 * NEAR, 2 * NEAR);
}

/** The directions that the mirror's picture is taken in, as the sides of its cube. The ice never throws back what is below it. */
const SIDES = [[0, 1], [4, 5], [2]] as const;

/**
 * Lets the ice mirror what stands around the lake. That never moves, so its picture is taken once, from the middle of the lake.
 * It takes the first three frames, because all directions at once would be too much for one. `redraw` asks for the next frame.
 * `lake` is all that stands around it, and nothing else in the scene shows but the sky.
 */
function mirror(
  ice: Mesh<PlaneGeometry, MeshLambertMaterial>,
  marks: Object3D,
  lake: Object3D,
  redraw: () => void,
): void {
  const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType });
  const shine = picture(ALL, 256, drawShine);
  const { material } = ice;
  Object.assign(material, { envMap: target.texture, specularMap: shine, combine: MixOperation, reflectivity: 0 });
  material.addEventListener('dispose', () => {
    target.dispose();
    shine.dispose();
  });
  const eye = new CubeCamera(0.5, 400, target);
  eye.position.y = 0.3;
  let turn = 0;
  ice.onBeforeRender = (renderer, scene) => {
    const sides = SIDES[turn++];
    if (!sides) {
      ice.onBeforeRender = () => {};
      return;
    }
    if (turn === 1) {
      eye.coordinateSystem = renderer.coordinateSystem;
      eye.updateCoordinateSystem();
      eye.updateMatrixWorld();
    }
    const stays = (one: Object3D) => one === lake || one.name === 'sky' || 'isLight' in one;
    const hidden = [ice, marks, ...scene.children.filter((one) => !stays(one))].filter(({ visible }) => visible);
    const [again, before] = [renderer.shadowMap.autoUpdate, renderer.getRenderTarget()];
    for (const one of hidden) one.visible = false;
    renderer.shadowMap.autoUpdate = false;
    for (const side of sides) {
      renderer.setRenderTarget(target, side);
      renderer.render(scene, eye.children[side] as PerspectiveCamera);
    }
    renderer.setRenderTarget(before);
    renderer.shadowMap.autoUpdate = again;
    for (const one of hidden) one.visible = true;
    if (turn === SIDES.length) material.reflectivity = 1;
    redraw();
  };
}

/** A frozen lake between snowy mountains. The ice lets everything that stands on it shine through from below. */
export function lake(model: LandModel, redraw: () => void): Group {
  // Dark water under the ice, deeper than the mirror image of the skater reaches.
  const water = new Mesh(new PlaneGeometry(ALL, ALL).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x5b7a88 }));
  water.position.y = -2.1;
  const land = new Land(model, { unit: 1, apart: [0, 0] });
  const ice = sheet(ALL, 0, drawIce);
  const marks = sheet(NEAR, 0.002, drawMarks);
  const all = new Group().add(land, water, ice, marks, clouds(SKY, { base: '#d3e0ea' }));
  mirror(ice, marks, all, redraw);
  return all;
}
