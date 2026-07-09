import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { createNumericInputQuestionDescriptor, NumericInputQuestion } from "../index";

describe("NumericInputQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders descriptor and validates numeric attempts", async () => {
    const user = userEvent.setup();

    render(
      createElement(NumericInputQuestion, {
        id: "numeric-q1",
        type: "numeric_input_question",
        stem: "计算圆周率近似值",
        blanks: ["answer"],
        correctAnswers: [3.14],
        tolerance: 0.02,
        maxAttempts: 2,
        feedbackMode: "immediate",
        showUnits: false,
      }),
    );

    await user.type(screen.getByLabelText("answer"), "3.3");
    await user.click(screen.getByRole("button", { name: "提交答案" }));
    expect(screen.getByText(/作答次数 1\/2/)).toBeTruthy();

    await user.clear(screen.getByLabelText("answer"));
    await user.type(screen.getByLabelText("answer"), "3.15");
    await user.click(screen.getByRole("button", { name: "提交答案" }));

    expect(screen.getByText("回答正确")).toBeTruthy();
    expect(
      createNumericInputQuestionDescriptor({
        id: "numeric-q1",
        type: "numeric_input_question",
        stem: "计算圆周率近似值",
        blanks: ["answer"],
        correctAnswers: [3.14],
        tolerance: 0.02,
        maxAttempts: 2,
        feedbackMode: "immediate",
        showUnits: false,
      }),
    ).toEqual({
      blankCount: 1,
      maxAttempts: 2,
      feedbackMode: "immediate",
    });
  });

  it("reveals answers and resets question state", async () => {
    const user = userEvent.setup();

    render(
      createElement(NumericInputQuestion, {
        id: "numeric-q2",
        type: "numeric_input_question",
        stem: "2 + 2 = ?",
        blanks: ["answer"],
        correctAnswers: [4],
        maxAttempts: 1,
        feedbackMode: "deferred",
        showUnits: false,
      }),
    );

    await user.click(screen.getByRole("button", { name: "显示答案" }));
    expect(screen.getByText("正确答案：4")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "重新作答" }));
    expect(screen.queryByText("正确答案：4")).toBeNull();
  });
});
