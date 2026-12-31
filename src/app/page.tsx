import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { TransformationDemo } from "@/components/landing/TransformationDemo";
import { WorkflowSection } from "@/components/landing/WorkflowSection";
import { ScrollProgressBar } from "@/components/ui/ScrollProgressBar";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      <ScrollProgressBar />
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <TransformationDemo />
        <WorkflowSection />
        <FeaturesSection />
        <ClosingCta />
      </main>
      <Footer />
    </div>
  );
}
