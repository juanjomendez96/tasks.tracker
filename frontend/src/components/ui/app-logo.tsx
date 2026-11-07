/**
 * The app's logo (TT-062): a column of task cards and a tick, the shapes of public/favicon.svg drawn in the
 * theme's accent and accent ink, so it follows every theme and mode (the favicon keeps fixed colours).
 */
export function AppLogo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Tasks Tracker logo"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      data-testid="app-logo"
    >
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <g fill="var(--accent-ink)">
        <rect x="6" y="7" width="9" height="5" rx="1.5" />
        <rect x="6" y="13.5" width="9" height="5" rx="1.5" opacity="0.75" />
        <rect x="6" y="20" width="9" height="5" rx="1.5" opacity="0.5" />
      </g>
      <path
        d="M17.5 16.5 L21 20 L27 12"
        fill="none"
        stroke="var(--accent-ink)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
