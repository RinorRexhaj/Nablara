import { flight } from './ride.ts';

export interface Place {
  x: number;
  y: number;
  radius: number;
}
/** The parts of OpeningScene that the transitions move. Some are private there: a real version would give them a proper way in. */
export interface Live {
  split: number;
  redraw(): void;
  options: { place(width: number, height: number): Place; onDraw(): void };
  resize(width: number, height: number): void;
  camera: Camera;
  markedScale: number;
  drawn: Half;
  real: Half;
  stage: { width: number; height: number };
}
interface Half {
  going: Arrow;
  push: Arrow;
  scene: { children: Part[] };
}
interface Part {
  scale: { setScalar(size: number): void };
  material: { transparent: boolean; opacity: number; needsUpdate: boolean };
}
interface Arrow {
  point(at: unknown, radius: number, direction: unknown, length: number): void;
}
export interface Camera {
  position: { x: number; y: number; z: number; set(x: number, y: number, z: number): void };
  up: { set(x: number, y: number, z: number): void };
  fov: number;
  view: { offsetX: number; offsetY: number };
  lookAt(x: number, y: number, z: number): void;
  updateProjectionMatrix(): void;
}
interface Page {
  page: HTMLElement;
  picture: HTMLElement;
  narrow: MediaQueryList;
  reducedMotion: boolean;
  place(width: number, height: number): Place;
  live(): Live | null;
}

/** Where Earth is in the card's picture, as shares of that picture's width. Measured on the still. */
const EARTH_IN_CARD = { x: 0.664, belowMiddle: -0.015, radius: 0.115 };
/** The prototype's own strip at the bottom. The same height is in ways.css. */
const STRIP = 52;
/** The sidebar is this wide, and there only on large screens. Both are in platform.css. */
const SIDEBAR = 248;
/** When the line gets this far, the Nablara name is on the night side and has to turn white. */
const NAME = 110;
const hasSidebar = matchMedia('(min-width: 1000px) and (min-height: 521px)');

export const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Starts at rest, is quickly on its way, and comes in gently. */
const quick = (t: number) => 1 - (1 - t) ** 2.6 * (1 + 2.6 * t);
export const between = (from: number, to: number, t: number) => from + (to - from) * t;

export function setUp(opening: Page): void {
  const link = document.querySelector<HTMLAnchorElement>('.words .btn.main');
  if (!link) return;
  let skip = false;
  let leaving = false;

  link.addEventListener('click', async (event) => {
    const live = opening.live();
    // Without motion, without 3D or in a new tab it stays an ordinary link.
    if (event.ctrlKey || event.metaKey || event.shiftKey || opening.reducedMotion || !live) return;
    event.preventDefault();
    if (leaving) return;
    leaving = true;
    const way = sessionStorage.way ?? 'line';
    opening.page.classList.add('leaving', `by-${way}`);
    // The line on the page follows the picture that was just drawn, or it would run a frame ahead of it.
    const { onDraw } = live.options;
    live.options.onDraw = () => {
      onDraw();
      opening.page.style.setProperty('--split', `${live.split * 100}%`);
    };
    const ways = { line: byLine, card: byCard, ride: byRide, all: byLineThenEarth };
    await ways[way as keyof typeof ways](opening, live, animate);
    sessionStorage.arriving = way;
    location.href = link.href;
  });

  // A press or a key while it plays goes straight on.
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => (skip = leaving), { capture: true });
  // Coming back with the browser's Back button would show the last frame.
  addEventListener('pageshow', ({ persisted }) => persisted && location.reload());

  function animate(milliseconds: number, draw: (t: number) => void): Promise<void> {
    const length = milliseconds * Number(sessionStorage.slow ?? 1);
    return new Promise((done) => {
      let start: number | null = null;
      const tick = (now: number) => {
        start ??= now;
        const t = skip ? 1 : Math.min(1, (now - start) / length);
        draw(t);
        opening.live()?.redraw();
        // One more frame at the end, so that the scene has drawn the last step before the page is left.
        requestAnimationFrame(t < 1 ? tick : () => done());
      };
      requestAnimationFrame(tick);
    });
  }
}

type Animate = (milliseconds: number, draw: (t: number) => void) => Promise<void>;

/** What the line has passed is gone, and what is left of the words fades, so that none of them stops half cut. */
function wipeWords({ page, picture }: Page, split: number, end: number): void {
  const { left, width } = picture.getBoundingClientRect();
  const line = left + width * split;
  for (const element of page.querySelectorAll<HTMLElement>('.words, .tools')) {
    const box = element.getBoundingClientRect();
    const stop = left + width * end;
    element.style.opacity = String(Math.min(1, Math.max(0, (line - stop) / (box.right - stop)) * 1.3 - 0.3));
    element.style.clipPath = `inset(-20px ${Math.max(-20, box.right - line)}px -20px -20px)`;
  }
}

