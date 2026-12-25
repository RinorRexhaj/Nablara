import type { OpeningScene, Place } from '@nablara/lab-charged-particle/opening';
import type { EarthOnItsWay } from './arrive.ts';
import cardPicture from './stills/charged-particle-world.jpg';

/** Milliseconds until the line has crossed the page, and until only Earth is left. */
const SWEEP = 470;
const ALONE = 640;
/** The next page and its picture have to be here within this time. Later, it opens like any other page, without the movement. */
const WAIT = 1000;
/** The next page is already here when it is opened. After this long it isn't coming, because the visitor stopped it. */
const GIVE_UP = 3000;

export interface Opening {
  page: HTMLElement;
  picture: HTMLElement;
  scene: OpeningScene;
  /** The picture stands below the words, instead of behind them. */
  narrow: boolean;
  /** Keeps Earth in one place, whatever size the picture gets. */
  holdEarth(place: Place): void;
  /** Puts the page back as it was, for a visitor who returns to it. */
  comeBack(): void;
}

/**
 * Asks for the page of labs and the picture on its card. True once both are here. Until then the opening page stays as it is,
 * because the movement takes its words away, and Earth turns into that picture.
 */
export function nextPage(to: string): Promise<boolean> {
  const picture = new Image();
  picture.src = cardPicture;
  const here = Promise.all([fetched(to), picture.decode()]).then(
    ([page]) => page,
    () => false,
  );
  const tooLate = new Promise<boolean>((done) => setTimeout(done, WAIT, false));
  return Promise.race([here, tooLate]);
}

function fetched(page: string): Promise<boolean> {
  const link = document.createElement('link');
  // What a prefetch brings is opened without asking for it again. Some browsers don't have it, and never say so.
  if (!link.relList.supports('prefetch'))
    return fetch(page).then(
      ({ ok }) => ok,
      () => false,
    );
  link.rel = 'prefetch';
  link.href = page;
  return new Promise((done) => {
    const end = ({ type }: Event) => {
      link.remove();
      done(type === 'load');
    };
    link.addEventListener('load', end);
    link.addEventListener('error', end);
    document.head.append(link);
  });
}

/** Starts at rest, is quickly on its way, and comes in gently. */
const quick = (t: number) => 1 - (1 - t) ** 2.6 * (1 + 2.6 * t);

/**
 * The way from the opening page to the page of labs, first half. The line sweeps the page while Earth stays where it is,
 * and everything around Earth gathers into it. The browser then carries Earth to its place in the lab's card: see arrive.ts.
 */
export async function leave(to: string, opening: Opening): Promise<void> {
  const { page, picture, scene, narrow, holdEarth, comeBack } = opening;
  // The browser animates between two pages when both have this rule. No other way out has it. See arrival() in markup.ts.
  const allow = document.createElement('style');
  allow.textContent = '@view-transition { navigation: auto }';
  document.head.append(allow);

  const band = picture.getBoundingClientRect();
  const from = scene.split;
  const words = [...page.querySelectorAll<HTMLElement>('.words, .tools')].map((element) => ({
    element,
    right: element.getBoundingClientRect().right,
  }));
  if (narrow) {
    // The picture takes the whole screen, with Earth's edge where it was. Around its old place it shows only behind the line.
    const { x, y, radius } = scene.outline;
    holdEarth({ x: x + band.left, y: y + band.top, radius });
  }
  page.classList.add('leaving');
  const { width } = picture.getBoundingClientRect();
  const nameLeft = page.querySelector('.wordmark')?.getBoundingClientRect().left ?? 0; // it has another place now

  await play(ALONE, (t, now) => {
    // On narrow pages the line comes in from the right edge and picks up the picture's own line on its way.
    const line = (narrow ? 1 : from) * (1 - quick(Math.min(1, (t * ALONE) / SWEEP))) * width;
    scene.split = Math.min(from, line / width);
    scene.gathered = t;
    scene.drawNow(now);
    page.classList.toggle('swept', line === 0);
    page.style.setProperty('--passed', `${line - nameLeft}px`);
    if (narrow) picture.style.clipPath = behindLine(line, band);
    // What the line has passed is gone, and what is left of the words fades, so that none of them stops half cut.
    else
      for (const { element, right } of words) {
        element.style.opacity = String(Math.min(1, (line / right) * 1.3 - 0.3));
        element.style.clipPath = `inset(-20px ${Math.max(-20, right - line)}px -20px -20px)`;
      }
  });

  passOn(scene.outline, picture.getBoundingClientRect());
  const back = () => {
    clearTimeout(waiting);
    removeEventListener('pageshow', back);
    allow.remove();
    page.classList.remove('leaving', 'swept');
    for (const { style } of [picture, ...words.map(({ element }) => element)]) style.clipPath = style.opacity = '';
    scene.gathered = 0;
    comeBack();
  };
  const waiting = setTimeout(back, GIVE_UP);
  addEventListener('pageshow', back); // with the browser's Back button
  location.href = to;
}

/** Runs `draw` with 0 to 1 over some milliseconds. A press or a key goes straight to the end. */
function play(milliseconds: number, draw: (t: number, now: number) => void): Promise<void> {
  return new Promise((done) => {
    let start: number | null = null;
    let skipped = false;
    const skip = (event: Event) => {
      skipped ||= !(event as KeyboardEvent).repeat;
    };
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, skip);
    const tick = (now: number) => {
      start ??= now;
      const t = skipped ? 1 : Math.min(1, (now - start) / milliseconds);
      if (t < 1) requestAnimationFrame(tick); // before the scene asks for its next frame, or it would be drawn twice
      draw(t, now);
      if (t === 1) {
        for (const type of ['pointerdown', 'keydown']) removeEventListener(type, skip);
        requestAnimationFrame(() => done()); // the visitor sees this last step first
      }
    };
    requestAnimationFrame(tick);
  });
}

/** Everything right of the line, and the whole `band` where the picture was before. */
function behindLine(line: number, { top, bottom }: DOMRect): string {
  return `polygon(${line}px 0, 100% 0, 100% 100%, ${line}px 100%, ${line}px ${bottom}px, 0 ${bottom}px, 0 ${top}px, ${line}px ${top}px)`;
}

/** Tells the page of labs where Earth is. Without storage it only fades in. */
function passOn(earth: Place, { left, top, width, height }: DOMRect): void {
  const onItsWay: EarthOnItsWay = { ...earth, picture: { left, top, width, height } };
  try {
    sessionStorage.setItem('earth', JSON.stringify(onItsWay));
  } catch {}
}
