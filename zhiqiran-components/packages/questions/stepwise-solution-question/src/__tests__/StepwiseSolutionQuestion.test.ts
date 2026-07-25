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
    await user.click(screen.getByRole("button", { name: "校验当前步骤" }));
    await user.type(screen.getByLabelText("step-response-2"), "化简后得出结果");
    await user.click(screen.getByRole("button", { name: "提交全部步骤" }));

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

  it("unlocks the next step editor when clicking the unlock button", async () => {
    const user = userEvent.setup();

    render(
      createElement(StepwiseSolutionQuestion, {
        id: "stepwise-q2",
        type: "stepwise_solution_question",
        stem: "按步骤分析修辞手法。",
        steps: [
          {
            id: "s1",
            prompt: "指出这句话使用了什么修辞手法？",
            expectedAnswer: "比喻",
          },
          {
            id: "s2",
            prompt: "本体和喻体分别是什么？",
            expectedAnswer: "本体是事物本身，喻体是用来比喻的对象。",
          },
        ],
        validationPerStep: true,
        allowBacktrack: true,
        showStepHints: true,
        showStepScore: false,
        maxAttempts: 3,
      }),
    );

    const secondStepEditor = screen.getByLabelText("step-response-2");
    expect(secondStepEditor.getAttribute("disabled")).not.toBeNull();

    await user.type(screen.getByLabelText("step-response-1"), "比喻");
    await user.click(screen.getByRole("button", { name: "解锁下一步" }));

    expect(screen.getByLabelText("step-response-2").getAttribute("disabled")).toBeNull();
  });
});
