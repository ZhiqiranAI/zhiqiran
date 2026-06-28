import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AboutPage } from "@/components/about-page";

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
  });
});
