import type { Metadata } from "next";
import { ReframePage } from "@/components/dashboard/pages/ReframePage";

export const metadata: Metadata = {
  title: "Reframe — ClipForge",
  description: "Reframe clips for vertical platforms",
};

export default function Page() {
  return <ReframePage />;
}
