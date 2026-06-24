import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createMultipleChoiceQuestionDescriptor,
  MultipleChoiceQuestion,
} from "../index";

describe("MultipleChoiceQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("enforces max selections and scores exact option sets", async () => {
    const user = userEvent.setup();

    render(
      createElement(MultipleChoiceQuestion, {
        id: "multiple-choice-q1",
        type: "multiple_choice_question",
        stem: "选择所有质数",
        question: "下面哪些数是质数？",
        options: [
          { id: "a", label: "A", text: "2" },
          { id: "b", label: "B", text: "4" },
          { id: "c", label: "C", text: "5" },
        ],
        correctOptionIds: ["a", "c"],
        maxSelections: 2,
        shuffleOptions: false,
        feedback: "优先排除偶合数。",
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getByRole("button", { name: /A 2/i }));
    await user.click(screen.getByRole("button", { name: /C 5/i }));
    expect(screen.getByRole("button", { name: /B 4/i }).hasAttribute("disabled")).toBe(true);
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("回答正确")).toBeTruthy();
    expect(
      createMultipleChoiceQuestionDescriptor({
        id: "multiple-choice-q1",
        type: "multiple_choice_question",
        stem: "选择所有质数",
        question: "下面哪些数是质数？",
        options: [
          { id: "a", label: "A", text: "2" },
          { id: "b", label: "B", text: "4" },
          { id: "c", label: "C", text: "5" },
        ],
        correctOptionIds: ["a", "c"],
        maxSelections: 2,
        shuffleOptions: false,
      }),
    ).toEqual({
      optionCount: 3,
      shuffleOptions: false,
      maxSelections: 2,
      maxAttempts: undefined,
    });
  });

  it("reveals the correct option set and resets selections", async () => {
    const user = userEvent.setup();

    render(
      createElement(MultipleChoiceQuestion, {
        id: "multiple-choice-q2",
        type: "multiple_choice_question",
        stem: "多选题",
        question: "请选择元音字母",
        options: [
          { id: "a", label: "A", text: "A" },
          { id: "b", label: "B", text: "B" },
          { id: "c", label: "C", text: "E" },
        ],
        correctOptionIds: ["a", "c"],
        maxSelections: 2,
        shuffleOptions: true,
      }),
    );

    await user.click(screen.getByRole("button", { name: "reveal" }));
    expect(screen.getByText(/正确答案：(A，C|C，A)/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "reset" }));
    expect(screen.queryByText(/正确答案：(A，C|C，A)/)).toBeNull();
  });
});
