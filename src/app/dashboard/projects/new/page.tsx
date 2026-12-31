import type { Metadata } from "next";
import { NewProjectView } from "@/components/dashboard/NewProjectView";

export const metadata: Metadata = {
  title: "Create Project",
  description: "Create a new BriefGenix project workspace.",
};

export default function NewProjectPage() {
  return <NewProjectView />;
}
