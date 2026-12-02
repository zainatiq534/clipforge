import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { DashboardPageFallback } from "@/components/dashboard/DashboardPageFallback";

export const metadata: Metadata = {
  title: "Projects — ClipForge",
  description: "ClipForge projects and videos",
};

const ProjectsPage = dynamic(
  () =>
    import("@/components/dashboard/pages/ProjectsPage").then(
      (m) => m.ProjectsPage,
    ),
  { loading: () => <DashboardPageFallback /> },
);

export default function Page() {
  return <ProjectsPage />;
}
