interface KeyProps {
  /** The charge of the launch before this one, once there is one to see. */
  before: 1 | -1 | null;
  /** Light in the sky shows where particles reached the air. */
  light: boolean;
}

/** Drawn with the same line styles as the scene. */
export function LineKey({ before, light }: KeyProps) {
  return (
    <ul className="key" aria-label="What the lines and arrows mean">
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 6h30" stroke="var(--field)" strokeWidth="1.5" />
          <path d="m13 2.5 8 3.5-8 3.5z" fill="var(--field)" />
        </svg>
        The magnet’s lines
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 6h22" stroke="var(--going)" strokeWidth="2" />
          <path d="m21 2.5 9 3.5-9 3.5z" fill="var(--going)" />
        </svg>
        Where it’s going
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 6h18" stroke="var(--push)" strokeWidth="4" />
          <path d="m17 0 12 6-12 6z" fill="var(--push)" />
        </svg>
        Push from the magnet
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 8q7-8 15-2t15-2" stroke="var(--sign)" strokeWidth="3.5" fill="none" />
        </svg>
        Its path
      </li>
      {before && (
        <li data-sign={before}>
          <svg viewBox="0 0 30 12" aria-hidden="true">
            <path d="M0 8q7-8 15-2t15-2" stroke="var(--sign)" strokeWidth="1.5" fill="none" opacity=".85" />
          </svg>
          The path before
        </li>
      )}
      {light && (
        <li>
          <svg viewBox="0 0 30 12" aria-hidden="true">
            <path d="M4 12V1M11 12V3M18 12V0M25 12V4" stroke="var(--phys-glow)" strokeWidth="4" />
          </svg>
          Where particles hit the air
        </li>
      )}
    </ul>
  );
}

/** What there is in the air inside the lights, drawn as in the scene. */
export function AirKey() {
  return (
    <ul className="key" aria-label="What the balls and lines mean">
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M2 6h20" stroke="var(--minus)" strokeWidth="2" opacity=".6" />
          <circle cx="23" cy="6" r="4" fill="var(--minus)" />
        </svg>
        Electron
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="M0 6h30" stroke="var(--field)" strokeWidth="1.5" />
        </svg>
        The magnet’s lines
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <circle cx="8" cy="6" r="5" fill="var(--phys-glow-high)" />
          <circle cx="22" cy="6" r="5" fill="var(--phys-glow)" />
        </svg>
        Oxygen
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <circle cx="11" cy="6" r="5" fill="var(--phys-glow-low)" />
          <circle cx="19" cy="6" r="5" fill="var(--phys-glow-low)" />
        </svg>
        Nitrogen
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <circle cx="15" cy="6" r="2.5" fill="var(--on-ground)" />
          <circle cx="15" cy="6" r="5.2" fill="none" stroke="var(--on-ground)" strokeWidth="1.2" />
        </svg>
        Waits to shine
      </li>
    </ul>
  );
}

/** The gases that glow in the sky. Each has a shape of its own, as in the scene. */
export function GasKey() {
  return (
    <ul className="key" aria-label="What the colours mean">
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <circle cx="9" cy="6" r="5" fill="var(--phys-glow-high)" />
          <circle cx="22" cy="6" r="5" fill="var(--phys-glow)" />
        </svg>
        Oxygen: red high up, green lower down
      </li>
      <li>
        <svg viewBox="0 0 30 12" aria-hidden="true">
          <path d="m22 0 6 6-6 6-6-6z" fill="var(--phys-glow-low)" />
        </svg>
        Nitrogen: purple, below the green
      </li>
    </ul>
  );
}
