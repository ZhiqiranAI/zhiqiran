import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomePage } from "./home-page";

describe("HomePage", () => {
  it("renders the www hero and workspace structure details", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /zhiqiranxyz 的前端入口/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getAllByText("apps/www").length).toBeGreaterThan(0);
    expect(screen.getAllByText("packages/core").length).toBeGreaterThan(0);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /Monorepo 结构保持不变/i,
      }),
    ).toBeInTheDocument();
  });
});
