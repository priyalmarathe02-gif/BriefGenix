"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { Button } from "@/components/ui/Button";
import { authService } from "@/lib/api/auth";
import { getStoredToken } from "@/lib/api/client";
import type { UserProfile } from "@/types/auth";

const NAV_LINKS = [
  { label: "Product", href: "/#product" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Features", href: "/#features" },
];

export function Navbar() {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sessionUser, setSessionUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      if (!getStoredToken()) {
        return;
      }
      const res = await authService.getMe();
      if (active && res.ok) {
        setSessionUser(res.data);
      }
    };
    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await authService.logout();
    setSessionUser(null);
    setMobileOpen(false);
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#030306]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center md:justify-self-start">
          <BriefGenixLogo href="/" />
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center justify-center gap-8 md:justify-self-center"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex h-8 items-center text-[13px] leading-none text-[#989bae] transition-colors duration-200 hover:text-[#f4f4f8]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center justify-end gap-2 md:justify-self-end">
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center px-2.5 text-[12.5px] leading-none text-[#989bae] transition-colors hover:text-[#f4f4f8]"
          >
            Dashboard
          </Link>
          {sessionUser ? (
            <>
              <span className="hidden lg:inline-flex h-7 items-center rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11.5px] text-[#c7c9d8]">
                {sessionUser.fullName}
              </span>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex h-8 items-center gap-1.5 px-2.5 text-[12.5px] leading-none text-[#c7c9d8] transition-colors hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log out</span>
              </button>
              <Button href="/dashboard" size="sm" variant="primary">
                Open Workspace
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-8 items-center px-2.5 text-[12.5px] leading-none text-[#c7c9d8] transition-colors hover:text-white"
              >
                Log in
              </Link>
              <Button href="/signup" size="sm" variant="primary">
                Start Building
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          className="inline-flex md:hidden items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.03] p-1.5 text-[#c7c9d8] hover:text-white"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-white/[0.06] bg-[#06060b]/95 md:hidden"
          >
            <div className="flex flex-col gap-1 px-4 py-4">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-2.5 py-2 text-[13px] text-[#b4b7c7] hover:bg-white/[0.04] hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2.5 py-2 text-[13px] text-[#b4b7c7] hover:bg-white/[0.04] hover:text-white"
              >
                Dashboard
              </Link>
              <div className="mt-2 flex items-center gap-2 border-t border-white/[0.06] pt-3">
                {sessionUser ? (
                  <>
                    <Button
                      href="/dashboard"
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      onClick={() => setMobileOpen(false)}
                    >
                      Open Workspace
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => void handleLogout()}
                    >
                      Log out
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      href="/login"
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => setMobileOpen(false)}
                    >
                      Log in
                    </Button>
                    <Button
                      href="/signup"
                      size="sm"
                      variant="primary"
                      className="flex-1"
                      onClick={() => setMobileOpen(false)}
                    >
                      Start Building
                    </Button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
