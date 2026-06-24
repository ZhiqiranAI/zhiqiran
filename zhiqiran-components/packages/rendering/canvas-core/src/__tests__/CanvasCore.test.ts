import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { clampRange, MathCanvas2D, resolvePadding } from "../index";

describe("CanvasCore", () => {
  afterEach(() => {
    cleanup();
  });

  it("exports viewport and theme helpers", () => {
    expect(clampRange([5, 1])).toEqual([1, 5]);
    expect(resolvePadding(12)).toEqual({
      top: 12,
      right: 12,
      bottom: 12,
      left: 12,
    });
  });

  it("renders a math canvas container", () => {
    render(
      createElement(
        MathCanvas2D,
        {
          width: 320,
          height: 180,
        },
        createElement("text", { x: 10, y: 20 }, "canvas-core"),
      ),
    );

    expect(screen.getByText("canvas-core")).toBeTruthy();
  });
});
