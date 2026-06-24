import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createGeometryConstructionQuestionDescriptor,
  GeometryConstructionQuestion,
} from "../index";

describe("GeometryConstructionQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("selects a tool and validates the matching construction option", async () => {
    const user = userEvent.setup();

    render(
      createElement(GeometryConstructionQuestion, {
        id: "geometry-construction-q1",
        type: "geometry_construction_question",
        stem: "作出 AB 的垂直平分线。",
        taskDescription: "先选择工具，再执行构造动作。",
        initialElements: [
          { id: "a", type: "point", label: "A", position: { x: -2, y: 0 } },
          { id: "b", type: "point", label: "B", position: { x: 2, y: 0 } },
        ],
        allowedTools: ["perpendicular_bisector", "segment"],
        expectedConstruction: {
          selectedTool: "perpendicular_bisector",
          optionId: "bisector-ab",
          options: [
            {
              id: "bisector-ab",
              label: "作 AB 的垂直平分线",
              answer: { optionId: "bisector-ab" },
              elements: [
                {
                  id: "bisector",
                  type: "line",
                  from: { x: 0, y: -4 },
                  to: { x: 0, y: 4 },
                },
              ],
            },
          ],
          auxiliaryLines: [
            {
              id: "aux-1",
              type: "line",
              from: { x: -1, y: -3 },
              to: { x: 1, y: 3 },
            },
          ],
        },
        showConstructionSteps: true,
        maxAttempts: 2,
      }),
    );

    await user.click(screen.getByRole("button", { name: "perpendicular_bisector" }));
    await user.click(screen.getByRole("button", { name: "作 AB 的垂直平分线" }));
    await user.click(screen.getByRole("button", { name: "validate" }));

    expect(screen.getByText("构造结果正确")).toBeTruthy();
    expect(
      createGeometryConstructionQuestionDescriptor({
        id: "geometry-construction-q1",
        type: "geometry_construction_question",
        stem: "作出 AB 的垂直平分线。",
        taskDescription: "先选择工具，再执行构造动作。",
        initialElements: [
          { id: "a", type: "point", label: "A", position: { x: -2, y: 0 } },
          { id: "b", type: "point", label: "B", position: { x: 2, y: 0 } },
        ],
        allowedTools: ["perpendicular_bisector", "segment"],
        expectedConstruction: { selectedTool: "perpendicular_bisector", optionId: "bisector-ab" },
        showConstructionSteps: true,
        maxAttempts: 2,
      }),
    ).toEqual({
      allowedToolCount: 2,
      initialElementCount: 2,
      showConstructionSteps: true,
      maxAttempts: 2,
    });
  });
});
