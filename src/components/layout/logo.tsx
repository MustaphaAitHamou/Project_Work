import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Tamurt Jobs logo (Tamurt Services art direction): the red TAMURT word with its ⵜⴰⵎⵓⵔⵜ line, "Jobs"
 * in royal blue, and the yellow BETA mention under "Jobs" (outlined from Plus Jakarta Sans Bold by
 * scripts/brand/beta-wordmark.py, so it renders identically everywhere).
 * Files live in public/brand: one version for light backgrounds, one for dark (switched with the theme).
 *
 * Heights: the BETA line extends the drawing downwards (viewBox 722 × 225 instead of 722 × 207), so
 * the logo is 225/207 taller than before (30.4 px / 34.8 px instead of 28 / 32 px): TAMURT and Jobs
 * keep exactly their previous size.
 */
export function Logo({ className, label = "Tamurt Jobs BETA", onDark = false }: { className?: string; label?: string; onDark?: boolean }) {
  // On the night-blue surfaces (footer), always the version for dark backgrounds.
  if (onDark) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <Image src="/brand/wordmark-sombre.svg" alt={label} width={112} height={35} unoptimized className="h-[34.8px] w-auto" />
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center", className)}>
      <Image src="/brand/wordmark.svg" alt={label} width={112} height={35} unoptimized priority className="h-[30.4px] w-auto min-[380px]:h-[34.8px] dark:hidden" />
      <Image src="/brand/wordmark-sombre.svg" alt={label} width={112} height={35} unoptimized className="hidden h-[30.4px] w-auto min-[380px]:h-[34.8px] dark:block" />
    </span>
  );
}
