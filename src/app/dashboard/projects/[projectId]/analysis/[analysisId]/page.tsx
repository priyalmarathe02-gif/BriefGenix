import type { Metadata } from "next";
import { Suspense } from "react";
import { AnalysisWorkspaceView } from "@/components/analysis/AnalysisWorkspaceView";
import { ProjectWorkspaceSkeleton } from "@/components/dashboard/ProjectWorkspaceView";

export const metadata: Metadata = {
  title: "Analysis & Review",
  description:
    "BriefGenix evidence-backed requirement analysis results, clarification questions, and client confirmation workspace.",
};

async function AnalysisResolver({
  params,
}: {
  params: Promise<{ projectId: string; analysisId: string }>;
}) {
  const { projectId, analysisId } = await params;
  return (
    <AnalysisWorkspaceView
      projectId={decodeURIComponent(projectId)}
      analysisId={decodeURIComponent(analysisId)}
    />
  );
}

export default function ProjectAnalysisPage({
  params,
}: {
  params: Promise<{ projectId: string; analysisId: string }>;
}) {
  return (
    <Suspense fallback={<ProjectWorkspaceSkeleton />}>
      <AnalysisResolver params={params} />
    </Suspense>
  );
}
