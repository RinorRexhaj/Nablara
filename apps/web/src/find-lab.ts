import words from 'virtual:search-words';
import { type Entry, entry, find } from './find.ts';
import { showHere } from './strip.ts';

/** Find in a lab: every lab as its question, in one list that a field narrows down. It is made from the columns of the subjects. */
const column = document.querySelector<HTMLElement>('#find');
const field = column?.querySelector('input');
const results = column?.querySelector<HTMLElement>('.results');

if (column && field && results) {
  const entries: Entry[] = [];
  for (const subject of document.querySelectorAll('.side .column:not(#find)')) {
    const section = document.createElement('section');
    const name = document.createElement('h3');
    name.textContent = subject.querySelector('h2')?.textContent ?? '';
    const list = document.createElement('ul');
    for (const lab of subject.querySelectorAll('li a')) {
      const item = document.createElement('li');
      const link = lab.cloneNode(true) as HTMLAnchorElement;
      const [labName, question] = link.children;
      if (!labName || !question) continue;
      question.className = 'question';
      labName.className = 'sub';
      link.replaceChildren(question, ' ', labName);
      item.append(link);
      list.append(item);
      entries.push(entry(item, link, name.textContent, words[link.pathname.split('/')[2] ?? ''] ?? ''));
    }
    section.append(name, list);
    results.append(section);
  }
  showHere(column);
  find(field, entries, (_, asked) => {
    for (const section of results.children)
      (section as HTMLElement).hidden = !section.querySelector('li:not([hidden])');
    results.scrollTop = 0;
    if (!asked) showHere(column);
  });
  upAndDown(column, field);
}

/** The arrow keys go from the field through what is left of the list, and back. */
function upAndDown(column: HTMLElement, field: HTMLInputElement) {
  column.addEventListener('keydown', (event) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!by) return;
    const links = [...column.querySelectorAll<HTMLElement>('.results a')].filter((link) => link.checkVisibility());
    const stops = [field, ...links];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    const next = stops[at + by];
    if (at < 0 || !next) return;
    event.preventDefault();
    next.focus();
  });
}
