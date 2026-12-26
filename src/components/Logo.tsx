/** A P whose bowl holds a play triangle: run it here before you submit it there. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="64 64 896 896">
      <rect fill="#2468F2" height="896" rx="216" width="896" x="64" y="64" />
      <path
        d="M340 240h214c121 0 210 84 210 200s-89 200-210 200H452v116c0 20-16 36-36 36h-76c-20 0-36-16-36-36V276c0-20 16-36 36-36Zm124 121v158c0 18 20 29 35 20l128-79c15-9 15-31 0-40l-128-79c-15-9-35 2-35 20Z"
        fill="#fff"
        fillRule="evenodd"
      />
    </svg>
  );
}
