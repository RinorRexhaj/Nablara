import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Idea } from './Idea.tsx';

/** Replaces what is in `host` with the running lab, and puts the keyboard on the first control. */
export function start(host: HTMLElement): void {
  flushSync(() =>
    createRoot(host).render(
      <StrictMode>
        <Idea />
      </StrictMode>,
    ),
  );
  host.querySelector<HTMLInputElement>('input[type="range"]')?.focus({ preventScroll: true });
}
