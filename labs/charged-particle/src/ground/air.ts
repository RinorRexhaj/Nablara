import { disposeOf, segments, token, type View, Viewpoint } from '@nablara/scene';
import { Ahead, billowing, levels, scatter, stars } from '@nablara/scene/pieces';
import { airAt, FLOOR, type Glow } from '@nablara/sim/aurora';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  Points,
  PointsMaterial,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from 'three';
import { type Column, FADES, heightAt, LINES, lasts, SEEN, shareAt, type Track, trackAt } from './column.ts';
import { NITROGEN } from './model.ts';

/** The column is this tall, in scene units, and its lines stand this far to both sides. */
const [TALL, SIDE] = [4, 2.4];
const VIEW: View = { name: 'Up close', from: [0.2, 0.17, 1], fit: [2.55, 2.2] };
/** Behind everything, and what the picture is cleared with. */
export const NIGHT = new Color('#040912');
/** Earth, in scene units. The column hangs over it as high as it does, about. Its surface is this far under the middle. */
const [EARTH, UNDER] = [90, 3.5];
/** One picture of the clouds is this wide. */
const CLOUDS = 30;
const upAt = (share: number) => (share - 0.5) * TALL;
/** The heights on the ruler, km, and where they are. */
export const HEIGHTS = [100, 150, 200, 300].map((km) => [km, new Vector3(0, upAt(shareAt(km)), 0)] as const);
/** Atoms that no electron hits. */
const QUIET = 150;
/** How big an atom is drawn, in scene units, and the least on a small screen, px. */
const [ATOM, LEAST] = [0.088, 6];
/** How far the two atoms of nitrogen are apart. */
const PAIR = 0.062;
/** An electron's trail is as long as it goes in so many seconds. */
const TRAIL = 0.42;
/** The soft light reaches this much higher than the ruler, as a share of the column, and is only this bright. */
const [OVER, DIM] = [0.3, 0.3];

/** The soft light is made of so many strips side by side, and its picture has so many heights. */
const [ACROSS, ROWS] = [72, 96];

const smooth = (v: number) => {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
};
/** Where the curtain is: how far behind the middle, for each place along it. */
const behind = (x: number) => 0.42 * Math.sin(1.2 * x + 0.5) + 0.14 * Math.sin(3.1 * x);
const lineAt = (line: number) => {
  const x = -SIDE + (2 * SIDE * line) / (LINES - 1);
  return [x, behind(x)] as const;
};

/** Draws a round picture from its middle to its edge. */
function round(paint: (pen: CanvasRenderingContext2D) => void): Texture {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = canvas.getContext('2d');
  if (pen) paint(pen);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}
/** A ball with the light from above. */
const ball = () =>
  round((pen) => {
    const shade = pen.createRadialGradient(24, 21, 2, 30, 30, 32);
    shade.addColorStop(0, '#ffffff');
    shade.addColorStop(0.45, '#c4c4c4');
    shade.addColorStop(1, '#5c5c5c');
    pen.fillStyle = shade;
    pen.arc(32, 32, 30, 0, 7);
    pen.fill();
  });
const ring = () =>
  round((pen) => {
    pen.strokeStyle = '#fff';
    pen.lineWidth = 4;
    pen.arc(32, 32, 28, 0, 7);
    pen.stroke();
  });
