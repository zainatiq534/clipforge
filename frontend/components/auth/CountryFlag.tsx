"use client";

import type { ReactElement } from "react";
import { hasFlag } from "country-flag-icons";
import * as FlagIcons from "country-flag-icons/react/3x2";
import { cn } from "@/lib/cn";

type FlagComponent = (props: {
  title?: string;
  className?: string;
}) => ReactElement;

type CountryFlagProps = {
  code: string;
  title?: string;
  className?: string;
};

/** SVG flags — emoji flags often fail to render on Windows Chrome. */
export function CountryFlag({ code, title, className }: CountryFlagProps) {
  const iso = code.toUpperCase();
  if (!hasFlag(iso)) {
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

  const Flag = (FlagIcons as Record<string, FlagComponent>)[iso];
  if (!Flag) {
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

  return (
    <Flag
      title={title ?? iso}
      className={cn(
        "inline-block h-3.5 w-5 shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_rgba(20,16,40,0.08)]",
        className,
      )}
    />
  );
}
