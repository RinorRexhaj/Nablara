import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { Lab } from './define.ts';
import { LabPage, type LabPageProps } from './LabPage.tsx';

/** Replaces what is in `host` with the running lab. The keyboard stays where it is: nobody asked it to move. */
export async function start(host: HTMLElement, lab: Lab, place: Pick<LabPageProps, 'pages' | 'allLabs'>) {
  const [idea, world] = await Promise.all([lab.idea.scene(), lab.world.scene()]);
  flushSync(() =>
    createRoot(host).render(
      <StrictMode>
        <LabPage lab={lab} scenes={{ idea: idea.default, world: world.default }} {...place} />
      </StrictMode>,
    ),
  );
}
