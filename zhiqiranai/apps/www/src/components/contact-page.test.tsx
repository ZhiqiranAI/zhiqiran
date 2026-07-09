import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ContactPage } from "@/components/contact-page";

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
  contactMethods: [
    {
      title: "联系邮箱",
      detail: "通过邮件沟通体验与合作需求。",
      value: "hello@zhiqiran.ai",
      href: "mailto:hello@zhiqiran.ai",
    },
  ],
  faqItems: [
    {
      question: "是否支持演示？",
      answer: "支持按需演示与方案沟通。",
    },
  ],
}));

describe("ContactPage", () => {
  it("renders contact methods and faq content", () => {
    render(<ContactPage />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /体验、演示与合作/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: /hello@zhiqiran.ai/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "常见问题",
      }),
    ).toBeInTheDocument();

    expect(screen.getAllByTestId("animated-border-trail").length).toBeGreaterThan(0);
  });
});
