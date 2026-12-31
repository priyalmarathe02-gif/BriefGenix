import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log In",
  description: "Sign in to your BriefGenix workspace.",
};

export default function LoginPage() {
  return <LoginForm />;
}
