import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createSingleChoiceQuestionDescriptor,
  SingleChoiceQuestion,
} from "../index";

describe("SingleChoiceQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("supports locked options, submit flow and descriptors", async () => {
    const user = userEvent.setup();

    render(
      createElement(SingleChoiceQuestion, {
        id: "single-choice-q1",
        type: "single_choice_question",
        stem: "选择唯一正确的答案",
        question: "下列哪个数是偶数？",
        options: [
          { id: "a", label: "A", text: "3" },
          { id: "b", label: "B", text: "4" },
          { id: "c", label: "C", text: "5" },
        ],
        correctOptionId: "b",
        lockedOptionIds: ["a"],
        highlightedOptionIds: ["c"],
        shuffleOptions: true,
        displayMode: "grid",
        feedback: "先看奇偶性。",
        maxAttempts: 2,
      }),
    );

    expect(screen.getByRole("button", { name: /A 3 locked/i }).hasAttribute("disabled")).toBe(true);
    await user.click(screen.getByRole("button", { name: /B 4/i }));
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("回答正确")).toBeTruthy();
    expect(
      createSingleChoiceQuestionDescriptor({
        id: "single-choice-q1",
        type: "single_choice_question",
        stem: "选择唯一正确的答案",
        question: "下列哪个数是偶数？",
        options: [
          { id: "a", label: "A", text: "3" },
          { id: "b", label: "B", text: "4" },
          { id: "c", label: "C", text: "5" },
        ],
        correctOptionId: "b",
        shuffleOptions: true,
        displayMode: "grid",
      }),
    ).toEqual({
      optionCount: 3,
      shuffleOptions: true,
      displayMode: "grid",
      maxAttempts: undefined,
    });
  });

  it("reveals answers and resets state", async () => {
    const user = userEvent.setup();

    render(
      createElement(SingleChoiceQuestion, {
        id: "single-choice-q2",
        type: "single_choice_question",
        stem: "单选题",
        question: "1 + 1 = ?",
        options: [
          { id: "a", label: "A", text: "1" },
          { id: "b", label: "B", text: "2" },
        ],
        correctOptionId: "b",
        shuffleOptions: false,
        displayMode: "list",
      }),
    );

    await user.click(screen.getByRole("button", { name: "reveal" }));
    expect(screen.getByText("正确答案：B")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "reset" }));
    expect(screen.queryByText("正确答案：B")).toBeNull();
  });
});
