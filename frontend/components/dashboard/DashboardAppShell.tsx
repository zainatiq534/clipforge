"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DASHBOARD_NAV } from "@/components/dashboard/dashboardNav";
import { DashboardMobileNav } from "@/components/dashboard/DashboardMobileNav";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { cn } from "@/lib/cn";

type DashboardAppShellProps = {
  children: ReactNode;
};

export function DashboardAppShell({ children }: DashboardAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isEditor = Boolean(pathname?.startsWith("/dashboard/editor"));
  const isSettings = Boolean(pathname?.startsWith("/dashboard/settings"));

  // Warm RSC routes + JS page chunks so sidebar clicks paint immediately
  useEffect(() => {
    for (const item of DASHBOARD_NAV) {
      router.prefetch(item.href);
    }
    router.prefetch("/dashboard/settings");
    router.prefetch("/dashboard/editor");

    const idle =
      typeof window !== "undefined" && "requestIdleCallback" in window
        ? window.requestIdleCallback.bind(window)
        : (cb: () => void) => window.setTimeout(cb, 120);

    const cancel =
      typeof window !== "undefined" && "cancelIdleCallback" in window
        ? window.cancelIdleCallback.bind(window)
        : (id: number) => window.clearTimeout(id);

    const id = idle(() => {
      void import("@/components/dashboard/pages/ProjectsPage");
      void import("@/components/dashboard/pages/UploadPage");
      void import("@/components/dashboard/pages/ViralPage");
      void import("@/components/dashboard/pages/SettingsPage");
      void import("@/components/dashboard/pages/EditorPage");
    });

    return () => cancel(id as number);
  }, [router]);

  return (
    <div
      className={cn(
        "relative w-full text-[#1a1a1f]",
        isEditor
          ? "h-dvh overflow-hidden bg-[#f7f5fc]"
          : cn("min-h-dvh", !isSettings && "bg-white"),
      )}
    >
      {isSettings ? (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <img
            src="/settings-atmosphere.jpg"
            alt=""
            className="h-full w-full object-cover object-center"
            decoding="async"
            fetchPriority="low"
          />
        </div>
      ) : null}

      <div
        className={cn(
          "relative z-10 flex w-full",
          isEditor
            ? "h-full flex-col overflow-hidden md:flex-row md:p-2"
            : cn(
                "min-h-dvh items-start gap-2 sm:gap-3 md:gap-4",
                "p-2 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:p-3 md:p-4 md:pb-4",
              ),
        )}
      >
        <div
          className={cn(
            "shrink-0",
            isEditor
              ? "hidden h-full self-stretch md:block"
              : "sticky top-3 z-20 hidden h-[calc(100dvh-1.5rem)] self-start sm:top-4 sm:h-[calc(100dvh-2rem)] md:block [&>*]:h-full",
          )}
        >
          <DashboardSidebar />
        </div>

        <div
          className={cn(
            "min-w-0 flex-1",
            isEditor
              ? "flex min-h-0 flex-col overflow-hidden p-2 pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:p-0 md:pb-0"
              : cn("overflow-x-hidden", isSettings && "bg-transparent"),
          )}
        >
          {isEditor ? (
            <div className="min-h-0 min-w-0 flex-1">{children}</div>
          ) : (
            children
          )}
        </div>
      </div>

      <DashboardMobileNav />
    </div>
  );
}
