/** The labs in docs/PRODUCT.md, in order. A lab without a `page` isn't built yet, so nothing links to it. */
export interface Lab {
  name: string;
  about: string;
  page?: string;
}

export const LABS: readonly Lab[] = [
  { name: 'Charged particle', about: 'Steer it with a magnet', page: '/labs/charged-particle/' },
  { name: 'Gyroscope', about: 'Not built yet' },
  { name: 'Lenses and mirrors', about: 'Not built yet' },
  { name: 'Collisions', about: 'Not built yet' },
  { name: 'Electric field', about: 'Not built yet' },
];
