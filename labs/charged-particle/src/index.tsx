export { withEarth } from '@nablara/scene/earth/pictures';

import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Lab, type LabProps } from './Lab.tsx';

/** Replaces what is in `host` with the running lab. The keyboard stays where it is: nobody asked it to move. */
export function start(host: HTMLElement, lab: LabProps): void {
  flushSync(() =>
    createRoot(host).render(
      <StrictMode>
        <Lab {...lab} />
      </StrictMode>,
    ),
  );
}
