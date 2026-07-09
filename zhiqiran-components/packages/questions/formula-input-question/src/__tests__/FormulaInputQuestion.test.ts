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

    await user.click(screen.getByText("y", { selector: "button" }));
    await user.click(screen.getByText("+", { selector: "button" }));
    await user.click(screen.getByText("x", { selector: "button" }));
    await user.click(screen.getByText("提交答案", { selector: "button" }));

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

    await user.click(screen.getByText("x", { selector: "button" }));
    await user.click(screen.getByText("+", { selector: "button" }));
    await user.click(screen.getByText("y", { selector: "button" }));
    await user.click(screen.getByText("提交答案", { selector: "button" }));

    expect(screen.getByText("需要继续修正")).toBeTruthy();
    expect(screen.getAllByText(/结构类型不一致|公式结构/).length).toBeGreaterThan(0);
    await user.click(screen.getByText("显示答案", { selector: "button" }));
    expect(screen.getAllByText("\\frac{x}{2}").length).toBeGreaterThan(0);
    await user.click(screen.getByText("重新作答", { selector: "button" }));
    expect(screen.getByText(/当前状态\s*未作答/)).toBeTruthy();
  });
});
