import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { AudienceSection } from "@/components/sections/audience-section";
import { CapabilitiesSection } from "@/components/sections/capabilities-section";
import { CtaSection } from "@/components/sections/cta-section";
import { HeroSection } from "@/components/sections/hero-section";
import { ProcessSection } from "@/components/sections/process-section";
import { SubjectsSection } from "@/components/sections/subjects-section";
import { TrustDemoSection } from "@/components/sections/trust-demo-section";
import { ValueSection } from "@/components/sections/value-section";

export function HomePage() {
  return (
    <ScrollReveal>
      <main>
        <HeroSection />
        <ValueSection />
        <CapabilitiesSection />
        <ProcessSection />
        <SubjectsSection />
        <AudienceSection />
        <TrustDemoSection />
        <CtaSection />
      </main>
    </ScrollReveal>
  );
}
