import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  appendFormulaToken,
  createFormulaInputQuestionDescriptor,
  FormulaInputQuestion,
} from "../index";

describe("FormulaInputQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("accepts equivalent formulas and exposes descriptor helpers", async () => {
    const user = userEvent.setup();

    render(
      createElement(FormulaInputQuestion, {
        id: "formula-q1",
        type: "formula_input_question",
        stem: "输入与 x+y 等价的公式",
        expectedExpression: "x+y",
        equivalenceRules: ["commutative_addition"],
        showStructureHint: true,
        allowSymbolPalette: true,
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getAllByRole("button", { name: "y" })[0]!);
    await user.click(screen.getAllByRole("button", { name: "+" })[0]!);
    await user.click(screen.getAllByRole("button", { name: "x" })[0]!);
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("公式等价")).toBeTruthy();
    expect(
      createFormulaInputQuestionDescriptor({
        id: "formula-q1",
        type: "formula_input_question",
        stem: "输入与 x+y 等价的公式",
        expectedExpression: "x+y",
        equivalenceRules: ["commutative_addition"],
        showStructureHint: true,
        allowSymbolPalette: true,
        maxAttempts: 2,
      }),
    ).toEqual({
      expectedExpression: "x+y",
      equivalenceRuleCount: 1,
      showStructureHint: true,
      allowSymbolPalette: true,
    });
    expect(appendFormulaToken("x", "^")).toBe("x^2");
  });

  it("shows structure issues and can reset or reveal answers", async () => {
    const user = userEvent.setup();

    render(
      createElement(FormulaInputQuestion, {
        id: "formula-q2",
        type: "formula_input_question",
        stem: "输入分数结构",
        expectedExpression: "\\frac{x}{2}",
        equivalenceRules: [],
        showStructureHint: true,
        allowSymbolPalette: true,
        maxAttempts: 1,
      }),
    );

    await user.click(screen.getAllByRole("button", { name: "x" })[0]!);
    await user.click(screen.getAllByRole("button", { name: "+" })[0]!);
    await user.click(screen.getAllByRole("button", { name: "y" })[0]!);
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("需要继续修正")).toBeTruthy();
    expect(screen.getAllByText(/结构类型不一致|公式结构/).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "reveal" }));
    expect(screen.getAllByText("\\frac{x}{2}").length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole("button", { name: "reset" }).at(-1)!);
    expect(screen.getByText("请输入公式")).toBeTruthy();
  });
});
