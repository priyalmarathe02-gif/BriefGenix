"use client";

import { Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { Button } from "@/components/ui/Button";
import { authService } from "@/lib/api/auth";
import { clearStoredToken } from "@/lib/api/client";
import type { UserProfile } from "@/types/auth";

interface AuthContextValue {
  user: UserProfile | null;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  logout: async () => {},
  refreshSession: async () => {},
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();

  const [status, setStatus] = useState<
    "checking" | "authenticated" | "unauthenticated" | "connection_error"
  >("checking");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const buildLoginRedirectUrl = useCallback(() => {
    const pathname =
      typeof window !== "undefined" ? window.location.pathname : "/dashboard";
    const search =
      typeof window !== "undefined" ? window.location.search : "";
    const target = `${pathname || "/dashboard"}${search}`;
    return `/login?next=${encodeURIComponent(target)}`;
  }, []);

  const verifySession = useCallback(async () => {
    setStatus("checking");
    setErrorMessage(null);

    const res = await authService.getMe();
    if (res.ok) {
      setUser(res.data);
      setStatus("authenticated");
      return;
    }

    if (res.error.status === 401 || res.error.status === 403) {
      clearStoredToken();
      setUser(null);
      setStatus("unauthenticated");
      router.replace(buildLoginRedirectUrl());
      return;
    }

    setUser(null);
    setErrorMessage(res.error.message);
    setStatus("connection_error");
  }, [buildLoginRedirectUrl, router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void verifySession();
    }, 0);
    return () => clearTimeout(timer);
  }, [verifySession]);

  const handleLogout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    router.push("/login");
  }, [router]);

  if (status === "checking" || status === "unauthenticated") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#030306] px-4 text-[#f4f4f8]">
        <BriefGenixLogo href="/" size="sm" />
        <div className="mt-6 flex items-center gap-2.5 text-[13px] text-[#989bae]">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
          <span>
            {status === "checking"
              ? "Verifying workspace session..."
              : "Redirecting to sign in..."}
          </span>
        </div>
      </div>
    );
  }

  if (status === "connection_error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#030306] px-4 text-[#f4f4f8]">
        <div className="w-full max-w-md rounded-xl border border-fuchsia-400/25 bg-[#07070d] p-6 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">
            Session Verification Failed
          </p>
          <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.1rem] font-medium text-[#f4f4f8]">
            Unable to reach BriefGenix backend
          </h1>
          <p className="mt-2 text-[12.5px] leading-[1.6] text-[#989bae]">
            {errorMessage ??
              "Could not verify your session with the BriefGenix API server."}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={() => void verifySession()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
            <Link
              href="/login"
              className="inline-flex h-8 items-center rounded-lg border border-white/[0.09] px-3 text-[12px] text-[#c7c9d8] hover:text-white"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{ user, logout: handleLogout, refreshSession: verifySession }}
    >
      {children}
    </AuthContext.Provider>
  );
}
