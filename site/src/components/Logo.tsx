// The app's logo (frontend/public/favicon.svg, components/ui/app-logo.tsx): a column of task cards and a
// tick, drawn here in the theme's accent colours.
export function Logo({ small = false }: { small?: boolean }) {
  const size = small ? 22 : 30;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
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
