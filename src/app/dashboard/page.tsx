import type { Metadata } from "next";
import { DashboardWorkspace } from "@/components/dashboard/DashboardWorkspace";

export const metadata: Metadata = {
  title: "Workspace",
  description: "BriefGenix application workspace for project brief triage and status tracking.",
};

export default function DashboardPage() {
  return <DashboardWorkspace />;
}
