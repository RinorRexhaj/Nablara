/** On wide screens the sidebar is a strip of numbers that opens to show the names. */
const fold = document.querySelector<HTMLButtonElement>('.fold');
fold?.addEventListener('click', () => {
  const open = document.body.classList.toggle('side-open');
  fold.setAttribute('aria-expanded', String(open));
  fold.title = open ? 'Show only the numbers of the labs' : 'Show the names of the labs';
  fold.setAttribute('aria-label', fold.title);
});

export {}; // makes this a module, so its names stay its own
