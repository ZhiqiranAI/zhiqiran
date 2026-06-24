import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { RuntimeFixture } from "../types/fixtures";
import type { RuntimeCommandLike, RuntimeModule } from "../types/public-types";

import { createMemoryEventBus } from "@zhiqiran/server-core";

import { replayRuntimeFixture, resolveRuntimeModule } from "../index";

async function readFixture(fileName: string): Promise<RuntimeFixture> {
  const fixturePath = path.resolve(
    process.cwd(),
    "tests/fixtures/runtime",
    fileName,
  );
  const fixtureText = await readFile(fixturePath, "utf8");
  return JSON.parse(fixtureText) as RuntimeFixture;
}

describe("Runtime fixture replay", () => {
  it("replays shared fixtures and forwards unified teaching events", async () => {
    const eventBus = createMemoryEventBus();
    const fixtures = await Promise.all([
      readFixture("basic-canvas.fixture.json"),
      readFixture("function-algebra.fixture.json"),
      readFixture("function-algebra-advanced.fixture.json"),
      readFixture("geometry.fixture.json"),
    ]);

    const results = fixtures.map((fixture) =>
      replayRuntimeFixture(
        resolveRuntimeModule(fixture.sceneType) as RuntimeModule<unknown, RuntimeCommandLike>,
        fixture,
        {
          eventSink(event) {
            eventBus.publish(event);
          },
          now: () => "2026-06-17T10:00:00.000Z",
        },
      ),
    );
    const [basicCanvasResult, functionAlgebraResult, functionAdvancedResult, geometryResult] = results;

    expect((basicCanvasResult!.state as { canvas: { width: number } }).canvas.width).toBe(1000);
    expect(
      (functionAlgebraResult!.state as { equationBoard: { leftExpression: string } }).equationBoard
        .leftExpression,
    ).toBe("x - 4");
    expect(
      (
        functionAdvancedResult!.state as {
          functionPlotter: {
            referenceLines: Array<{ id: string }>;
            shadedRegions: Array<{ id: string }>;
            comparison: { id: string } | null;
          };
        }
      ).functionPlotter.referenceLines.some((item) => item.id === "tan-1"),
    ).toBe(true);
    expect(
      (
        functionAdvancedResult!.state as {
          functionPlotter: {
            referenceLines: Array<{ id: string }>;
            shadedRegions: Array<{ id: string }>;
            comparison: { id: string } | null;
          };
        }
      ).functionPlotter.shadedRegions.some((item) => item.id === "region-1"),
    ).toBe(true);
    expect(
      (
        functionAdvancedResult!.state as {
          functionPlotter: {
            comparison: { id: string } | null;
          };
        }
      ).functionPlotter.comparison?.id,
    ).toBe("compare-1");
    expect(
      (geometryResult!.state as { geometryBoard: { elements: Array<{ id: string }> } }).geometryBoard
        .elements.some((item) => item.id === "point-z"),
    ).toBe(true);

    const history = eventBus.getHistory();
    expect(history).toHaveLength(9);
    expect(history.every((event) => event.eventType === "runtime.command.executed")).toBe(true);

    const replayedEventIds: string[] = [];
    const replayResult = eventBus.replay(history, (event) => {
      replayedEventIds.push(event.eventId);
    });

    expect(replayResult).toEqual({
      replayedCount: 9,
      deliveredCount: 9,
    });
    expect(replayedEventIds).toHaveLength(9);
  });
});
