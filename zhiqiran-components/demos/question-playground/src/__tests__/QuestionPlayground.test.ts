import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { QuestionPlayground } from "../index";

describe("QuestionPlayground", () => {
  afterEach(() => {
    cleanup();
  });

  it("switches presets and surfaces evaluation results", async () => {
    const user = userEvent.setup();

    render(createElement(QuestionPlayground));

    await user.click(screen.getByRole("button", { name: /单选题/i }));
    await user.click(screen.getByRole("button", { name: /B 4/i }));
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("回答正确")).toBeTruthy();
    expect(screen.getAllByText(/single_choice_question/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/"score": 1/).length).toBeGreaterThan(0);
  });

  it("shows json parse errors and keeps the last valid preview", async () => {
    const user = userEvent.setup();

    render(createElement(QuestionPlayground));

    const editor = screen.getByLabelText("question-json-editor");
    fireEvent.change(editor, { target: { value: "{" } });
    await user.click(screen.getByRole("button", { name: "apply json" }));

    expect(screen.getByText(/JSON 错误/)).toBeTruthy();
    expect(screen.getAllByText(/numeric_input_question/).length).toBeGreaterThan(0);
  });

  it("exposes labeled regions and a polite result panel for accessibility", () => {
    render(createElement(QuestionPlayground));

    expect(screen.getByLabelText("question-playground")).toBeTruthy();
    expect(screen.getByLabelText("preset-sidebar")).toBeTruthy();
    expect(screen.getByLabelText("json-editor-panel")).toBeTruthy();
    expect(screen.getByLabelText("question-preview-panel")).toBeTruthy();
    expect(screen.getByLabelText("result-sidebar")).toBeTruthy();
    expect(screen.getByLabelText("result-panel")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: /数字题/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
