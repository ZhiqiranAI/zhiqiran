import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createFractionBuildingQuestionDescriptor,
  FractionBuildingQuestion,
} from "../index";

describe("FractionBuildingQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("builds equivalent fractions and exposes descriptor metadata", async () => {
    const user = userEvent.setup();

    render(
      createElement(FractionBuildingQuestion, {
        id: "fraction-building-q1",
        type: "fraction_building_question",
        stem: "拼出与 1/2 等值的分数。",
        targetValue: "1/2",
        numerators: ["1", "2", "3"],
        denominators: ["2", "4", "6"],
        acceptEquivalent: true,
        simplifyRequired: false,
        showVisual: true,
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getByRole("button", { name: "选择分子 2" }));
    await user.click(screen.getByRole("button", { name: "选择分母 4" }));
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("分数构造正确")).toBeTruthy();
    expect(
      createFractionBuildingQuestionDescriptor({
        id: "fraction-building-q1",
        type: "fraction_building_question",
        stem: "拼出与 1/2 等值的分数。",
        targetValue: "1/2",
        numerators: ["1", "2", "3"],
        denominators: ["2", "4", "6"],
        acceptEquivalent: true,
        simplifyRequired: false,
        showVisual: true,
      }),
    ).toEqual({
      numeratorCount: 3,
      denominatorCount: 3,
      acceptEquivalent: true,
      simplifyRequired: false,
      showVisual: true,
      maxAttempts: undefined,
    });
  });
});
