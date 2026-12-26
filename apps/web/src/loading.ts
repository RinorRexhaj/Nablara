import './sidebar.ts';

/**
 * The question, the words and a still of the first moment are plain HTML, so they show at once. The running lab takes
 * their place as soon as it arrives. If it can't be downloaded, the page says so and offers to try again.
 */
export async function whileLoading(run: (main: HTMLElement) => Promise<void>): Promise<void> {
  const main = document.querySelector<HTMLElement>('#main');
  const note = document.querySelector<HTMLElement>('#note');
  const reload = document.querySelector<HTMLButtonElement>('#reload');
  if (!main || !note || !reload) return;
  note.textContent = 'Setting up the 3D scene…';
  try {
    await run(main);
  } catch (error) {
    // Files that didn't arrive. Anything else is a mistake of ours, and has to be seen.
    if (!(error instanceof TypeError) || !/import|module/i.test(error.message)) throw error;
    note.textContent = 'The lab didn’t load. Check your connection, then try again.';
    for (const place of document.querySelectorAll('.loading .run > span')) place.remove();
    reload.hidden = false;
    reload.addEventListener('click', () => location.reload());
  }
}
