import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { DashboardPageFallback } from "@/components/dashboard/DashboardPageFallback";

export const metadata: Metadata = {
  title: "Settings — ClipForge",
  description: "ClipForge workspace settings",
};

const SettingsPage = dynamic(
  () =>
    import("@/components/dashboard/pages/SettingsPage").then(
      (m) => m.SettingsPage,
    ),
  { loading: () => <DashboardPageFallback /> },
);

export default function Page() {
  return (
    <Suspense fallback={<DashboardPageFallback />}>
      <SettingsPage />
    </Suspense>
  );
}
