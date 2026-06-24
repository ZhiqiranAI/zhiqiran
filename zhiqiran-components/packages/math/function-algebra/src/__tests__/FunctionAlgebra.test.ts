import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { NumberLineLite, SequenceVisualizer } from "../index";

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
});
