import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createFormulaRenderingDescriptor,
  FormulaTransformView,
  SymbolPalette,
} from "../index";

describe("FormulaRendering", () => {
  afterEach(() => {
    cleanup();
  });

  it("describes transform and palette configuration", () => {
    expect(
      createFormulaRenderingDescriptor({
        transformView: {
          sourceExpression: "x+1",
          targetExpression: "x+2",
          showStepDiff: true,
          showHighlight: true,
          showReasonLabels: true,
          steps: [{ id: "step-1", expression: "x+2", reason: "常数项增加" }],
        },
        symbolPalette: {
          groups: ["basic"],
          showSearch: true,
          showRecent: true,
          showTemplates: true,
          paletteGroups: [{ id: "basic", label: "基础", symbols: ["+", "-", "\\sqrt"] }],
        },
      }),
    ).toEqual({
      stepCount: 1,
      paletteGroupCount: 1,
    });
  });

  it("renders transformation steps and highlights changed terms", () => {
    render(
      createElement(FormulaTransformView, {
        sourceExpression: "x+1",
        targetExpression: "x+2",
        showStepDiff: true,
        showHighlight: true,
        showReasonLabels: true,
        steps: [{ id: "step-1", expression: "x+2", reason: "常数项增加" }],
      }),
    );

    expect(screen.getByText("公式变形对比")).toBeTruthy();
    expect(screen.getByText("常数项增加")).toBeTruthy();
    expect(screen.getAllByText("2").length).toBeGreaterThan(0);
  });

  it("filters palette groups and emits symbol/template inserts", async () => {
    const user = userEvent.setup();
    const onInsertSymbol = vi.fn();
    const onInsertTemplate = vi.fn();

    render(
      createElement(SymbolPalette, {
        groups: ["basic", "functions"],
        showSearch: true,
        showRecent: true,
        showTemplates: true,
        paletteGroups: [
          { id: "basic", label: "基础", symbols: ["+", "-", "\\sqrt"] },
          { id: "functions", label: "函数", symbols: ["sin", "cos"] },
        ],
        templates: [{ id: "quadratic", label: "二次式", value: "ax^2+bx+c" }],
        recentSymbols: ["x", "y"],
        pinnedSymbols: ["\\sqrt"],
        onInsertSymbol,
        onInsertTemplate,
      }),
    );

    await user.click(screen.getByText("函数", { selector: "button" }));
    await user.type(screen.getByPlaceholderText("搜索符号或函数"), "sin");

    const sinButton = Array.from(document.querySelectorAll("button")).find((button) =>
      button.textContent?.replace(/\s+/g, "").includes("sin"),
    );
    expect(sinButton).toBeTruthy();
    await user.click(sinButton!);

    const quadraticTemplateButton = Array.from(document.querySelectorAll("button")).find((button) =>
      button.textContent?.replace(/\s+/g, "").includes("二次式"),
    );
    expect(quadraticTemplateButton).toBeTruthy();
    await user.click(quadraticTemplateButton!);

    expect(onInsertSymbol).toHaveBeenCalledWith("sin");
    expect(onInsertTemplate).toHaveBeenCalledWith("quadratic");
    expect(screen.getByText("\\sqrt")).toBeTruthy();
  });
});
