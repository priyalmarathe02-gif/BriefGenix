import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ProjectWorkspaceSkeleton,
  ProjectWorkspaceView,
} from "@/components/dashboard/ProjectWorkspaceView";

export const metadata: Metadata = {
  title: "Project Workspace",
  description:
    "BriefGenix project workspace displaying project overview, client request history, and requirement triage counts.",
};

async function ProjectWorkspaceResolver({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <ProjectWorkspaceView projectId={decodeURIComponent(projectId)} />;
}

export default function ProjectWorkspacePage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense fallback={<ProjectWorkspaceSkeleton />}>
      <ProjectWorkspaceResolver params={params} />
    </Suspense>
  );
}
