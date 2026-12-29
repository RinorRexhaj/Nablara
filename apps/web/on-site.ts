import * as list from '@nablara/labs/catalogue';

/** `NABLARA_ARCHIVED=1` builds the site with every lab, also those that rest. The browser tests then look at all of them. */
export const WITH_ARCHIVED = process.env.NABLARA_ARCHIVED === '1';

type Catalogue = Pick<typeof list, 'CATEGORIES' | 'ARCHIVED'>;

/** The labs that the site shows, and the ids of those that rest. */
export function onSite({ CATEGORIES, ARCHIVED }: Catalogue = list, all = WITH_ARCHIVED) {
  const resting = all ? [] : ARCHIVED;
  return { categories: list.without(CATEGORIES, resting), resting };
}
export type OnSite = ReturnType<typeof onSite>;
