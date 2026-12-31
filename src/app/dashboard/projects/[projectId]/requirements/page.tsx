import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectWorkspaceSkeleton } from "@/components/dashboard/ProjectWorkspaceView";
import { RequirementInputWorkspace } from "@/components/analysis/RequirementInputWorkspace";

export const metadata: Metadata = {
  title: "Add Client Requirements",
  description:
    "Submit verbatim client requests and run evidence-backed requirement analysis.",
};

async function RequirementInputResolver({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ requestId?: string }>;
}) {
  const [{ projectId }, resolvedSearch] = await Promise.all([
    params,
    searchParams,
  ]);
  return (
    <RequirementInputWorkspace
      projectId={decodeURIComponent(projectId)}
      initialRequestId={resolvedSearch.requestId}
    />
  );
}

export default function ProjectRequirementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ requestId?: string }>;
}) {
  return (
    <Suspense fallback={<ProjectWorkspaceSkeleton />}>
      <RequirementInputResolver params={params} searchParams={searchParams} />
    </Suspense>
  );
}
