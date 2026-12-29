import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardPageFallback } from "@/components/dashboard/DashboardPageFallback";
import { SettingsPage } from "@/components/dashboard/pages/SettingsPage";

export const metadata: Metadata = {
  title: "Settings — ClipForge",
  description: "ClipForge account and plan settings",
};

export default function Page() {
  return (
    <Suspense fallback={<DashboardPageFallback />}>
      <SettingsPage />
    </Suspense>
  );
}
