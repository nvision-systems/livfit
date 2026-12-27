import * as React from "react";
import { cn } from "../../lib/utils";

export interface LiverCareIconProps {
  className?: string;
  size?: number;
  showWordmark?: boolean;
  wordmark?: string;
  wordmarkClassName?: string;
}

/**
 * Official LIVfit brand icon emblem (with optional Audiowide wordmark lockup).
 */
export function LiverCareIcon({
  className,
  size = 48,
  showWordmark = false,
  wordmark = "LIVFIT",
  wordmarkClassName,
}: LiverCareIconProps) {
  const icon = (
    <img
      src="/livfit-icon.png"
      width={size}
      height={size}
      alt={wordmark}
      style={{ width: size, height: size }}
      className={cn("shrink-0 rounded-xl object-cover", className)}
    />
  );

  if (!showWordmark) return icon;

  return (
    <span className="inline-flex items-center gap-2.5">
      {icon}
      <span
        className={cn(
          "font-logo leading-none tracking-wider text-slate-900",
          wordmarkClassName
        )}
        style={{ fontSize: Math.max(14, Math.round(size * 0.42)) }}
      >
        {wordmark}
      </span>
    </span>
  );
}
