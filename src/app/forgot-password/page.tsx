import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Request password recovery instructions for your BriefGenix account.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
