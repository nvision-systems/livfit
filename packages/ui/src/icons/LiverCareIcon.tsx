import * as React from "react";

export interface LiverCareIconProps {
  className?: string;
  size?: number;
}

/**
 * Minimal LIVfit brand emblem: two-lobe liver cleanly centered inside two
 * non-overlapping curved recovery/cycle arrows.
 */
export function LiverCareIcon({ className, size = 48 }: LiverCareIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="LIVfit Liver Care"
    >
      {/* Top outer arc arrow (radius ~33 around 40,40 — clear of liver) */}
      <path
        d="M11 33C14 18 26 7 41 7C50.2 7 58.6 10.9 64.4 17.2"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M57 17.4L65.2 18.2L64.4 9.8"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Centered stylized liver (strictly inside x:21..59, y:28..52) */}
      <path
        d="M21 37.5C21 30.8 27 27.5 34.8 27.5C37.6 27.5 39.6 28.4 41 29.8C44 28.8 49.4 28.5 55.2 30.2C56.8 30.7 57.4 32.4 56 33.6C52.4 36.8 48.6 40.6 43.4 42.8C40.4 44.1 37.8 43.9 35.8 42.8C34 45.6 30 49.8 25 49.8C21.9 49.8 21 46.4 21 42.2V37.5Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Falciform lobe divider */}
      <path
        d="M40.5 29.8C38.8 34.4 37 39 35.8 42.8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />

      {/* Bottom outer arc arrow (radius ~33 around 40,40 — clear of liver) */}
      <path
        d="M69 47C66 62 54 73 39 73C29.8 73 21.4 69.1 15.6 62.8"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M23 62.6L14.8 61.8L15.6 70.2"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
