import Link from "next/link";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-[#030306]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <BriefGenixLogo href="/" size="sm" />
          <p className="text-[12px] text-[#66697d]">
            Structured requirement intelligence for product & engineering teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[#83869b]">
          <Link href="/#product" className="transition-colors hover:text-[#f4f4f8]">
            Product
          </Link>
          <Link href="/#how-it-works" className="transition-colors hover:text-[#f4f4f8]">
            How It Works
          </Link>
          <Link href="/#features" className="transition-colors hover:text-[#f4f4f8]">
            Features
          </Link>
          <Link href="/dashboard" className="transition-colors hover:text-[#f4f4f8]">
            Dashboard
          </Link>
          <Link href="/login" className="transition-colors hover:text-[#f4f4f8]">
            Log in
          </Link>
          <Link href="/signup" className="transition-colors hover:text-[#f4f4f8]">
            Sign up
          </Link>
        </div>

        <p className="text-[11.5px] font-mono text-[#525566]">
          © 2026 BriefGenix
        </p>
      </div>
    </footer>
  );
}
