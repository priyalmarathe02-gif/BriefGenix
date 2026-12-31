import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Complete password recovery for your BriefGenix account.",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
