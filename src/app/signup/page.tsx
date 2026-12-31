import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Sign Up",
  description: "Create a BriefGenix account to structure client project briefs.",
};

export default function SignupPage() {
  return <SignupForm />;
}
