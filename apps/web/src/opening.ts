import type { OpeningScene, Place } from '@nablara/lab-charged-particle/opening';
import { TAKEN_FROM } from './card-picture.ts';
import { leave, nextPage } from './leave.ts';

/** The words and the button are plain HTML and never wait for this file, which adds the live picture behind them. */
const find = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no #${id}`);
  return element as T;
};
const page = document.querySelector<HTMLElement>('.opening') ?? document.body;
const picture = find('picture');
const wayIn = find<HTMLAnchorElement>('way-in');
const wipe = find<HTMLInputElement>('wipe');
const play = find('play');
const about = find<HTMLDetailsElement>('about');
const facts = find('facts');
/** The same numbers in the colours of the bench. The line shows a part of each copy, and screen readers hear only one. */
const factsOnBench = facts.cloneNode(true) as HTMLElement;
factsOnBench.removeAttribute('id');
factsOnBench.dataset.ground = 'bench';
factsOnBench.setAttribute('aria-hidden', 'true');
facts.after(factsOnBench);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Narrow pages have the picture below the words instead of behind them. The same width is in opening.css. */
const narrow = matchMedia('(max-width: 599px)');
let scene: OpeningScene | null = null;
let playing = !reducedMotion;
/** The learner has moved the line, so a change of size leaves it alone. */
let moved = false;
/** The way in was pressed, so pressing it again does nothing. */
let asked = false;
/** On the way to the page of labs. The line then moves by itself, and Earth may have to stay in one place. */
let leaving = false;
let heldEarth: Place | null = null;

function place(width: number, height: number): Place {
  if (heldEarth) return heldEarth;
  if (narrow.matches) return { x: width / 2, y: height * 0.52, radius: Math.min(width * 0.21, height * 0.29) };
  return { x: width * 0.62, y: height * (height < 520 ? 0.47 : 0.49), radius: Math.min(height * 0.19, width * 0.125) };
}

function drawLine(): void {
  if (leaving) return;
  page.style.setProperty('--middle', `${place(picture.clientWidth, picture.clientHeight).y}px`);
  if (!scene) return;
  scene.split = Number(wipe.value) / 100;
  scene.namesEndAbove = narrow.matches ? 0 : (facts.querySelector('dl')?.offsetHeight ?? 0);
  scene.redraw();
}

/** On wide pages the line stops before it reaches the words. */
function setLimits(): void {
  wipe.min = narrow.matches ? '4' : '48';
  wipe.max = '96';
  if (!moved) wipe.value = narrow.matches ? '50' : '62';
  drawLine();
}

function moveLine(event: PointerEvent): void {
  const { left, width } = picture.getBoundingClientRect();
  wipe.value = String(((event.clientX - left) / width) * 100);
  moved = true;
  drawLine();
}

function setPlaying(next: boolean): void {
  playing = next;
  if (scene) scene.playing = next;
  play.textContent = next ? 'Pause' : 'Play';
  play.dataset.icon = next ? 'pause' : 'play';
}

const numbers = new Intl.NumberFormat('en');
const write = (fact: string, value: number) => {
  for (const element of document.querySelectorAll(`[data-fact="${fact}"]`)) element.textContent = numbers.format(value);
};
let written = 0;
/** The numbers come straight from the calculation. While it runs, five times a second is as fast as anyone can read. */
function writeFacts(): void {
  if (!scene || (playing && performance.now() - written < 200)) return;
  written = performance.now();
  const { marked, landed, launched } = scene.facts;
  if (marked) {
    write('height', Math.round(marked.height / 10) * 10);
    write('speed', Math.round(marked.speed / 100) * 100);
  }
  write('landed', landed);
  write('launched', launched);
}

function showLive(shown: boolean): void {
  for (const element of [find('line'), find('tools'), facts, factsOnBench]) element.hidden = !shown;
}

/** Why there is no live picture, and what the visitor can do. */
const NOT_LOADED = 'The live 3D version didn’t load. Check your connection, then reload the page.';
const NO_3D =
  'Your browser can’t draw the live 3D version. Update it, or turn on “hardware acceleration” in its settings.';
const LOST = 'The browser needed the graphics memory for something else. Reload the page to see it live.';

/** No live picture: show a still one, and say so. */
function giveUp(why: string): void {
  scene?.dispose();
  scene = null;
  page.classList.add('without-3d');
  const onTool = find('tools').contains(document.activeElement);
  showLive(false);
  if (onTool) wayIn.focus({ preventScroll: true }); // the tools are gone
  find('still-note').textContent = `This is a still picture. ${why}`;
}

async function start(): Promise<void> {
  const live = await import('@nablara/lab-charged-particle/opening').catch(() => null);
  if (!live) return giveUp(NOT_LOADED);
  await live.withEarth(Promise.resolve());
  try {
    scene = new live.OpeningScene(picture, {
      place,
      markedTurn: narrow.matches ? -1 : 0.42, // where it stays in view for its whole flight
      goodbye: TAKEN_FROM,
      onDraw: () => {
        writeFacts();
        if (scene) page.style.setProperty('--split', `${scene.split * 100}%`); // with the picture, never a frame ahead
      },
      onLost: () => giveUp(LOST),
    });
  } catch {
    return giveUp(NO_3D);
  }
  await scene.getReady();
  if (!scene) return; // the graphics memory was taken away in the meantime
  showLive(true);
  setLimits();
  setPlaying(playing);
  page.classList.add('ready');

  play.addEventListener('click', () => setPlaying(!playing));
  wipe.addEventListener('input', () => {
    moved = true;
    drawLine();
  });
  // Press or drag anywhere on the picture to move the line. The slider does the same from the keyboard.
  picture.addEventListener('pointerdown', (event) => {
    picture.setPointerCapture(event.pointerId);
    moveLine(event);
  });
  picture.addEventListener('pointermove', (event) => event.buttons && moveLine(event));
  new ResizeObserver(setLimits).observe(picture);
  wayIn.addEventListener('click', wayOut);
}

/** Without motion, without 3D, into a new tab or to a page that is slow to come, the way in stays an ordinary link. */
async function wayOut(event: MouseEvent): Promise<void> {
  if (!scene || reducedMotion || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  if (asked) return;
  asked = true;
  const isHere = await nextPage(wayIn.href);
  if (!isHere || !scene) {
    asked = false;
    location.href = wayIn.href;
    return;
  }
  leaving = true;
  about.open = false;
  const hadFocus = document.activeElement === wayIn;
  void leave(wayIn.href, {
    page,
    picture,
    scene,
    narrow: narrow.matches,
    holdEarth(place) {
      heldEarth = place;
    },
    comeBack() {
      asked = leaving = false;
      heldEarth = null;
      setLimits();
      if (hadFocus) wayIn.focus({ preventScroll: true }); // it was hidden, and that takes the keyboard away
    },
  });
}

// The explanation closes with Escape or a press outside it, like any other pop-up.
addEventListener('keydown', ({ key }) => {
  if (key !== 'Escape' || !about.open) return;
  about.open = false;
  about.querySelector('summary')?.focus();
});
addEventListener('pointerdown', ({ target }) => {
  if (!about.contains(target as Node)) about.open = false;
});

void start();
