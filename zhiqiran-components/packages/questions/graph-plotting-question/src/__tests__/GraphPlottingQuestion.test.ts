import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import {
  createGraphPlottingQuestionDescriptor,
  GraphPlottingQuestion,
} from "../index";

describe("GraphPlottingQuestion", () => {
  afterEach(() => {
    cleanup();
  });

  it("validates plotted point coordinates and exposes descriptors", async () => {
    const user = userEvent.setup();

    render(
      createElement(GraphPlottingQuestion, {
        id: "graph-q1",
        type: "graph_plotting_question",
        stem: "在坐标系中标出点 A",
        taskDescription: "将点 A 放在 (2, 3) 位置。",
        graphConfig: {
          showGrid: true,
          showCoordinates: true,
          showMeasurements: false,
          snapToGrid: true,
          snapToAngle: false,
          allowConstruction: false,
          allowDrag: false,
          theme: "classic",
        },
        expectedShapes: [
          {
            id: "shape-a",
            type: "point",
            label: "A",
            position: { x: 2, y: 3 },
          },
        ],
        allowFreehand: false,
        snapRules: {
          snapToGrid: true,
          gridStep: 1,
        },
        referencePoints: [
          {
            id: "ref-o",
            label: "O",
            position: { x: 0, y: 0 },
          },
        ],
        tolerance: 0.2,
      }),
    );

    await user.clear(screen.getByLabelText("shape-1-x"));
    await user.type(screen.getByLabelText("shape-1-x"), "2");
    await user.clear(screen.getByLabelText("shape-1-y"));
    await user.type(screen.getByLabelText("shape-1-y"), "3");
    await user.click(screen.getByRole("button", { name: "submit" }));

    expect(screen.getByText("回答正确")).toBeTruthy();
    expect(
      createGraphPlottingQuestionDescriptor({
        id: "graph-q1",
        type: "graph_plotting_question",
        stem: "在坐标系中标出点 A",
        taskDescription: "将点 A 放在 (2, 3) 位置。",
        graphConfig: {
          showGrid: true,
          showCoordinates: true,
          showMeasurements: false,
          snapToGrid: true,
          snapToAngle: false,
          allowConstruction: false,
          allowDrag: false,
          theme: "classic",
        },
        expectedShapes: [
          {
            id: "shape-a",
            type: "point",
            label: "A",
            position: { x: 2, y: 3 },
          },
        ],
        allowFreehand: false,
        snapRules: {
          snapToGrid: true,
          gridStep: 1,
        },
        referencePoints: [
          {
            id: "ref-o",
            label: "O",
            position: { x: 0, y: 0 },
          },
        ],
        tolerance: 0.2,
      }),
    ).toEqual({
      shapeCount: 1,
      referencePointCount: 1,
      tolerance: 0.2,
      allowFreehand: false,
      maxAttempts: undefined,
    });
  });

  it("reveals line targets and resets editable coordinates", async () => {
    const user = userEvent.setup();

    render(
      createElement(GraphPlottingQuestion, {
        id: "graph-q2",
        type: "graph_plotting_question",
        stem: "画一条线段",
        taskDescription: "连接 (0, 0) 与 (2, 2)。",
        graphConfig: {
          showGrid: true,
          showCoordinates: true,
          showMeasurements: false,
          snapToGrid: true,
          snapToAngle: false,
          allowConstruction: false,
          allowDrag: false,
          theme: "soft",
        },
        expectedShapes: [
          {
            id: "segment-1",
            type: "segment",
            from: { x: 0, y: 0 },
            to: { x: 2, y: 2 },
          },
        ],
        allowFreehand: false,
        snapRules: {
          snapToGrid: true,
          gridStep: 1,
        },
      }),
    );

    await user.click(screen.getByRole("button", { name: "reveal" }));
    expect((screen.getByLabelText("shape-1-x2") as HTMLInputElement).value).toBe("2");
    await user.click(screen.getByRole("button", { name: "reset" }));
    expect((screen.getByLabelText("shape-1-x2") as HTMLInputElement).value).not.toBe("2");
  });
});
