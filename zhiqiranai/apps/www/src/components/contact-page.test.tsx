import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ContactPage } from "@/components/contact-page";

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
  });
});
