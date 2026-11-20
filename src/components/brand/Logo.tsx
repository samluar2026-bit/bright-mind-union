import { cn } from "@/lib/utils";
import { useId } from "react";

/** POWERFUL AI mark: hexagonal tech core with a power spark. */
export function LogoMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" className={cn("h-8 w-8", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`pg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--electric)" />
          <stop offset="1" stopColor="var(--neon)" />
        </linearGradient>
      </defs>
      <path d="M32 6 54 18.7v26.6L32 58 10 45.3V18.7Z" fill="none" stroke={`url(#pg-${id})`} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M32 15 46 23v18l-14 8-14-8V23Z" fill={`url(#pg-${id})`} opacity="0.14" />
      <circle cx="32" cy="6" r="2.4" fill="var(--neon)" />
      <circle cx="54" cy="45.3" r="2.4" fill="var(--electric)" />
      <circle cx="10" cy="45.3" r="2.4" fill="var(--electric)" />
      <path className={animated ? "animate-core" : undefined} d="M35.5 16 23 35h8.5L28 48l13.5-19.5H33l2.5-12.5Z" fill={`url(#pg-${id})`} />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {!compact && (
        <span className="font-display text-[15px] font-bold tracking-[0.14em]">
          POWERFUL <span className="text-brand">AI</span>
        </span>
      )}
    </span>
  );
}
