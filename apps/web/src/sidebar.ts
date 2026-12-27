/** On wide screens the sidebar is a strip that opens to show the list of labs. */
const fold = document.querySelector<HTMLButtonElement>('.fold');
fold?.addEventListener('click', () => {
  const open = document.body.classList.toggle('side-open');
  fold.setAttribute('aria-expanded', String(open));
  fold.title = open ? 'Hide the list of labs' : 'Show the list of labs';
  fold.setAttribute('aria-label', fold.title);
});

/** Wide screens have no menu. One that is open when a tablet is turned would stay on top and cover the page. */
const wide = matchMedia('(min-width: 1000px) and (min-height: 521px)'); // the same sizes are in platform.css
wide.addEventListener('change', ({ matches }) => matches && document.getElementById('side')?.hidePopover());

export {}; // makes this a module, so its names stay its own
