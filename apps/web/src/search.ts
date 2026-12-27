/** Finds labs by the words in their question, their name and what they are about. This part knows nothing of the page. */

export interface Searchable {
  /** What is written on the page about the lab, and what else it is about. */
  shown: string;
  about: string;
  subject: string;
}

/** Small letters without accents, one kind of apostrophe, and a space for everything else. "Wi-Fi" becomes "wi fi". */
export const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll('’', "'")
    .toLowerCase()
    .replaceAll(/[^a-z0-9']+/g, ' ')
    .trim();

/** What was typed, word by word. "Wi-Fi" stays one: "wi fi". */
export const wordsOf = (asked: string): string[] => asked.split(/\s+/).map(plain).filter(Boolean);

/** A word has to begin as what was typed. "magnets" also finds "magnet". */
const begins = (text: string, word: string) =>
  [word, word.replace(/(?<=..)(es|s)$/, '')].some((w) => ` ${text}`.includes(` ${w}`));

/** The labs in which every word can be found, and the one that fits best. Without words, all labs fit. */
export function search<T extends Searchable>(labs: readonly T[], asked: string): { fits: T[]; best: T | undefined } {
  const words = wordsOf(asked);
  if (!words.length) return { fits: asked.trim() ? [] : [...labs], best: undefined };
  const inAll = (text: string) => words.every((word) => begins(text, word));
  // "Light" or "space" brings a whole subject. "Water" doesn't bring a drone, although its subject has water in its name.
  const whole = words.join(' ');
  const inSubject = ({ subject }: T) => whole.length > 2 && subject.replace(/^the /, '').startsWith(whole);
  const fits = labs.filter((lab) => inAll(`${lab.shown} ${lab.about}`) || inSubject(lab));
  return { fits, best: fits.find(({ shown }) => inAll(shown)) ?? fits[0] };
}
