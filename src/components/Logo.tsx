export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <rect width="100" height="100" rx="22" className="fill-primary" />
      <g
        fill="none"
        className="stroke-primary-foreground"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M40 30l18 20-18 20" />
        <path d="M60 30l18 20-18 20" />
      </g>
      <circle cx="25" cy="50" r="7.5" className="fill-highlight" />
    </svg>
  );
}
