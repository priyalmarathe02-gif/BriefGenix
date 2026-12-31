import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { MotionProvider } from "@/components/layout/MotionProvider";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "BriefGenix — Intelligent Project Brief Platform",
    template: "%s · BriefGenix",
  },
  description:
    "Know what the client wants before you build. BriefGenix transforms unstructured client input into structured requirements with clear Confirmed, Unclear, and Missing signals.",
};

export const viewport: Viewport = {
  themeColor: "#030306",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} dark h-full`}
    >
      <body className="min-h-full bg-[#030306] text-[#f4f4f8] antialiased flex flex-col selection:bg-violet-500/30">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
