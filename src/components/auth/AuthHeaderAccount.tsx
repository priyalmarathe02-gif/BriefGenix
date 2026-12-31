"use client";

import { LogOut, UserCheck } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/components/auth/AuthGuard";

export function AuthHeaderAccount() {
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
    setSigningOut(false);
  };

  return (
    <div className="flex items-center gap-2">
      <div
        title={user.email}
        className="hidden md:inline-flex h-7 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 text-[11.5px] text-[#c7c9d8]"
      >
        <UserCheck className="h-3 w-3 text-cyan-300" />
        <span className="max-w-[140px] truncate">{user.fullName}</span>
      </div>
      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={signingOut}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.025] px-2.5 text-[12px] leading-none text-[#989bae] transition-colors hover:border-white/[0.16] hover:text-white disabled:opacity-50 cursor-pointer"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">
          {signingOut ? "Signing out..." : "Log out"}
        </span>
      </button>
    </div>
  );
}
