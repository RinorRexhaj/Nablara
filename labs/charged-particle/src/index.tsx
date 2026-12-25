import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Idea } from './Idea.tsx';

/** Replaces what is in `host` with the running lab. The keyboard stays where it is: nobody asked it to move. */
export function start(host: HTMLElement, question: string): void {
  flushSync(() =>
    createRoot(host).render(
      <StrictMode>
        <Idea question={question} />
      </StrictMode>,
    ),
  );
}
