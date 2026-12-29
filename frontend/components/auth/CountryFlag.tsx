"use client";

import { hasFlag } from "country-flag-icons";
import "country-flag-icons/3x2/flags.css";
import { cn } from "@/lib/cn";

type CountryFlagProps = {
  code: string;
  title?: string;
  className?: string;
};

function FlagFallback({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-3.5 w-5 items-center justify-center rounded-[2px] bg-[#ece7f4] font-sans text-[8px] font-bold text-[#6e687b]",
        className,
      )}
      aria-hidden
    >
      {iso.slice(0, 2)}
    </span>
  );
}

/** CSS flags — avoids compiling every React flag component on signup. */
export function CountryFlag({ code, title, className }: CountryFlagProps) {
  const iso = code.toUpperCase();
  if (!hasFlag(iso)) return <FlagFallback iso={iso} className={className} />;

  return (
    <span
      title={title ?? iso}
      className={cn(
        `flag:${iso}`,
        "inline-block h-3.5 w-5 shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(20,16,40,0.08)]",
        className,
      )}
      aria-hidden={!title}
    />
  );
}
