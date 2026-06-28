import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ScenariosPage } from "@/components/scenarios-page";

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