/** 1. The line sweeps the drawing away and stops where the sidebar begins. */
async function byLine(opening: Page, live: Live, animate: Animate): Promise<void> {
  const from = live.split;
  const to = hasSidebar.matches ? SIDEBAR / opening.picture.clientWidth : 0;
  await animate(opening.narrow.matches ? 420 : 640, (t) => {
    const split = between(from, to, quick(t));
    live.split = split;
    if (!opening.narrow.matches) wipeWords(opening, split, to);
    if (!opening.narrow.matches && split * innerWidth < NAME) opening.page.classList.add('all-real');
  });
}

/** 2. The line goes to the middle and Earth to its place in the card. The browser then shrinks the picture into the card. */
async function byCard(opening: Page, live: Live, animate: Animate): Promise<void> {
  const from = live.split;
  const { width, height } = live.stage;
  const start = opening.place(width, height);
  const end = {
    x: EARTH_IN_CARD.x * width,
    y: height / 2 + EARTH_IN_CARD.belowMiddle * width,
    radius: EARTH_IN_CARD.radius * width,
  };
  await animate(280, (t) => {
    const s = quick(t);
    live.split = between(from, 0.5, s);
    live.options.place = () => ({
      x: between(start.x, end.x, s),
      y: between(start.y, end.y, s),
      radius: between(start.radius, end.radius, s),
    });
    live.resize(width, height);
  });
}

/** The fourth way on the opening page, in milliseconds: the line, and what is around Earth as the line comes to its end. */
const SWEEP = 470;
const CONVERGE = { from: 280, to: 640 };

/**
 * 4. The line sweeps the whole page while Earth stays where it is. As it reaches the end, the magnet's lines fade and
 * the particles sink into Earth. Then the browser carries Earth to its place in the card, and the page of labs comes in around it.
 */
async function byLineThenEarth(opening: Page, live: Live, animate: Animate): Promise<void> {
  const { picture, page, narrow } = opening;
  const band = picture.getBoundingClientRect();
  const from = live.split;
  const { x, y, radius } = opening.place(band.width, band.height);
  const earth = { x: x + band.left, y: y + band.top, radius };
  const turn = turnToCard(live);
  if (narrow.matches) {
    // The picture takes the whole screen, with Earth where it was. Outside its old place it shows only behind the line.
    live.options.place = () => earth;
    picture.classList.add('whole-screen');
  }
  const { left, top, width, height } = picture.getBoundingClientRect();
  const outline = radius * outlineOf(live.stage.height / (2 * Math.tan(Math.PI / 12) * radius));
  sessionStorage.earth = JSON.stringify({ ...earth, radius: outline, box: { left, top, width, height } });
  const mark = page.querySelector('.wordmark')?.getBoundingClientRect().left ?? 0;
  const shrinkArrows = arrowsOf(live);
  const sink = converge(live);

  await animate(CONVERGE.to, (t) => {
    const now = t * CONVERGE.to;
    // On phones the line comes in from the right edge and picks up the picture's own line on its way.
    let line = between(narrow.matches ? 1 : from, 0, quick(Math.min(1, now / SWEEP)));
    const swept = line * width < 1;
    if (swept) line = 0;
    live.split = Math.min(from, line);
    if (narrow.matches) {
      const [px, upper, lower] = [line * width, band.top - top, band.bottom - top];
      picture.style.clipPath = swept
        ? ''
        : `polygon(${px}px 0, 100% 0, 100% 100%, ${px}px 100%, ${px}px ${lower}px, 0 ${lower}px, 0 ${upper}px, ${px}px ${upper}px)`;
    } else wipeWords(opening, line, 0);
    page.style.setProperty('--passed', `${line * width - mark}px`);
    page.classList.toggle('swept', swept);
    shrinkArrows(1 - Math.min(1, now / 220));
    const share = Math.max(0, (now - CONVERGE.from) / (CONVERGE.to - CONVERGE.from));
    sink(share);
    turn(smooth(share));
  });
}

/**
 * What is around Earth, by its place in both scenes: the inner and the outer lines of the magnet with their cones, and after
 * Earth itself the paths and the particles. Private in OpeningScene: a real version would give them a proper way in.
 */
