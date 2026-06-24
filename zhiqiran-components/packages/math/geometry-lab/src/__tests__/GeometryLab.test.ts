import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GeometryBoardLite, PointSet } from "../index";

describe("GeometryLab", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders geometry board and point set through the public entry", () => {
    render(
      createElement("div", undefined, [
        createElement(PointSet, {
          key: "points",
          title: "point-set-test",
          labelMode: "name",
          showCoordinates: true,
          draggable: false,
          constraint: "none",
          style: "classic",
          points: [
            {
              id: "a",
              label: "A",
              position: { x: 1, y: 2 },
            },
          ],
        }),
        createElement(GeometryBoardLite, {
          key: "board",
          title: "geometry-board-test",
          elements: [],
          showGrid: true,
          showCoordinates: true,
          showMeasurements: true,
          snapToGrid: false,
          snapToAngle: false,
          allowConstruction: false,
          allowDrag: false,
          theme: "classic",
        }),
      ]),
    );

    expect(screen.getByText("point-set-test")).toBeTruthy();
    expect(screen.getByText("geometry-board-test")).toBeTruthy();
  });
});
