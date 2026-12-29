import type { Metadata } from "next";
import { ViralPage } from "@/components/dashboard/pages/ViralPage";

export const metadata: Metadata = {
  title: "Viral clips — ClipForge",
  description: "Review viral-ready clips",
};

export default function Page() {
  return <ViralPage />;
}
