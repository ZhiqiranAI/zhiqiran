import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createFreeResponseQuestionDescriptor,
  FreeResponseQuestion,
} from "../index";

describe("FreeResponseQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("scores keyword and rubric coverage", async () => {
    const user = userEvent.setup();

    render(
      createElement(FreeResponseQuestion, {
        id: "free-response-q1",
        type: "free_response_question",
        stem: "说明如何解这个方程。",
        prompt: "从方法和结论两方面作答。",
        placeholder: "请输入你的解法",
        maxLength: 240,
        useMathTokens: true,
        expectedKeywords: ["分离变量", "积分", "常数"],
        rubric: [
          {
            id: "method",
            description: "说明先分离变量",
            keywords: ["分离变量"],
            score: 2,
          },
          {
            id: "finish",
            description: "写出积分并补上常数",
            keywords: ["积分", "常数"],
            score: 2,
          },
        ],
        autosave: true,
        maxAttempts: 2,
      }),
    );

    await user.type(
      screen.getByLabelText("free-response-editor"),
      "先分离变量，再进行积分，最后写出积分常数。",
    );
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("开放作答达标")).toBeTruthy();
    expect(
      createFreeResponseQuestionDescriptor({
        id: "free-response-q1",
        type: "free_response_question",
        stem: "说明如何解这个方程。",
        prompt: "从方法和结论两方面作答。",
        placeholder: "请输入你的解法",
        maxLength: 240,
        useMathTokens: true,
        expectedKeywords: ["分离变量", "积分", "常数"],
        rubric: ["说明先分离变量", "写出积分并补上常数"],
        autosave: true,
      }),
    ).toEqual({
      expectedKeywordCount: 3,
      rubricCount: 2,
      useMathTokens: true,
      autosave: true,
      maxLength: 240,
    });
  });
});
