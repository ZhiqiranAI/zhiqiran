import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createEquationBuildingQuestionDescriptor,
  EquationBuildingQuestion,
} from "../index";

describe("EquationBuildingQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("fills slots with tokens and scores the built structure", async () => {
    const user = userEvent.setup();

    render(
      createElement(EquationBuildingQuestion, {
        id: "equation-building-q1",
        type: "equation_building_question",
        stem: "构造目标表达式。",
        template: "{left}+{right}",
        availableTokens: ["x", "5"],
        targetSlots: ["left", "right"],
        correctConstruction: "x+5",
        randomizeOrder: false,
        showHints: true,
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getByRole("button", { name: /left/i }));
    await user.click(screen.getByRole("button", { name: "x" }));
    await user.click(screen.getByRole("button", { name: /right/i }));
    await user.click(screen.getByRole("button", { name: "5" }));
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("结构构造正确")).toBeTruthy();
    expect(
      createEquationBuildingQuestionDescriptor({
        id: "equation-building-q1",
        type: "equation_building_question",
        stem: "构造目标表达式。",
        template: "{left}+{right}",
        availableTokens: ["x", "5"],
        targetSlots: ["left", "right"],
        correctConstruction: "x+5",
        randomizeOrder: false,
        showHints: true,
      }),
    ).toEqual({
      tokenCount: 2,
      slotCount: 2,
      randomizeOrder: false,
      showHints: true,
      maxAttempts: undefined,
    });
  });
});
