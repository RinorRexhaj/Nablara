/** The strip for choosing a prototype. It isn't part of any design. */
const WAYS = { line: '1 Line', card: '2 Card', ride: '3 Ride', all: '4 Line + Earth' };
const opening = location.pathname === '/';
const bar = document.querySelector('.proto') as HTMLElement;

const draw = () => {
  bar.replaceChildren(
    ...Object.entries(WAYS).map(([way, name]) =>
      button(name, (sessionStorage.way ?? 'line') === way, () => {
        sessionStorage.way = way;
        if (opening) draw();
        else location.href = '/';
      }),
    ),
    button('Slow', Number(sessionStorage.slow) > 1, () => {
      sessionStorage.slow = Number(sessionStorage.slow) > 1 ? 1 : 4;
      document.documentElement.style.setProperty('--slow', sessionStorage.slow);
      draw();
    }),
    ...(opening ? [] : [button('↺', false, () => (location.href = '/'))]),
  );
};

function button(name: string, on: boolean, press: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = name;
  element.setAttribute('aria-pressed', String(on));
  element.addEventListener('click', press);
  return element;
}

draw();

export {};
