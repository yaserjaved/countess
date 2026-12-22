import type { SVGProps } from "react";

/** The Countess mark: a small crown sitting on a bottle. Drawn in currentColor (the accent). */
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" {...props}>
      {LOGO_PATHS}
    </svg>
  );
}

// Shared with the generated app icons (which can't import components with props).
export const LOGO_PATHS = (
  <>
    {/* Crown, resting on the cork. */}
    <path d="M11.2 9.3 10.1 4l3.3 2.4L16 2.3l2.6 4.1L21.9 4l-1.1 5.3z" />
    <circle cx="10.1" cy="3.6" r="1" />
    <circle cx="16" cy="1.9" r="1" />
    <circle cx="21.9" cy="3.6" r="1" />
    {/* Bottle with sloped shoulders and a band label. */}
    <path
      fillRule="evenodd"
      d="M14.1 10.6h3.8v3.9c0 1.7 4.6 2.6 4.6 6.6v7.3a1.6 1.6 0 0 1-1.6 1.6H11.1a1.6 1.6 0 0 1-1.6-1.6v-7.3c0-4 4.6-4.9 4.6-6.6zM11.9 22.4h8.2v3.8h-8.2z"
    />
  </>
);

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="font-semibold tracking-[-0.01em]">Countess</span>
    </span>
  );
}
