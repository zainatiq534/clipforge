import type { Metadata } from "next";
import { BatchPage } from "@/components/dashboard/pages/BatchPage";

export const metadata: Metadata = {
  title: "Batch — ClipForge",
  description: "Batch clip jobs in ClipForge",
};

export default function Page() {
  return <BatchPage />;
}
