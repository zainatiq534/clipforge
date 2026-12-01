"use client";

import { useRouter } from "next/navigation";
import { GradientButton } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { softPush } from "@/lib/softNavigate";

type UpgradeCardProps = {
  planLabel?: string;
  storagePercent?: number;
  className?: string;
};

export function UpgradeCard({
  planLabel = "Free",
  storagePercent = 0,
  className,
}: UpgradeCardProps) {
  const router = useRouter();
  const nearLimit = storagePercent >= 70;

  return (
    <section
      className={cn(
        "relative flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-[18px] bg-[#ede9fe] p-3 shadow-[0_8px_22px_rgba(124,58,237,0.12)]",
        className,
      )}
    >
      <div className="relative z-10">
        <p className="font-sans text-[10px] font-semibold tracking-wide text-[#7c3aed] uppercase">
          {planLabel} plan · {Math.round(storagePercent)}% used
        </p>
        <h2 className="mt-1 max-w-[12rem] font-sans text-[0.98rem] leading-snug font-extrabold text-[#111827]">
          {nearLimit ? "Running low on space" : "Unleash Your Potential"}
        </h2>
      </div>
      <GradientButton
        size="sm"
        className="relative z-10 mt-3 w-fit"
        onClick={() => softPush(router, "/dashboard/settings?tab=storage")}
      >
        {planLabel === "Studio" ? "Manage plan" : "Upgrade plan"}
      </GradientButton>

      <div
        className="pointer-events-none absolute -right-3 -bottom-4 h-16 w-16"
        aria-hidden
      >
        <div className="absolute inset-0 rounded-full border-[8px] border-[#a78bfa]/55" />
        <div className="absolute inset-3 rounded-full border-[6px] border-[#8b5cf6]/45" />
        <div className="absolute inset-7 rounded-full bg-gradient-to-br from-[#8b5cf6]/40 to-[#3b82f6]/35" />
      </div>
    </section>
  );
}
