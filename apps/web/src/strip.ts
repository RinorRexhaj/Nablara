/** What the sidebar's own popovers can't do by themselves. Without this script it still opens, closes and leads to every lab. */
const side = document.querySelector<HTMLElement>('#side');
const find = document.querySelector<HTMLElement>('#find');
const field = find?.querySelector('input');

/** Enough room for the strip. The same sizes are in platform.css. */
export const wide = matchMedia('(min-width: 1000px) and (min-height: 521px)');
// Turning a tablet changes where everything stands, so nothing stays open. It would cover the page.
wide.addEventListener('change', () => {
  for (const open of document.querySelectorAll<HTMLElement>('.side:popover-open, .column:popover-open'))
    open.hidePopover();
});

// `toggle` doesn't bubble, so this listens on its way down.
side?.addEventListener(
  'toggle',
  (event) => {
    if (event.newState !== 'open') return;
    const opened = event.target as HTMLElement;
    if (opened === side) firstColumn()?.showPopover();
    else showHere(opened);
    if (opened === find) startSearch();
  },
  true,
);

/** On small screens the strip comes with the labs of this subject beside it. On the page of labs, with those of the first one. */
function firstColumn() {
  const stop = side?.querySelector('button[aria-current]') ?? side?.querySelector('.jump + button');
  return stop?.parentElement?.querySelector<HTMLElement>('.column');
}

/** Scrolls a column to the lab of this page. Only the list scrolls, never what is around it. */
export function showHere(column: HTMLElement): void {
  const here = column.querySelector<HTMLElement>('a[aria-current="page"]');
  let list = here?.parentElement;
  while (list && list !== column && list.scrollHeight <= list.clientHeight + 1) list = list.parentElement;
  if (!here || !list) return;
  const [row, frame] = [here.getBoundingClientRect(), list.getBoundingClientRect()];
  list.scrollTop += row.top + row.height / 2 - frame.top - frame.height / 2;
}

/** The search is fetched when someone opens it, because the largest labs have little room left in their download. */
function startSearch() {
  // A phone's keyboard would cover the list, so there the field waits until it is touched.
  if (matchMedia('(hover: hover)').matches) field?.focus();
  import('./find-lab.ts').catch(() => {
    const found = find?.querySelector('.found');
    if (found) found.textContent = 'The search didn’t load. Choose a subject instead, or load the page again.';
  });
}

/** Ctrl+K, or Command+K on a Mac. */
export function shortcut(open: () => void): void {
  addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    open();
  });
}
if (side && find)
  shortcut(() => {
    if (!wide.matches && !side.matches(':popover-open')) side.showPopover();
    if (!find.matches(':popover-open')) find.showPopover();
    field?.focus();
  });
