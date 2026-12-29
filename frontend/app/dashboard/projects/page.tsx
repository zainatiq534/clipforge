import type { Metadata } from "next";
import { ProjectsPage } from "@/components/dashboard/pages/ProjectsPage";

export const metadata: Metadata = {
  title: "Projects — ClipForge",
  description: "Your ClipForge projects and clips",
};

export default function Page() {
  return <ProjectsPage />;
}
