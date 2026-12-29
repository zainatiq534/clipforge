import type { Metadata } from "next";
import { CaptionsPage } from "@/components/dashboard/pages/CaptionsPage";

export const metadata: Metadata = {
  title: "Captions — ClipForge",
  description: "Caption styles for ClipForge shorts",
};

export default function Page() {
  return <CaptionsPage />;
}
