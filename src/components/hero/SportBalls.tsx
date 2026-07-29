/** Minimal line-drawn sport balls — basketball, football, baseball. */

interface BallProps {
  size?: number;
}

export function Basketball({ size = 44 }: BallProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="2.4" />
      <path d="M3.5 24h41M24 3.5v41" stroke="currentColor" strokeWidth="2.4" />
      <path
        d="M9 8.5c6 5.5 6 25.5 0 31M39 8.5c-6 5.5-6 25.5 0 31"
        stroke="currentColor"
        strokeWidth="2.4"
      />
    </svg>
  );
}

export function Football({ size = 44 }: BallProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <ellipse
        cx="24"
        cy="24"
        rx="21"
        ry="13.5"
        transform="rotate(-32 24 24)"
        stroke="currentColor"
        strokeWidth="2.4"
      />
      <path d="M17 28.5 28.5 17" stroke="currentColor" strokeWidth="2.4" />
      <path
        d="m19 22.5 3 3M22.5 19l3 3M26 15.5l3 3"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Baseball({ size = 44 }: BallProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="2.4" />
      <path
        d="M10 6.5C17.5 13 17.5 35 10 41.5M38 6.5C30.5 13 30.5 35 38 41.5"
        stroke="currentColor"
        strokeWidth="2.4"
      />
      <path
        d="m12.5 13 3.5-1M12.5 19.5l4-.4M12.5 28.5l4 .4M12.5 35l3.5 1M35.5 13l-3.5-1M35.5 19.5l-4-.4M35.5 28.5l-4 .4M35.5 35l-3.5 1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
