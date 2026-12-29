import type { Metadata } from "next";
import { EditorPage } from "@/components/dashboard/pages/EditorPage";

export const metadata: Metadata = {
  title: "Editor — ClipForge",
  description: "Edit shorts in ClipForge",
};

export default function Page() {
  return <EditorPage />;
}
