import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProductsPage } from "@/components/products-page";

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
  });
});
