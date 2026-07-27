// @vitest-environment jsdom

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
    await user.click(screen.getByRole("button", { name: "提交答案" }));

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

  it("keeps the editor editable after revealing reference points", async () => {
    const user = userEvent.setup();

    render(
      createElement(FreeResponseQuestion, {
        id: "essay-free-response",
        type: "free_response_question",
        stem: "请用一句话写出你的立意。",
        prompt: "格式：我准备写______，通过______，表现______。",
        placeholder: "请输入你的立意",
        maxLength: 200,
        useMathTokens: false,
        expectedKeywords: ["对象", "事件", "主题"],
        rubric: ["说清写作对象", "说清事件与主题"],
        autosave: true,
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getByRole("button", { name: "显示参考要点" }));

    const editor = screen.getByLabelText("free-response-editor");
    expect(editor.hasAttribute("disabled")).toBe(false);

    await user.type(editor, "我准备写父亲，通过送伞这件事，表现默默的关爱。");
    expect((editor as HTMLTextAreaElement).value).toContain("父亲");
  });

  it("resets local state when the question definition changes", async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      createElement(FreeResponseQuestion, {
        id: "essay-outline-1",
        type: "free_response_question",
        stem: "请用一句话写出你的立意。",
        prompt: "格式：我准备写______，通过______，表现______。",
        placeholder: "请输入你的立意",
        maxLength: 200,
        useMathTokens: false,
        expectedKeywords: ["对象", "事件", "主题"],
        rubric: ["说清写作对象", "说清事件与主题"],
        autosave: true,
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getByRole("button", { name: "显示作答提示" }));
    await user.click(screen.getByRole("button", { name: "显示参考要点" }));

    rerender(
      createElement(FreeResponseQuestion, {
        id: "essay-outline-2",
        type: "free_response_question",
        stem: "请写一句话概括你的开头切入。",
        prompt: "格式：我准备从______切入，引出______。",
        placeholder: "请输入你的开头切入",
        maxLength: 200,
        useMathTokens: false,
        expectedKeywords: ["切入", "主题"],
        rubric: ["说清切入场景", "说清要引出的主题"],
        autosave: true,
        maxAttempts: 2,
      }),
    );

    expect(screen.getByRole("button", { name: "显示作答提示" })).toBeTruthy();
    expect(screen.queryByText(/参考要点：/)).toBeNull();
    expect(screen.getByText("当前状态 未作答")).toBeTruthy();
    expect(screen.getByLabelText("free-response-editor").hasAttribute("disabled")).toBe(false);
  });
});
