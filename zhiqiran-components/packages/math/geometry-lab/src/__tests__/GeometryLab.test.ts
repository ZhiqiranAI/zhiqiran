import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { GeometryBoardLite, PointSet, PolygonLab } from "../index";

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

  it("allows dragging polygon vertices when enabled", () => {
    const { container } = render(
      createElement(PolygonLab, {
        title: "polygon-drag-test",
        polygonType: "quadrilateral",
        vertices: [
          { x: -3, y: 0 },
          { x: 0, y: 2 },
          { x: 3, y: 0 },
          { x: 0, y: -2 },
        ],
        showInteriorAngles: false,
        showExteriorAngles: false,
        showDiagonals: false,
        showArea: true,
        allowVertexDrag: true,
      }),
    );

    const svg = container.querySelector("svg");
    const handles = container.querySelectorAll("circle");
    expect(svg).toBeTruthy();
    expect(handles.length).toBeGreaterThan(0);

    Object.defineProperty(svg!, "getBoundingClientRect", {
      configurable: true,
      value: () => ({
        left: 0,
        top: 0,
        width: 520,
        height: 320,
        right: 520,
        bottom: 320,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    });

    const firstHandle = handles[0]!;
    const firstPoint = container.querySelector("polygon")!.getAttribute("points");

    fireEvent.mouseDown(firstHandle, { clientX: 176, clientY: 160 });
    fireEvent.mouseMove(svg!, { clientX: 220, clientY: 120 });
    fireEvent.mouseUp(svg!, { clientX: 220, clientY: 120 });

    const updatedPoints = container.querySelector("polygon")!.getAttribute("points");
    expect(updatedPoints).not.toEqual(firstPoint);
  });
});
