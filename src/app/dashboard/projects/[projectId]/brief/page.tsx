import type { Metadata } from "next";
import { Suspense } from "react";
import { BriefLauncherView } from "@/components/brief/BriefLauncherView";
import { ProjectWorkspaceSkeleton } from "@/components/dashboard/ProjectWorkspaceView";

export const metadata: Metadata = {
  title: "Project Briefs",
  description:
    "Generate and open evidence-backed structured project briefs in BriefGenix.",
};

async function BriefLauncherResolver({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <BriefLauncherView projectId={decodeURIComponent(projectId)} />;
}

export default function ProjectBriefIndexPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<ProjectWorkspaceSkeleton />}>
      <BriefLauncherResolver params={params} />
    </Suspense>
  );
}
