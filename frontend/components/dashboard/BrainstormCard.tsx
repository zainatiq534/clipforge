"use client";

import Link from "next/link";
import { Flame } from "lucide-react";
import { cn } from "@/lib/cn";

type BrainstormCardProps = {
  topScore?: number;
  clipCount?: number;
  className?: string;
};

export function BrainstormCard({
  topScore = 0,
  clipCount = 0,
  className,
}: BrainstormCardProps) {
  return (
    <Link
      href="/dashboard/viral"
      className={cn(
        "flex h-full min-h-0 items-center gap-2.5 rounded-[18px] bg-gradient-to-r from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] px-3.5 py-3 shadow-[0_10px_28px_rgba(99,102,241,0.28)] transition hover:brightness-105",
        className,
      )}
    >
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[12px] bg-white/20 text-white">
        <Flame className="h-4 w-4" strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="font-sans text-[12px] font-semibold text-white">
          {clipCount
            ? `Top viral score ${topScore || "—"}`
            : "Generate viral scores"}
        </p>
        <p className="truncate font-sans text-[10px] text-white/80">
          {clipCount
            ? `${clipCount} clip${clipCount === 1 ? "" : "s"} ranked`
            : "Open Viral Score after clipping"}
        </p>
      </div>
    </Link>
  );
}
