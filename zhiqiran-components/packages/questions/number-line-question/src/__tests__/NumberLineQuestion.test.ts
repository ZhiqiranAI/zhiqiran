import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createNumberLineQuestionDescriptor,
  NumberLineQuestion,
} from "../index";

describe("NumberLineQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("validates interval answers with tolerance and exposes descriptors", async () => {
    const user = userEvent.setup();

    render(
      createElement(NumberLineQuestion, {
        id: "number-line-q1",
        type: "number_line_question",
        stem: "在数轴上表示区间",
        numberLineConfig: {
          range: [0, 10],
          tickStep: 1,
          showTickLabels: true,
          showArrows: true,
          showZero: true,
          snapToInteger: false,
          showIntervals: true,
          showDirectionHint: true,
        },
        expectedAnswer: [
          {
            id: "interval-1",
            type: "interval",
            range: [2, 5],
            leftEndpointStyle: "closed",
            rightEndpointStyle: "open",
          },
        ],
        referencePoints: [{ id: "ref-1", type: "point", value: 3, label: "参考点" }],
        tolerance: 0.2,
        maxAttempts: 2,
      }),
    );

    await user.clear(screen.getByLabelText("interval-1-start"));
    await user.type(screen.getByLabelText("interval-1-start"), "2.1");
    await user.clear(screen.getByLabelText("interval-1-end"));
    await user.type(screen.getByLabelText("interval-1-end"), "4.9");
    await user.selectOptions(screen.getByLabelText("interval-1-left-style"), "closed");
    await user.selectOptions(screen.getByLabelText("interval-1-right-style"), "open");
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("回答正确")).toBeTruthy();
    expect(
      createNumberLineQuestionDescriptor({
        id: "number-line-q1",
        type: "number_line_question",
        stem: "在数轴上表示区间",
        numberLineConfig: {
          range: [0, 10],
          tickStep: 1,
          showTickLabels: true,
          showArrows: true,
          showZero: true,
          snapToInteger: false,
          showIntervals: true,
          showDirectionHint: true,
        },
        expectedAnswer: [
          {
            id: "interval-1",
            type: "interval",
            range: [2, 5],
            leftEndpointStyle: "closed",
            rightEndpointStyle: "open",
          },
        ],
        referencePoints: [{ id: "ref-1", type: "point", value: 3, label: "参考点" }],
        tolerance: 0.2,
      }),
    ).toEqual({
      answerElementCount: 1,
      referencePointCount: 1,
      tolerance: 0.2,
      maxAttempts: undefined,
    });
  });

  it("reveals the target answer and resets the board", async () => {
    const user = userEvent.setup();

    render(
      createElement(NumberLineQuestion, {
        id: "number-line-q2",
        type: "number_line_question",
        stem: "在数轴上表示点",
        numberLineConfig: {
          range: [-2, 6],
          tickStep: 1,
          showTickLabels: true,
          showArrows: true,
          showZero: true,
          snapToInteger: false,
          showIntervals: true,
          showDirectionHint: false,
        },
        expectedAnswer: [
          {
            id: "point-1",
            type: "point",
            value: 4,
            endpointStyle: "closed",
            label: "A",
          },
        ],
      }),
    );

    await user.click(screen.getByRole("button", { name: "reveal" }));
    expect((screen.getByLabelText("point-1") as HTMLInputElement).value).toBe("4");
    await user.click(screen.getByRole("button", { name: "reset" }));
    expect((screen.getByLabelText("point-1") as HTMLInputElement).value).not.toBe("4");
  });
});
