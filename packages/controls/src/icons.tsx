/** Every icon stands beside its own words, so screen readers skip it. */
const Solid = ({ path }: { path: string }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);

export const PlayIcon = () => <Solid path="M3 1.5v13l11-6.5z" />;
export const PauseIcon = () => <Solid path="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" />;
export const StepIcon = () => <Solid path="M2.5 1.5v13L11 8zM11.5 2H14v12h-2.5z" />;

export const RestartIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
    <path d="M3.2 5.2A5.8 5.8 0 1 1 2.2 9M3 1.5v4h4" />
  </svg>
);

export const TickIcon = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d="M1.5 6.5 4.5 9.5 10.5 2.5" />
  </svg>
);