const LINES = [0, 1, 2];
const PARTICLES = [7, 8, 9];
/** The particles are up to three Earth radii out, so at this size all of them are under the ground. */
const UNDER_GROUND = 0.25;

/** Fades the magnet's lines and draws the particles into Earth, faster and faster. Call the result with 0 to 1. */
function converge({ drawn, real }: Live): (t: number) => void {
  const pick = (places: number[]) =>
    [drawn, real].flatMap(({ scene }) => places.flatMap((place) => scene.children[place] ?? []));
  const particles = pick(PARTICLES);
  const lines = pick(LINES).map(({ material }) => {
    if (!material.transparent) material.needsUpdate = true;
    material.transparent = true;
    return { material, opacity: material.opacity };
  });
  return (t) => {
    for (const part of particles) part.scale.setScalar(between(1, UNDER_GROUND, t ** 1.7));
    for (const { material, opacity } of lines) material.opacity = opacity * (1 - smooth(Math.min(1, t / 0.7)));
  };
}

/** Where the card's picture was taken from: radians to the side, and Earth radii from the middle of Earth. */
const CARD_SIDE = -0.1;
const CARD_DISTANCE = 2.2 / Math.tan((17 * Math.PI) / 180);
/** A ball seen from nearby looks a little larger than its radius: by this much, from this many radii away. */
const outlineOf = (distance: number) => distance / Math.sqrt(distance ** 2 - 1);

/**
 * The opening page's camera swings slowly from side to side. This brings it to where the card's picture was taken, so that both
 * show the same side of Earth. Earth keeps its place and size meanwhile. Call the result with 0 to 1.
 */
function turnToCard({ camera }: Live): (share: number) => void {
  const lookAt = Object.getPrototypeOf(camera).lookAt as Camera['lookAt'];
  const field = Math.tan((camera.fov * Math.PI) / 360);
  let share = 0;
  // The scene puts the camera in its usual place and then calls this, once per frame.
  camera.lookAt = () => {
    const { x, y, z } = camera.position;
    const distance = Math.hypot(x, y, z);
    const next = between(distance, CARD_DISTANCE, share);
    const side = between(Math.atan2(x, z), CARD_SIDE, share);
    const level = (Math.hypot(x, z) / distance) * next;
    camera.position.set(Math.sin(side) * level, (y / distance) * next, Math.cos(side) * level);
    const wider = (distance * outlineOf(next)) / (next * outlineOf(distance));
    camera.fov = (Math.atan(field * wider) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    lookAt.call(camera, 0, 0, 0);
  };
  return (next) => {
    share = next;
  };
}

/** 3. The line leaves, and the camera flies past Earth, through the lights and out into the dark. */
async function byRide(opening: Page, live: Live, animate: Animate): Promise<void> {
  const { picture, page } = opening;
  const box = picture.getBoundingClientRect();
  const bottom = innerHeight - STRIP;
  const from = live.split;
  if (opening.narrow.matches) {
    // The picture takes the whole screen, with Earth where it was, and opens from its old edges.
    const { x, y, radius } = opening.place(box.width, box.height);
    live.options.place = () => ({ x: x + box.left, y: y + box.top, radius });
    picture.classList.add('whole-screen');
  }
  const fly = flight(live.camera);
  // The camera passes close to the marked particle, so its arrows draw in and it gets as small as the others.
  const marked = live.markedScale;
  const shrinkArrows = arrowsOf(live);
  await animate(1900, (t) => {
    const sweep = quick(Math.min(1, t / 0.36));
    const split = between(from, 0, sweep);
    live.split = split;
    if (opening.narrow.matches) {
      picture.style.clipPath = `inset(${box.top * (1 - sweep)}px 0 ${Math.max(0, bottom - box.bottom) * (1 - sweep)}px 0)`;
    } else wipeWords(opening, split, 0);
    const passedName = opening.narrow.matches ? box.top * (1 - sweep) < 30 : split * innerWidth < NAME;
    if (passedName) page.classList.add('all-real');
    shrinkArrows(Math.max(0, 1 - t / 0.25));
    live.markedScale = between(marked, 0.6, smooth(Math.min(1, t / 0.4)));
    fly(t);
  });
}

/** Call the result with a share of the arrows' length, from 1 to 0. */
function arrowsOf(live: Live): (share: number) => void {
  let share = 1;
  for (const arrow of [live.drawn.going, live.drawn.push, live.real.going, live.real.push]) {
    const point = arrow.point.bind(arrow);
    arrow.point = (at, radius, direction, length) => point(at, radius, direction, length * share);
  }
  return (next) => {
    share = next;
  };
}
