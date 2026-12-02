import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { DashboardPageFallback } from "@/components/dashboard/DashboardPageFallback";

export const metadata: Metadata = {
  title: "Viral Score — ClipForge",
  description: "AI viral score ranking for your clips",
};

const ViralPage = dynamic(
  () =>
    import("@/components/dashboard/pages/ViralPage").then((m) => m.ViralPage),
  { loading: () => <DashboardPageFallback /> },
);

export default function Page() {
  return <ViralPage />;
}
