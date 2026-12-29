import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardPageFallback } from "@/components/dashboard/DashboardPageFallback";
import { UploadPage } from "@/components/dashboard/pages/UploadPage";

export const metadata: Metadata = {
  title: "Upload — ClipForge",
  description: "Upload long-form video to ClipForge",
};

export default function Page() {
  return (
    <Suspense fallback={<DashboardPageFallback />}>
      <UploadPage />
    </Suspense>
  );
}
