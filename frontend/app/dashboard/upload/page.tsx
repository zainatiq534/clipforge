import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { DashboardPageFallback } from "@/components/dashboard/DashboardPageFallback";

export const metadata: Metadata = {
  title: "Upload — ClipForge",
  description: "Upload long-form video to ClipForge",
};

const UploadPage = dynamic(
  () =>
    import("@/components/dashboard/pages/UploadPage").then((m) => m.UploadPage),
  { loading: () => <DashboardPageFallback /> },
);

export default function Page() {
  return (
    <Suspense fallback={<DashboardPageFallback />}>
      <UploadPage />
    </Suspense>
  );
}
