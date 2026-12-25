/** On wide screens the sidebar is a strip that opens to show the list of labs. */
const fold = document.querySelector<HTMLButtonElement>('.fold');
fold?.addEventListener('click', () => {
  const open = document.body.classList.toggle('side-open');
  fold.setAttribute('aria-expanded', String(open));
  fold.title = open ? 'Hide the list of labs' : 'Show the list of labs';
  fold.setAttribute('aria-label', fold.title);
});

export {}; // makes this a module, so its names stay its own
