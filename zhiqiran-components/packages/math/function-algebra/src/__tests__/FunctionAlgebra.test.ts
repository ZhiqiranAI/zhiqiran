import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { FunctionPlotterLite, NumberLineLite, SequenceVisualizer } from "../index";

describe("FunctionAlgebra", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders number-line and sequence components through the public entry", () => {
    render(
      createElement("div", undefined, [
        createElement(NumberLineLite, {
          key: "line",
          range: [-5, 5],
          tickStep: 1,
          showTickLabels: true,
          showArrows: true,
          showZero: true,
          elements: [],
          draggablePoints: [],
          snapToInteger: true,
          showIntervals: true,
          showDirectionHint: true,
          title: "number-line-test",
        }),
        createElement(SequenceVisualizer, {
          key: "sequence",
          sequenceType: "geometric",
          formula: "a_n = 2^(n-1)",
          initialTerms: [1, 2, 4, 8],
          showBars: true,
          showPoints: true,
          showPartialSum: true,
          showLimitHint: true,
          maxTerms: 4,
          title: "sequence-test",
        }),
      ]),
    );

    expect(screen.getByText("number-line-test")).toBeTruthy();
    expect(screen.getByText("sequence-test")).toBeTruthy();
  });

  it("falls back to same-name slider bindings when linkedSliders are missing", () => {
    const { container, rerender } = render(
      createElement(FunctionPlotterLite, {
        title: "plotter-test",
        functions: [
          {
            id: "f-1",
            expr: "a*(x-h)^2 + k",
            color: "#2563eb",
            lineWidth: 3,
            lineStyle: "solid",
            visible: true,
            label: "f(x)",
          },
        ],
        xRange: [-3, 7],
        yRange: [-5, 9],
        showGrid: true,
        showLegend: false,
        showIntercepts: false,
        showVertex: true,
        showVertexCoordinates: true,
        showAxisOfSymmetry: false,
        showRoots: false,
        showSamplePoints: false,
        sampleDensity: 12,
        showDomainMask: false,
        showRangeHint: false,
        interactivePoints: [],
        linkedSliders: [],
        parameterValues: { a: 1, h: 2, k: -1 },
      }),
    );

    expect(container.textContent).toContain("(2.00, -1.00)");
    expect(screen.getByText("a -> a = 1 | h -> h = 2 | k -> k = -1")).toBeTruthy();

    rerender(
      createElement(FunctionPlotterLite, {
        title: "plotter-test",
        functions: [
          {
            id: "f-1",
            expr: "a*(x-h)^2 + k",
            color: "#2563eb",
            lineWidth: 3,
            lineStyle: "solid",
            visible: true,
            label: "f(x)",
          },
        ],
        xRange: [-3, 7],
        yRange: [-5, 9],
        showGrid: true,
        showLegend: false,
        showIntercepts: false,
        showVertex: true,
        showVertexCoordinates: true,
        showAxisOfSymmetry: false,
        showRoots: false,
        showSamplePoints: false,
        sampleDensity: 12,
        showDomainMask: false,
        showRangeHint: false,
        interactivePoints: [],
        linkedSliders: [],
        parameterValues: { a: 1, h: 3, k: 1 },
      }),
    );

    expect(container.textContent).toMatch(/\(3\.0\d, 1\.00\)/);
    expect(screen.getByText("a -> a = 1 | h -> h = 3 | k -> k = 1")).toBeTruthy();
  });

  it("recomputes the curve path when parameter a changes even if the vertex stays fixed", () => {
    const { container, rerender } = render(
      createElement(FunctionPlotterLite, {
        title: "plotter-test",
        functions: [
          {
            id: "f-1",
            expr: "a*(x-h)^2 + k",
            color: "#2563eb",
            lineWidth: 3,
            lineStyle: "solid",
            visible: true,
            label: "f(x)",
          },
        ],
        xRange: [-3, 7],
        yRange: [-5, 9],
        showGrid: true,
        showLegend: false,
        showIntercepts: false,
        showVertex: true,
        showVertexCoordinates: true,
        showAxisOfSymmetry: false,
        showRoots: false,
        showSamplePoints: false,
        sampleDensity: 12,
        showDomainMask: false,
        showRangeHint: false,
        interactivePoints: [],
        linkedSliders: [
          { sliderId: "a", targetId: "a" },
          { sliderId: "h", targetId: "h" },
          { sliderId: "k", targetId: "k" },
        ],
        parameterValues: { a: 2, h: 3, k: -3.5 },
      }),
    );

    const initialPath = container.querySelector('path[stroke="#2563eb"]')?.getAttribute("d");
    expect(initialPath).toBeTruthy();
    expect(container.textContent).toMatch(/\(3\.0\d, -3\.50\)/);

    rerender(
      createElement(FunctionPlotterLite, {
        title: "plotter-test",
        functions: [
          {
            id: "f-1",
            expr: "a*(x-h)^2 + k",
            color: "#2563eb",
            lineWidth: 3,
            lineStyle: "solid",
            visible: true,
            label: "f(x)",
          },
        ],
        xRange: [-3, 7],
        yRange: [-5, 9],
        showGrid: true,
        showLegend: false,
        showIntercepts: false,
        showVertex: true,
        showVertexCoordinates: true,
        showAxisOfSymmetry: false,
        showRoots: false,
        showSamplePoints: false,
        sampleDensity: 12,
        showDomainMask: false,
        showRangeHint: false,
        interactivePoints: [],
        linkedSliders: [
          { sliderId: "a", targetId: "a" },
          { sliderId: "h", targetId: "h" },
          { sliderId: "k", targetId: "k" },
        ],
        parameterValues: { a: 4, h: 3, k: -3.5 },
      }),
    );

    const updatedPath = container.querySelector('path[stroke="#2563eb"]')?.getAttribute("d");
    expect(updatedPath).toBeTruthy();
    expect(updatedPath).not.toEqual(initialPath);
    expect(container.textContent).toMatch(/\(3\.0\d, -3\.50\)/);
  });
});
