import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ScenariosPage } from "@/components/scenarios-page";

vi.mock("@/components/animations/scroll-reveal", () => ({
  ScrollReveal: ({ children }: { children: ReactNode }) => <>{children}</>,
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
  audiences: [
    {
      role: "学生",
      payoff: "把不会的问题讲明白。",
      summary: "从题目到思路形成完整理解。",
      icon: () => <svg aria-hidden="true" />,
    },
  ],
  scenarioJourney: ["导出分享为可复用学习材料"],
}));

describe("ScenariosPage", () => {
  it("renders audience benefits and scenario journey", () => {
    render(<ScenariosPage />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /服务真实教学场景/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "学生",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "从提问到复用",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("导出分享为可复用学习材料")).toBeInTheDocument();
  });
});
