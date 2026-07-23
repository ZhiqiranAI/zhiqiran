import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HomePage } from "@/components/home-page";

vi.mock("@/components/animations/scroll-reveal", () => ({
  ScrollReveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/sections/hero-section", () => ({
  HeroSection: () => (
    <section data-testid="hero-section">
      <h1>让每一次求解，不止得到答案，更能见到所以然</h1>
      <a href="/try">立即体验</a>
    </section>
  ),
}));

vi.mock("@/components/sections/value-section", () => ({
  ValueSection: () => (
    <section data-testid="value-section">
      <h2>从知道答案，到真正理解答案</h2>
    </section>
  ),
}));

vi.mock("@/components/sections/capabilities-section", () => ({
  CapabilitiesSection: () => <section data-testid="capabilities-section" />,
}));

vi.mock("@/components/sections/process-section", () => ({
  ProcessSection: () => <section data-testid="process-section" />,
}));

vi.mock("@/components/sections/subjects-section", () => ({
  SubjectsSection: () => (
    <section data-testid="subjects-section">
      <h2>面向多学科的教学表达系统</h2>
    </section>
  ),
}));

vi.mock("@/components/sections/audience-section", () => ({
  AudienceSection: () => <section data-testid="audience-section" />,
}));

vi.mock("@/components/sections/trust-demo-section", () => ({
  TrustDemoSection: () => <section data-testid="trust-demo-section" />,
}));

vi.mock("@/components/sections/cta-section", () => ({
  CtaSection: () => <section data-testid="cta-section" />,
}));

describe("HomePage", () => {
  it("renders the hero title and primary actions", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /让每一次求解/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole("link", {
        name: "立即体验",
      }).length,
    ).toBeGreaterThan(0);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /从知道答案/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /面向多学科/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByTestId("capabilities-section")).toBeInTheDocument();
    expect(screen.getByTestId("process-section")).toBeInTheDocument();
    expect(screen.getByTestId("audience-section")).toBeInTheDocument();
    expect(screen.getByTestId("trust-demo-section")).toBeInTheDocument();
    expect(screen.getByTestId("cta-section")).toBeInTheDocument();
  });
});
