import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createStepwiseSolutionQuestionDescriptor,
  StepwiseSolutionQuestion,
} from "../index";

describe("StepwiseSolutionQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("validates steps progressively and exposes descriptor metadata", async () => {
    const user = userEvent.setup();

    render(
      createElement(StepwiseSolutionQuestion, {
        id: "stepwise-q1",
        type: "stepwise_solution_question",
        stem: "按步骤说明一元一次方程的求解过程。",
        steps: [
          {
            id: "s1",
            prompt: "先整理方程。",
            expectedAnswer: "移项",
            hint: "把含 x 的项放到一边。",
            score: 2,
          },
          {
            id: "s2",
            prompt: "再求出未知数。",
            keywords: ["化简", "得出结果"],
            hint: "完成化简并写出结果。",
            score: 2,
          },
        ],
        validationPerStep: true,
        allowBacktrack: true,
        showStepHints: true,
        showStepScore: true,
        maxAttempts: 3,
      }),
    );

    await user.type(screen.getByLabelText("step-response-1"), "移项");
    await user.click(screen.getByRole("button", { name: "validate current step" }));
    await user.type(screen.getByLabelText("step-response-2"), "化简后得出结果");
    await user.click(screen.getByRole("button", { name: "submit all" }));

    expect(screen.getByText("分步解题完成")).toBeTruthy();
    expect(
      createStepwiseSolutionQuestionDescriptor({
        id: "stepwise-q1",
        type: "stepwise_solution_question",
        stem: "按步骤说明一元一次方程的求解过程。",
        steps: ["先整理方程。", "再求出未知数。"],
        validationPerStep: true,
        allowBacktrack: true,
        showStepHints: true,
        showStepScore: true,
        maxAttempts: 3,
      }),
    ).toEqual({
      stepCount: 2,
      validationPerStep: true,
      allowBacktrack: true,
      showStepHints: true,
      showStepScore: true,
      maxAttempts: 3,
    });
  });
});
