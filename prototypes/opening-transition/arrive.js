// Runs in the page's head, before the page is drawn: which way are we arriving, and how slowly should it play?
{
  const root = document.documentElement;
  const asked = new URLSearchParams(location.search);
  for (const key of ['way', 'slow']) if (asked.has(key)) sessionStorage[key] = asked.get(key);
  root.style.setProperty('--slow', sessionStorage.slow || 1);
  if (sessionStorage.arriving && location.pathname === '/labs/') root.dataset.arriving = sessionStorage.arriving;
  sessionStorage.removeItem('arriving');

  addEventListener('pagereveal', async ({ viewTransition }) => {
    if (viewTransition && root.dataset.arriving === 'all') carryEarth();
    await viewTransition?.finished;
    delete root.dataset.arriving;
  });

  /**
   * The fourth way: tells ways.css where Earth was on the opening page and where it is in the card, so that the browser can
   * carry it from one to the other.
   */
  function carryEarth() {
    const still = document.querySelector('.card [data-ground="world"] img');
    if (!still || !sessionStorage.earth) return;
    const { x, y, radius, box } = JSON.parse(sessionStorage.earth);
    const card = still.getBoundingClientRect();
    // Earth in charged-particle-world.jpg, as shares of the still. Measured on it. The still covers its box from the middle.
    const size = Math.max(card.width, card.height);
    const inCard = {
      x: card.left + card.width / 2 + (0.33 - 0.5) * size,
      y: card.top + card.height / 2 + (0.467 - 0.5) * size,
      radius: 0.229 * size,
    };
    const set = (name, value) => root.style.setProperty(`--${name}`, value);
    for (const side of ['left', 'top', 'width', 'height']) {
      set(`old-${side}`, `${box[side]}px`);
      set(`new-${side}`, `${card[side]}px`);
    }
    set('old-earth', `${x - box.left}px ${y - box.top}px`);
    set('new-earth', `${inCard.x - card.left}px ${inCard.y - card.top}px`);
    set('go-x', `${inCard.x - x}px`);
    set('go-y', `${inCard.y - y}px`);
    set('shrink', inCard.radius / radius);
  }
}
