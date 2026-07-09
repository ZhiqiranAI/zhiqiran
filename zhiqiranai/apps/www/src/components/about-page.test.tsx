import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AboutPage } from "@/components/about-page";

vi.mock("@/components/animations/scroll-reveal", () => ({
  ScrollReveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/ui/animated-border-trail", () => ({
  AnimatedBorderTrail: ({ children }: { children: ReactNode }) => (
    <div data-testid="animated-border-trail">{children}</div>
  ),
}));

vi.mock("@/components/ui/section-heading", () => ({
  SectionHeading: ({
    title,
    description,
  }: {
    title: string;
    description?: string;
  }) => (
    <section data-testid="section-heading">
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
    </section>
  ),
}));

vi.mock("@/lib/site-content", () => ({
  aboutPrinciples: [
    {
      title: "以理解为先",
      detail: "让学生先理解知识结构与推导过程。",
    },
  ],
  aboutTimeline: [
    {
      phase: "Phase 01",
      title: "建立认知",
      detail: "以结构化讲解沉淀清晰的学习路径。",
    },
  ],
}));

describe("AboutPage", () => {
  it("renders the about hero and principle content", () => {
    render(<AboutPage />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /重新定义 AI 时代的教学表达/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "以理解为先",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "建立认知",
      }),
    ).toBeInTheDocument();

    expect(screen.getByTestId("animated-border-trail")).toBeInTheDocument();
  });
});
