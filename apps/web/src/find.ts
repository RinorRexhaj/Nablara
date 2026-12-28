import { plain, type Searchable, search, wordsOf } from './search.ts';

/** A lab on the page: in the list that Find opens, or as a card on the page of labs. */
export interface Entry extends Searchable {
  item: HTMLElement;
  link: HTMLAnchorElement;
}
export const entry = (item: HTMLElement, link: HTMLAnchorElement, subject: string, about: string): Entry => ({
  item,
  link,
  shown: plain(item.textContent),
  about: plain(about),
  subject: plain(subject),
});

/** Hides the labs that don't fit what is typed in the field. `narrowed` runs after every change, `enter` with the best one. */
export function find(
  field: HTMLInputElement,
  entries: readonly Entry[],
  narrowed: (fits: readonly Entry[], asked: string) => void,
  enter: (link: HTMLAnchorElement) => void = (link) => link.click(),
): void {
  const found = field.closest('.find')?.querySelector<HTMLElement>('.found');
  let best: Entry | undefined;
  const look = () => {
    const asked = field.value.trim();
    const result = search(entries, asked);
    best = result.best;
    const { length } = result.fits;
    for (const one of entries) one.item.hidden = !result.fits.includes(one);
    if (found)
      found.textContent = !asked
        ? ''
        : length
          ? `${length} ${length === 1 ? 'lab' : 'labs'}`
          : 'No lab has that word yet. Try another one.';
    underline(result.fits, wordsOf(asked));
    narrowed(result.fits, asked);
  };
  field.addEventListener('input', look);
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    if (best) enter(best.link);
  });
  if (field.value) look(); // typed before this script was here
}

/** Marks what was typed, where the browser can do that without changing the page. The look is in platform.css. */
function underline(fits: readonly Entry[], words: readonly string[]) {
  if (!('highlights' in CSS)) return;
  const ranges: Range[] = [];
  for (const { item } of words.length ? fits : []) {
    const texts = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const text = (node.textContent ?? '').toLowerCase().replaceAll('’', "'");
      for (const word of words) {
        const at = text.search(new RegExp(`(?<![a-z0-9])${word.replace(' ', '[^a-z0-9]')}`));
        if (at < 0) continue;
        const range = new Range();
        range.setStart(node, at);
        range.setEnd(node, at + word.length);
        ranges.push(range);
      }
    }
  }
  CSS.highlights.set('found', new Highlight(...ranges));
}
