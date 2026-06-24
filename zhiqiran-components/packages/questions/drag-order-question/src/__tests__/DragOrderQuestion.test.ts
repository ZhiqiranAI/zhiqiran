import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createDragOrderQuestionDescriptor,
  DragOrderQuestion,
} from "../index";

describe("DragOrderQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("reorders items and scores exact order", async () => {
    const user = userEvent.setup();

    render(
      createElement(DragOrderQuestion, {
        id: "drag-order-q1",
        type: "drag_order_question",
        stem: "按时间顺序排列。",
        items: ["第三步", "第一步", "第二步"],
        correctOrder: ["第一步", "第二步", "第三步"],
        verticalList: true,
        showNumbers: true,
        lockedItems: [],
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getAllByRole("button", { name: "↑" })[1]!);
    await user.click(screen.getAllByRole("button", { name: "↑" })[2]!);
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("排序正确")).toBeTruthy();
    expect(
      createDragOrderQuestionDescriptor({
        id: "drag-order-q1",
        type: "drag_order_question",
        stem: "按时间顺序排列。",
        items: ["第三步", "第一步", "第二步"],
        correctOrder: ["第一步", "第二步", "第三步"],
        verticalList: true,
        showNumbers: true,
        lockedItems: [],
        maxAttempts: 2,
      }),
    ).toEqual({
      itemCount: 3,
      lockedCount: 0,
      verticalList: true,
      showNumbers: true,
      maxAttempts: 2,
    });
  });
});
