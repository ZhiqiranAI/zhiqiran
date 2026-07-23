import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CtaSection } from "@/components/sections/cta-section";

vi.mock("@/components/ui/animated-border-trail", () => ({
  AnimatedBorderTrail: ({ children }: { children: ReactNode }) => (
    <div data-testid="animated-border-trail">{children}</div>
  ),
}));

describe("CtaSection", () => {
  it("shows a coming soon toast for each cta action", () => {
    render(<CtaSection />);

    for (const label of ["立即体验", "观看演示", "联系合作"]) {
      fireEvent.click(screen.getByRole("link", { name: label }));
      expect(screen.getByRole("status")).toHaveTextContent("即将上线");
    }
  });
});
