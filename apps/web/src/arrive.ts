import type { Place } from '@nablara/lab-charged-particle/opening';

/** Where Earth was when the opening page was left, in CSS pixels. `x` and `y` count from the corner of its picture. */
export interface EarthOnItsWay extends Place {
  picture: { left: number; top: number; width: number; height: number };
}

/**
 * The way from the opening page to the page of labs, second half. It tells the styles (arrive.css) where Earth is coming
 * from and where it has to be in the picture on the card of `lab`. The browser does the rest.
 *
 * This has to run before the page is drawn for the first time, so the build writes the function into the page's head as
 * text (markup.ts). That is why it can't use anything from outside itself.
 */
export function arrive(lab: string, inPicture: Place): void {
  addEventListener('pagereveal', async ({ viewTransition }) => {
    // Read once and thrown away, so that the browser's Back and Forward buttons don't play this again.
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem('earth');
      sessionStorage.removeItem('earth');
    } catch {}
    const still = document.querySelector<HTMLElement>(`.card:has([href="${lab}"]) [data-ground="world"] img`);
    if (viewTransition && stored && still) await carry(viewTransition, JSON.parse(stored), still);
    // The rule that lets the browser animate was only for this. Every other way in and out of this page is a plain link.
    document.getElementById('may-animate')?.remove();
  });

  async function carry(viewTransition: ViewTransition, earth: EarthOnItsWay, still: HTMLElement): Promise<void> {
    const { x, y, radius, picture } = earth;
    const card = still.getBoundingClientRect();
    // The picture covers its place on the card from the middle.
    const size = Math.max(card.width, card.height);
    const end = {
      x: card.width / 2 + (inPicture.x - 0.5) * size,
      y: card.height / 2 + (inPicture.y - 0.5) * size,
      radius: inPicture.radius * size,
    };
    const root = document.documentElement;
    const set = (name: string, value: string) => root.style.setProperty(`--${name}`, value);
    for (const side of ['left', 'top', 'width', 'height'] as const) {
      set(`old-${side}`, `${picture[side]}px`);
      set(`new-${side}`, `${card[side]}px`);
    }
    set('old-earth', `${x}px ${y}px`);
    set('new-earth', `${end.x}px ${end.y}px`);
    set('go-x', `${card.left + end.x - picture.left - x}px`);
    set('go-y', `${card.top + end.y - picture.top - y}px`);
    set('shrink', `${end.radius / radius}`);
    root.dataset.arriving = '';
    still.style.viewTransitionName = 'picture';

    const skip = () => viewTransition.skipTransition();
    viewTransition.ready.catch(() => {}); // skipped before it began, which is fine
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, skip, { once: true });
    await viewTransition.finished;
    for (const type of ['pointerdown', 'keydown']) removeEventListener(type, skip);
    delete root.dataset.arriving;
    root.removeAttribute('style');
    still.style.viewTransitionName = '';
  }
}