const spark = () =>
  round((pen) => {
    const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 10; i++) fade.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.6})`);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 64);
  });

/** Many round pictures that all face the viewer, each with a colour and a strength of its own. */
class Rounds extends Points<BufferGeometry, PointsMaterial> {
  private readonly at: BufferAttribute;
  private readonly paint: BufferAttribute;
  private used = 0;
  private readonly size: number;

  /** `size` in scene units, from edge to edge. */
  constructor(most: number, size: number, map: Texture, adds: boolean, order: number) {
    const geometry = new BufferGeometry();
    const numbers = (each: number) =>
      new BufferAttribute(new Float32Array(most * each), each).setUsage(DynamicDrawUsage);
    const [at, paint] = [numbers(3), numbers(4)];
    geometry.setAttribute('position', at).setAttribute('color', paint);
    const material = new PointsMaterial({ map, vertexColors: true, transparent: true, depthWrite: false });
    if (adds) material.blending = AdditiveBlending;
    material.addEventListener('dispose', () => map.dispose());
    super(geometry, material);
    this.at = at;
    this.paint = paint;
    this.size = size;
    this.frustumCulled = false;
    this.renderOrder = order;
  }

  /** Dots don't know how wide an angle the camera sees, so they are told. `times`: bigger than usual. */
  fit(camera: PerspectiveCamera, times: number): void {
    this.material.size = this.size * times * (camera.projectionMatrix.elements[5] as number);
  }
  wipe(): void {
    this.used = 0;
  }
  put(x: number, y: number, z: number, color: Color, strength: number): void {
    if (this.used >= this.at.count || strength <= 0.004) return;
    this.at.setXYZ(this.used, x, y, z);
    this.paint.setXYZW(this.used++, color.r, color.g, color.b, Math.min(1, strength));
  }
  show(): void {
    this.geometry.setDrawRange(0, this.used);
    this.at.needsUpdate = true;
    this.paint.needsUpdate = true;
  }
}

/** The trails of the electrons: thin upright strips that turn to the viewer, bright below and gone above. */
class Trails extends Mesh<BufferGeometry, MeshBasicMaterial> {
  private readonly at: BufferAttribute;
  private readonly paint: BufferAttribute;
  private readonly tint: Color;
  private used = 0;

  constructor(most: number, tint: Color, order: number) {
    const geometry = new BufferGeometry();
    const [at, paint] = [0, 1].map(() =>
      new BufferAttribute(new Float32Array(most * 18), 3).setUsage(DynamicDrawUsage),
    ) as [BufferAttribute, BufferAttribute];
    geometry.setAttribute('position', at).setAttribute('color', paint);
    const index: number[] = [];
    for (let i = 0; i < most; i++)
      for (const side of [0, 1]) index.push(...[0, 1, 3, 1, 4, 3].map((corner) => 6 * i + corner + side));
    geometry.setIndex(index);
    const looks = { vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide };
    super(geometry, new MeshBasicMaterial({ ...looks, blending: AdditiveBlending }));
    this.frustumCulled = false;
    this.renderOrder = order;
    this.at = at;
    this.paint = paint;
    this.tint = tint;
  }

  wipe(): void {
    this.used = 0;
  }
  /** `rx` and `rz` say which way is right for the viewer, and how wide it is. */
  put(x: number, z: number, top: number, end: number, rx: number, rz: number, strength: number): void {
    const { r, g, b } = this.tint;
    for (const y of [top, end])
      for (const side of [-1, 0, 1]) {
        const lit = y === end && side === 0 ? strength : 0;
        this.at.setXYZ(this.used, x + side * rx, y, z + side * rz);
        this.paint.setXYZ(this.used++, r * lit, g * lit, b * lit);
      }
  }
  show(): void {
    this.geometry.setDrawRange(0, this.used * 2);
    this.at.needsUpdate = true;
    this.paint.needsUpdate = true;
  }
}

/** The light of the whole sky, soft, behind the electrons and atoms that make it. */
class SoftLight extends Mesh<BufferGeometry, MeshBasicMaterial> {
  private readonly picture: DataTexture;
  private readonly colors = [token('--phys-glow'), token('--phys-glow-high'), token('--phys-glow-low')] as const;
  private readonly near = new Vector3();

  constructor() {
    const geometry = new BufferGeometry();
    const [at, uv, paint, index] = [[], [], [], []] as [number[], number[], number[], number[]];
    for (let j = 0; j <= ACROSS; j++) {
      const x = (2 * j) / ACROSS - 1;
      const uneven = 0.03 * (scatter(j >> 2, 3) - 0.5);
      for (const v of [0, 1]) {
        at.push(x * (SIDE + 1.6), upAt(v * (1 + OVER)), behind(x * (SIDE + 1.6)));
        uv.push(0.5, v + uneven);
        paint.push(1, 1, 1);
      }
      if (j < ACROSS) index.push(2 * j, 2 * j + 2, 2 * j + 1, 2 * j + 1, 2 * j + 2, 2 * j + 3);
    }
    geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(paint, 3).setUsage(DynamicDrawUsage));
    geometry.setIndex(index);
    const picture = new DataTexture(new Uint8Array(4 * ROWS), 1, ROWS, RGBAFormat);
    Object.assign(picture, { magFilter: LinearFilter, minFilter: LinearFilter });
    const looks = { transparent: true, depthWrite: false, side: DoubleSide, vertexColors: true };
    super(geometry, new MeshBasicMaterial({ ...looks, map: picture, blending: AdditiveBlending }));
    this.picture = picture;
    this.renderOrder = 2;
    this.frustumCulled = false;
  }

  /** Takes its colours from the physics. A height that takes up less of the picture shows its light closer together. */
  shine({ green, red, nitrogen }: Glow): void {
    const data = this.picture.image.data as Uint8Array;
    const color = new Color();
    for (let row = 0; row < ROWS; row++) {
      const share = ((row + 0.5) / ROWS) * (1 + OVER);
      const i = Math.floor(heightAt(share)) - FLOOR;
      const room = heightAt(share + 0.01) - heightAt(share - 0.01);
      const parts = [green[i] ?? 0, red[i] ?? 0, NITROGEN * (nitrogen[i] ?? 0)];
      color.setRGB(0, 0, 0);
      for (const [k, part] of parts.entries()) color.add(this.colors[k]?.clone().multiplyScalar(part * room) as Color);
      const most = Math.max(color.r, color.g, color.b, 1e-9);
      // As in a photo, dim light is drawn brighter than it is.
      color.multiplyScalar(Math.min(1, (most / 0.075) ** 0.6) / most);
      const ends = smooth(share / 0.05) * smooth((1 + OVER - share) / (2 * OVER));
      for (const [k, part] of [color.r, color.g, color.b].entries()) data[4 * row + k] = 255 * part * ends;
      data[4 * row + 3] = 255;
    }
    this.picture.needsUpdate = true;
  }

  /**
   * Rays that come and go along it. `seconds` in the sky itself. Where the viewer looks along it, it ends in a fold, and there
   * it gets thinner and thinner, or its end would be as sharp as that of a sheet of paper.
   */
  move(seconds: number, viewer: Vector3): void {
    const paint = this.geometry.getAttribute('color');
    for (let j = 0; j <= ACROSS; j++) {
      const x = (2 * j) / ACROSS - 1;
      const wave = (long: number, fast: number, salt: number) => {
        const at = j / long + fast * seconds;
        const [i, u] = [Math.floor(at), smooth(at - Math.floor(at))];
        return scatter(i, salt) * (1 - u) + scatter(i + 1, salt) * u;
      };
      const ends = smooth((1 - Math.abs(x)) / 0.45);
      const [at, before, next] = [x * (SIDE + 1.6), behind(x * (SIDE + 1.6) - 0.05), behind(x * (SIDE + 1.6) + 0.05)];
      const slope = (next - before) / 0.1;
      const [toX, toZ] = [viewer.x - at, viewer.z - (next + before) / 2];
      const facing = Math.abs(toZ - slope * toX) / (Math.hypot(1, slope) * viewer.distanceTo(this.near.set(at, 0, 0)));
      const light = DIM * smooth(facing) * ends * (0.25 + 0.55 * wave(2.4, 0.03, 8) + 0.5 * wave(5.3, -0.02, 9));
      paint.setXYZ(2 * j, light, light, light);
      paint.setXYZ(2 * j + 1, light, light, light);
    }
    paint.needsUpdate = true;
  }

  forget(): void {
    this.picture.dispose();
  }
}

/** Earth by night, far below: clouds in the moonlight, the light of the sky on them, and the thin air at its edge. */
class EarthBelow extends Group {
  private readonly lit: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly edge: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly middle = new Vector3(0, -UNDER - EARTH, 0);

  constructor() {
    super();
    const cap = new SphereGeometry(EARTH, 128, 48, 0, Math.PI * 2, 0, 0.62);
    // Looked at from straight above, the clouds keep their shape.
    const at = cap.getAttribute('position');
    const uv = cap.getAttribute('uv');
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / CLOUDS, at.getZ(i) / CLOUDS);
    const map = cloudy();
    const material = new MeshBasicMaterial({ map });
    material.addEventListener('dispose', () => map.dispose());
    const ground = new Mesh(cap, material);
    // The clouds under the lights shine back.
    const near = new SphereGeometry(EARTH + 0.01, 48, 24, 0, Math.PI * 2, 0, 0.2);
    const [places, paint] = [near.getAttribute('position'), [] as number[]];
    for (let i = 0; i < places.count; i++) {
      const far = Math.hypot(places.getX(i) / 1.5, places.getZ(i)) / 8;
      const light = 0.15 * Math.exp(-far * far);
      paint.push(light, light, light);
    }
    near.setAttribute('color', new Float32BufferAttribute(paint, 3));
    near.setAttribute(
      'uv',
      new Float32BufferAttribute(
        Array.from({ length: places.count }, (_, i) => [places.getX(i) / CLOUDS, places.getZ(i) / CLOUDS]).flat(),
        2,
      ),
    );
    this.lit = new Mesh(
      near,
      new MeshBasicMaterial({
        map,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.lit.renderOrder = 1;
    this.edge = haze();
    ground.position.copy(this.middle);
    this.lit.position.copy(this.middle);
    this.add(ground, this.lit, this.edge);
  }

  set light(color: Color) {
    this.lit.material.color.copy(color);
  }

  /** The thin air follows the edge of Earth, wherever that is for the viewer. */
  follow(camera: PerspectiveCamera): void {
    const away = camera.position.clone().sub(this.middle);
    const far = away.length();
    this.edge.position.copy(this.middle).addScaledVector(away.normalize(), (EARTH * EARTH) / far);
    this.edge.scale.setScalar(EARTH * Math.sqrt(1 - (EARTH / far) ** 2));
    this.edge.lookAt(camera.position);
  }
}

const CLOUDY = 1024;
/** The clouds take the longest of all to paint, so they are painted while the learner still looks at something else. */
export const cloudPicture = new Ahead(paintClouds);

function* paintClouds(): Generator<void, HTMLCanvasElement> {
  const size = CLOUDY;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  const plain = yield* billowing(size, [
    [3, 1],
    [7, 0.75],
    [17, 0.6],
    [37, 0.42],
    [79, 0.3],
    [173, 0.2],
  ]);
  const aside = yield* billowing(size, [
    [5, 1],
    [15, 0.4],
  ]);
  const along = yield* billowing(size, [
    [7, 1],
    [21, 0.4],
  ]);
  // The wind has pulled them out of shape, so that nobody sees the squares they are made from.
  const high = new Float32Array(size * size);
  const last = size - 1; // `size` is a power of two, so `& last` goes on at the other edge
  for (let y = 0, k = 0; y < size; y++) {
    if (y % 32 === 0) yield;
    for (let x = 0; x < size; x++, k++) {
      const [from, down] = [x + 70 * (aside[k] as number), y + 70 * (along[k] as number)];
      high[k] = plain[(Math.round(down) & last) * size + (Math.round(from) & last)] as number;
    }
  }
  const [low, top] = (yield* levels(high, [0.42, 0.98])) as [number, number];
  const picture = pen?.createImageData(size, size);
  if (!pen || !picture) return canvas;
  const { data } = picture;
  for (let k = 0; k < high.length; k++) {
    if (k % (32 * size) === 0) yield;
    const cloud = smooth(((high[k] as number) - low) / (top - low));
    data[4 * k] = 10 + 60 * cloud;
    data[4 * k + 1] = 19 + 72 * cloud;
    data[4 * k + 2] = 32 + 84 * cloud;
    data[4 * k + 3] = 255;
  }
  pen.putImageData(picture, 0, 0);
  return canvas;
}

function cloudy(): Texture {
  const map = new CanvasTexture(cloudPicture.now());
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** A flat ring with a radius of 1 inside, blue there and gone outside. */
function haze(): Mesh<BufferGeometry, MeshBasicMaterial> {
  const geometry = new BufferGeometry();
  const [at, paint, index] = [[], [], []] as [number[], number[], number[]];
  const rings = [
    [0.985, 0],
    [1, 0.85],
    [1.012, 0.5],
    [1.035, 0.17],
    [1.09, 0.04],
    [1.2, 0],
  ] as const;
  const around = 160;
  for (const [far, light] of rings)
    for (let i = 0; i <= around; i++) {
      const turn = (2 * Math.PI * i) / around;
      at.push(far * Math.cos(turn), far * Math.sin(turn), 0);
      paint.push(0.06 * light, 0.15 * light, 0.28 * light);
    }
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < around; i++) {
      const a = k * (around + 1) + i;
      const b = a + around + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(paint, 3));
  geometry.setIndex(index);
  const looks = { vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide };
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ ...looks, blending: AdditiveBlending }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

interface Quiet {
  oxygen: boolean;
  x: number;
  y: number;
  z: number;
  own: number;
}
/** Atoms that are only there: few high up and a crowd low down, and more and more single oxygen on the way up. */
function quiet(): Quiet[] {
  const all: Quiet[] = [];
  for (let i = 0; i < QUIET; i++) {
    let best: Quiet | null = null;
    let room = 0;
    // The one of a few places that is farthest from all others, so that they don't clump.
    for (let k = 0; k < 6; k++) {
      const [a, b, c] = [scatter(6 * i + k, 21), scatter(6 * i + k, 22), scatter(6 * i + k, 23)];
      const share = Math.log(1 - a * (1 - Math.exp(-1.7))) / -1.7;
      const { nitrogen, atoms } = airAt(heightAt(share));
      const x = (SIDE + 0.5) * (2 * b - 1);
      const place = { x, y: upAt(share), z: behind(x) + 1.5 * (c - 0.5) };
      const near = all.reduce(
        (least, one) => Math.min(least, Math.hypot(one.x - place.x, one.y - place.y, one.z - place.z)),
        9,
      );
      if (near < room) continue;
      room = near;
      // A little more oxygen than there is, or one would hardly find it low down.
      const oxygen = scatter(i, 24) < Math.sqrt(atoms) / (Math.sqrt(atoms) + Math.sqrt(nitrogen));
      best = { ...place, oxygen, own: scatter(i, 25) };
    }
    if (best) all.push(best);
  }
  return all;
}

/** One ball of the picture. They are drawn from the farthest to the nearest. */
interface Bead {
  x: number;
  y: number;
  z: number;
  color: Color;
  solid: number;
  far: number;
}

/** Draws "Up close": electrons come down the magnet's lines, and the atoms that they hit light up. */
export class AirScene {
  readonly scene = new Scene();
  private readonly viewpoint: Viewpoint;
  private readonly atoms = new Rounds(1400, ATOM, ball(), false, 4);
  private readonly rings = new Rounds(300, ATOM * 1.75, ring(), true, 6);
  private readonly lights = new Rounds(500, 0.42, spark(), true, 7);
  private readonly sparks = new Rounds(600, 0.15, spark(), true, 8);
  private readonly trails: Trails;
  private readonly soft = new SoftLight();
  private readonly earth = new EarthBelow();
  private readonly quiet = quiet();
  private readonly electron = token('--phys-minus-world');
  private readonly colors = {
    green: token('--phys-glow'),
    red: token('--phys-glow-high'),
    purple: token('--phys-glow-low'),
  };
  private readonly oxygen = new Color('#9db4c0');
  private readonly nitrogen = new Color('#5f7690');
  private readonly pale = new Color('#e8f2f6');
  private readonly mixed = new Color();
  private readonly right = new Vector3();
  private readonly toward = new Vector3();
  private beads: Bead[] = [];
  /** How much bigger than usual the atoms are, on a small screen. */
  private grown = 1;

  constructor(canvas: HTMLElement, changed: () => void, settled: () => void) {
    this.viewpoint = new Viewpoint(
      canvas,
      { views: [VIEW], middle: [0, 0, 0], nearest: 3, farthest: 11, fromBelow: false },
      changed,
      settled,
    );
    this.trails = new Trails(24, this.electron, 5);
    const lines = segments(
      Array.from({ length: LINES }, (_, i) => {
        const [x, z] = lineAt(i);
        return [new Vector3(x, upAt(-0.04), z), new Vector3(x, upAt(1.12), z)];
      }).flat(),
      token('--phys-field-world'),
      0.28,
    );
    lines.renderOrder = 3;
    lines.material.depthWrite = false;
    const night = stars(1500, 92, new Color(0xffffff));
    this.scene.add(night, this.earth, this.soft, lines, this.atoms, this.trails, this.rings, this.lights, this.sparks);
  }

  get camera(): PerspectiveCamera {
    return this.viewpoint.camera as PerspectiveCamera;
  }
  get turned(): boolean {
    return this.viewpoint.current !== 0;
  }
  show(): void {
    this.viewpoint.show(0);
  }
  /** Whether a press on the canvas is meant for this scene. */
  set awake(awake: boolean) {
    this.viewpoint.awake = awake;
  }
  /** How much closer it looks than the learner chose. */
  set zoom(zoom: number) {
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
  }
  axes() {
    return this.viewpoint.axes();
  }
  resize(width: number, height: number): void {
    this.viewpoint.resize(width, height);
    this.grown = Math.max(1, LEAST / (ATOM * (height / 2 / VIEW.fit[1])));
  }
  /** Takes its colours from the sky as it is now. */
  shine(sky: Glow, tint: Color): void {
    this.soft.shine(sky);
    this.earth.light = tint;
  }

  /** `time`: seconds watched. `faster`: how many times faster the sky runs. */
  draw(column: Column, time: number, faster: number): void {
    const { atoms, rings, lights, sparks, trails, camera } = this;
    this.earth.follow(camera);
    this.soft.move(time * faster, camera.position);
    camera.updateMatrixWorld();
    this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    this.toward.setFromMatrixColumn(camera.matrixWorld, 2);
    for (const one of [atoms, rings, lights, sparks]) one.fit(camera, this.grown);
    for (const one of [rings, lights, sparks, trails]) one.wipe();
    this.beads.length = 0;
    for (const { x, y, z, oxygen, own } of this.quiet) {
      const sway = (k: number) => 0.035 * Math.sin(time * (0.5 + 0.4 * own) + 9 * own + k);
      this.molecule(
        oxygen,
        x + sway(0),
        y + sway(2),
        z + sway(4),
        own,
        time,
        oxygen ? this.oxygen : this.nitrogen,
        0.85,
      );
    }
    for (const track of column.tracks) this.follow(track, time);
    this.beads.sort((a, b) => a.far - b.far);
    atoms.wipe();
    for (const { x, y, z, color, solid } of this.beads) atoms.put(x, y, z, color, solid);
    for (const one of [atoms, rings, lights, sparks, trails]) one.show();
  }

  dispose(): void {
    this.viewpoint.dispose();
    this.soft.forget();
    disposeOf(this.scene);
  }

  private bead(x: number, y: number, z: number, color: Color, solid: number): void {
    const { toward } = this;
    this.beads.push({ x, y, z, color, solid, far: x * toward.x + y * toward.y + z * toward.z });
  }

  /** Oxygen is one ball. Nitrogen is two, and they turn slowly. */
  private molecule(
    oxygen: boolean,
    x: number,
    y: number,
    z: number,
    own: number,
    time: number,
    color: Color,
    solid: number,
  ): void {
    if (oxygen) {
      this.bead(x, y, z, color, solid);
      return;
    }
    const pair = PAIR * this.grown;
    const [around, up] = [20 * own + time * (0.5 + own), 1.6 * scatter(own * 1000, 5) - 0.8];
    const out = (pair / 2) * Math.sqrt(1 - up * up);
    const [dx, dy, dz] = [out * Math.cos(around), (pair / 2) * up, out * Math.sin(around)];
    this.bead(x + dx, y + dy, z + dz, color, solid);
    this.bead(x - dx, y - dy, z - dz, color, solid);
  }

  private follow(track: Track, time: number): void {
    const [x, z] = lineAt(track.line);
    const [end, since] = [lasts(track), time - track.start];
    if (since > 0 && since < end + TRAIL) {
      const [at, tail] = [upAt(trackAt(track, since)), upAt(trackAt(track, since - TRAIL))];
      const left = since < end ? 1 : 1 - (since - end) / TRAIL;
      this.trails.put(x, z, tail, at, this.right.x * 0.03, this.right.z * 0.03, left);
      this.sparks.put(x, at, z, this.electron, left);
      if (since < end) this.sparks.put(x, at, z, this.pale, 0.9);
    }
    for (const atom of track.atoms) {
      const { gas, shines, share, comes, hit, ends, goes, own } = atom;
      if (time < comes || time > goes) continue;
      // Nitrogen that is hit hands its energy to an atom of oxygen nearby, and that shines green.
      // Where many are hit close together, they take more room around the line.
      const crowd = 1 + 1.5 * smooth(1 - share / 0.42);
      const near = crowd * (shines === 'green' ? 0.12 + 0.2 * own[1] : 0.06 + 0.1 * own[1]);
      const turn = 2 * Math.PI * own[0];
      const [ax, ay, az] = [x + near * Math.cos(turn), upAt(share) + 0.05 * (own[2] - 0.5), z + near * Math.sin(turn)];
      const solid = smooth((time - comes) / 0.6) * smooth((goes - time) / 0.8);
      const oxygen = gas === 'oxygen';
      const color = oxygen ? this.oxygen : this.nitrogen;
      // A wait that is over at once isn't shown as one.
      const waits = oxygen && ends - hit > 1.01 * SEEN;
      const struck = time - hit;
      const after = time - ends;
      const { mixed } = this;
      let shown = color;
      if (struck > 0 && struck < SEEN) this.sparks.put(ax, ay, az, this.pale, (0.5 / crowd ** 2) * (1 - struck / SEEN));
      if (struck > 0 && after < 0) {
        shown = mixed.copy(color).lerp(this.pale, 0.75).clone();
        if (waits) this.rings.put(ax, ay, az, this.pale, 0.75 * smooth(struck / 0.1));
      } else if (after >= 0 && after < FADES) {
        const light = smooth(after / 0.05) * (1 - after / FADES) ** 1.6;
        if (shines) {
          const tint = this.colors[shines];
          shown = mixed
            .copy(color)
            .lerp(tint, Math.min(1, 2 * light))
            .clone();
          this.lights.put(ax, ay, az, tint, (0.9 / crowd ** 2) * light);
          this.sparks.put(ax, ay, az, tint, light / crowd);
        } else if (waits) this.rings.put(ax, ay, az, this.pale, 0.75 * Math.max(0, 1 - after / 0.15));
      }
      this.molecule(oxygen, ax, ay, az, own[2], time, shown, solid);
    }
  }
}
