import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomePage } from "@/components/home-page";

describe("HomePage", () => {
  it("renders the hero title and primary actions", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /让答案不止有结果/i,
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
  });
});
