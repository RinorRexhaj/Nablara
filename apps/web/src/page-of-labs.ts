import words from 'virtual:search-words';
import { type Entry, entry, find } from './find.ts';
import { shortcut, wide } from './strip.ts';

/** The page of labs: a field narrows down the cards, and the strip marks the subject in view. */
const main = document.querySelector<HTMLElement>('#main');
const field = main?.querySelector<HTMLInputElement>('.search input');
if (main && field) pageOfLabs(main, field);

function pageOfLabs(main: HTMLElement, field: HTMLInputElement) {
  const groups = [...main.querySelectorAll<HTMLElement>('h2[id]')].map((name) => ({
    name,
    list: name.nextElementSibling as HTMLElement,
    stop: document.querySelector<HTMLAnchorElement>(`.jump[href="#${name.id}"]`),
  }));
  const entries = groups.flatMap(({ name, list }) =>
    [...list.children].flatMap((card): Entry[] => {
      const link = card.querySelector('a');
      return link ? [entry(card as HTMLElement, link, name.textContent, words[card.id] ?? '')] : [];
    }),
  );

  /** Marks the subject in view. */
  let waiting = false;
  const follow = () => {
    waiting = false;
    const shown = groups.filter(({ name }) => !name.hidden);
    const line = main.getBoundingClientRect().top + 120;
    const atEnd = main.scrollTop > 0 && main.scrollTop + main.clientHeight >= main.scrollHeight - 2;
    const here = atEnd ? shown.at(-1) : shown.findLast(({ name }) => name.getBoundingClientRect().top <= line);
    for (const group of groups)
      if (group === here) group.stop?.setAttribute('aria-current', 'true');
      else group.stop?.removeAttribute('aria-current');
  };
  const soon = () => {
    if (!waiting) requestAnimationFrame(follow);
    waiting = true;
  };
  main.addEventListener('scroll', soon, { passive: true });
  follow();

  /** Wide windows show the page from its top. On small ones the field goes to the top, so that more of the cards fits below it. */
  const above = field.closest('.search')?.previousElementSibling;
  const toField = (behavior: ScrollBehavior) => {
    // In the smallest windows the page itself scrolls (platform.css).
    const page = document.documentElement;
    const [scroller, edge] =
      page.scrollHeight > page.clientHeight ? [page, 0] : [main, main.getBoundingClientRect().top];
    const past = above ? above.getBoundingClientRect().bottom - edge : 0;
    scroller.scrollTo({ top: wide.matches ? 0 : scroller.scrollTop + past, behavior });
  };

  // Back from a lab brings back what was typed. It stays with this page in the history of the tab, and nowhere else.
  const keep = () => history.replaceState({ ...history.state, find: field.value }, '');
  field.value ||= history.state?.find ?? '';
  field.addEventListener('input', keep);
  addEventListener('hashchange', keep);

  const narrowed = (fits: readonly Entry[], asked: string) => {
    for (const { name, list, stop } of groups) {
      const none = !fits.some(({ item }) => item.parentElement === list);
      name.hidden = list.hidden = none;
      stop?.classList.toggle('empty', none);
      stop?.setAttribute('aria-label', none ? `${name.textContent}, no labs found` : name.textContent);
    }
    main.classList.toggle('searching', !!asked);
    if (asked || main.scrollTop || scrollY) toField('instant');
    follow();
  };
  // One press shows which card it is, the next one opens it. On a phone, the first also puts the keyboard away.
  find(field, entries, narrowed, (link) => link.focus());

  // A subject that the search has hidden comes back when someone asks for it.
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('.jump, .jumps a');
    if (!link || !document.querySelector<HTMLElement>(link.hash)?.hidden) return;
    field.value = '';
    field.dispatchEvent(new Event('input'));
  });

  const go = () => {
    document.querySelector<HTMLElement>('.side:popover-open')?.hidePopover();
    field.focus({ preventScroll: true });
    toField('auto');
  };
  document.querySelector('.to-field')?.addEventListener('click', go);
  shortcut(go);
}
