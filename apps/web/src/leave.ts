import type { OpeningScene, Place } from '@nablara/lab-charged-particle/opening';
import type { EarthOnItsWay } from './arrive.ts';
import cardPicture from './stills/charged-particle-world.jpg';

/** Milliseconds until the line has crossed the page, and until only Earth is left. */
const SWEEP = 470;
const ALONE = 640;
/** After this long the next page isn't coming, for example because the visitor stopped it. */
const GIVE_UP = 8000;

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

/** Starts at rest, is quickly on its way, and comes in gently. */
const quick = (t: number) => 1 - (1 - t) ** 2.6 * (1 + 2.6 * t);

/**
 * The way from the opening page to the page of labs, first half. The line sweeps the page while Earth stays where it is,
 * and everything around Earth gathers into it. The browser then carries Earth to its place in the lab's card: see arrive.ts.
 */
export async function leave(to: string, opening: Opening): Promise<void> {
  const { page, picture, scene, narrow, holdEarth, comeBack } = opening;
  const prepared = prepare(to);

  const band = picture.getBoundingClientRect();
  const from = scene.split;
  const nameLeft = page.querySelector('.wordmark')?.getBoundingClientRect().left ?? 0;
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

  await play(ALONE, (t) => {
    // On narrow pages the line comes in from the right edge and picks up the picture's own line on its way.
    const line = (narrow ? 1 : from) * (1 - quick(Math.min(1, (t * ALONE) / SWEEP))) * width;
    scene.split = Math.min(from, line / width);
    scene.gathered = t;
    scene.redraw();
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
    for (const element of prepared) element.remove();
    page.classList.remove('leaving', 'swept');
    for (const { style } of [picture, ...words.map(({ element }) => element)]) style.clipPath = style.opacity = '';
    scene.gathered = 0;
    comeBack();
  };
  const waiting = setTimeout(back, GIVE_UP);
  addEventListener('pageshow', back); // with the browser's Back button
  location.href = to;
}

/** Asks for the next page and its picture now, so that they are there when the movement ends. */
function prepare(page: string): HTMLElement[] {
  const next = document.createElement('link');
  next.rel = 'prefetch';
  next.href = page;
  // The browser animates between two pages when both have this rule. No other way out has it. See arrival() in markup.ts.
  const allow = document.createElement('style');
  allow.textContent = '@view-transition { navigation: auto }';
  document.head.append(next, allow);
  new Image().src = cardPicture;
  return [next, allow];
}

/** Runs `draw` with 0 to 1 over some milliseconds. A press or a key goes straight to the end. */
function play(milliseconds: number, draw: (t: number) => void): Promise<void> {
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
      draw(t);
      if (t < 1) requestAnimationFrame(tick);
      else {
        for (const type of ['pointerdown', 'keydown']) removeEventListener(type, skip);
        requestAnimationFrame(() => done()); // the scene draws this last step first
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
