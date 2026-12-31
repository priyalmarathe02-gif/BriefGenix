import type { Metadata } from "next";
import { Suspense } from "react";
import { BriefWorkspaceView } from "@/components/brief/BriefWorkspaceView";
import { ProjectWorkspaceSkeleton } from "@/components/dashboard/ProjectWorkspaceView";

export const metadata: Metadata = {
  title: "Project Brief Editor",
  description:
    "Review, edit, save, and export structured evidence-backed BriefGenix project briefs.",
};

async function BriefEditorResolver({
  params,
}: {
  params: Promise<{ projectId: string; briefId: string }>;
}) {
  const { projectId, briefId } = await params;
  return (
    <BriefWorkspaceView
      projectId={decodeURIComponent(projectId)}
      briefId={decodeURIComponent(briefId)}
    />
  );
}

export default function ProjectBriefDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; briefId: string }>;
}) {
  return (
    <Suspense fallback={<ProjectWorkspaceSkeleton />}>
      <BriefEditorResolver params={params} />
    </Suspense>
  );
}
