import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProductsPage } from "@/components/products-page";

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
  subjects: [
    {
      name: "知其数",
      english: "Math",
      tagline: "用可视化方式讲清楚数学推导。",
      state: "Available",
      icon: () => <svg aria-hidden="true" />,
    },
  ],
  subjectProfiles: [
    {
      name: "知其数",
      summary: "聚焦数学表达与可视化讲解。",
      details: ["公式演示"],
    },
  ],
}));

describe("ProductsPage", () => {
  it("renders the product matrix and subject cards", () => {
    render(<ProductsPage />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /知其然学科产品矩阵/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "知其然",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "知其数",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("公式演示")).toBeInTheDocument();
    expect(screen.getByTestId("animated-border-trail")).toBeInTheDocument();
  });
});
