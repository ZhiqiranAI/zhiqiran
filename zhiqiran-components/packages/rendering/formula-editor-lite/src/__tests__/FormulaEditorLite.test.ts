import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createFormulaEditorLiteDescriptor, FormulaEditorLite } from "../index";

function createBaseProps() {
  return {
    initialExpression: "x+1",
    mode: "input" as const,
    showVirtualKeyboard: true,
    allowFractions: true,
    allowRoots: true,
    allowPowers: true,
    allowGreek: false,
    allowFunctions: false,
    allowedSymbols: ["+", "-", "*", "/", "^", "\\frac", "\\sqrt", "(", ")"],
    readonly: false,
    showPreview: true,
    showStructureHints: true,
  };
}

describe("FormulaEditorLite", () => {
  afterEach(() => {
    cleanup();
  });

  it("describes editor props", () => {
    expect(createFormulaEditorLiteDescriptor(createBaseProps())).toEqual({
      mode: "input",
      symbolCount: 9,
    });
  });

  it("renders preview and structure hints", () => {
    render(createElement(FormulaEditorLite, createBaseProps()));

    expect(screen.getByText("可编辑公式输入")).toBeTruthy();
    expect(screen.getAllByText("preview").length).toBeGreaterThan(0);
    expect(screen.getAllByText("structure").length).toBeGreaterThan(0);
  });

  it("supports inserting token, deleting, resetting and locking", async () => {
    const user = userEvent.setup();
    const onExpressionChange = vi.fn();

    render(
      createElement(FormulaEditorLite, {
        ...createBaseProps(),
        onExpressionChange,
      }),
    );

    await user.click(screen.getAllByRole("button", { name: "\\sqrt" }).at(-1)!);
    expect(onExpressionChange).toHaveBeenCalled();

    await user.click(screen.getAllByRole("button", { name: "delete" }).at(-1)!);
    await user.click(screen.getAllByRole("button", { name: "reset" }).at(-1)!);
    await user.click(screen.getByRole("button", { name: "lock" }));
    await user.click(screen.getAllByRole("button", { name: "x" }).at(-1)!);

    const lastCall =
      onExpressionChange.mock.calls[onExpressionChange.mock.calls.length - 1]?.[0];
    expect(lastCall).toBe("x+1");
  });
});
