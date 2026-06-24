import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  FORMULA_COMMAND_TYPES,
  FORMULA_COMPONENT_TYPES,
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
  QUESTION_COMMAND_TYPES,
  QUESTION_COMPONENT_TYPES,
  TEACHING_ASSIST_COMMAND_TYPES,
  TEACHING_ASSIST_COMPONENT_TYPES,
} from "../index";
import { isTeachingCommandEnvelope, parseTeachingCommandEnvelope } from "../runtime/validators";

async function readFixture(fileName: string): Promise<unknown> {
  const fixturePath = path.resolve(
    process.cwd(),
    "tests/fixtures/protocol",
    fileName,
  );
  const fixtureText = await readFile(fixturePath, "utf8");
  return JSON.parse(fixtureText) as unknown;
}

describe("TeachingCommandEnvelope fixtures", () => {
  it("accepts a valid function plotter command", async () => {
    const fixture = await readFixture("valid-function-plotter.command.json");

    expect(parseTeachingCommandEnvelope(fixture)).toMatchObject({
      componentType: "function_plotter_lite",
      type: "set_function",
    });
    expect(isTeachingCommandEnvelope(fixture)).toBe(true);
  });

  it("rejects an invalid function plotter command", async () => {
    const fixture = await readFixture("invalid-function-plotter.command.json");

    expect(() => parseTeachingCommandEnvelope(fixture)).toThrow();
    expect(isTeachingCommandEnvelope(fixture)).toBe(false);
  });

  it("accepts geometry commands extracted from section runtime", () => {
    const command = {
      commandId: "geo-1",
      targetComponentId: "demo-geometry-board",
      componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
      type: GEOMETRY_COMMAND_TYPES.addPoint,
      params: {
        id: "point-c",
        label: "C",
        x: 2,
        y: 3,
      },
      idempotencyKey: "geo-1",
      schemaVersion: "1.0.0",
    };

    expect(parseTeachingCommandEnvelope(command)).toMatchObject({
      componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
      type: GEOMETRY_COMMAND_TYPES.addPoint,
      schemaVersion: "1.0.0",
    });
  });

  it("accepts formula, teaching-assist and question command envelopes", () => {
    const commands = [
      {
        commandId: "formula-1",
        targetComponentId: "formula-editor-1",
        componentType: FORMULA_COMPONENT_TYPES.formulaEditorLite,
        type: FORMULA_COMMAND_TYPES.insertToken,
        params: { token: "x^2" },
        idempotencyKey: "formula-1",
      },
      {
        commandId: "assist-1",
        targetComponentId: "hint-bubble-1",
        componentType: TEACHING_ASSIST_COMPONENT_TYPES.aiHintBubble,
        type: TEACHING_ASSIST_COMMAND_TYPES.showHintBubble,
        params: { hintId: "hint-1", text: "先观察图像开口方向" },
        idempotencyKey: "assist-1",
      },
      {
        commandId: "question-1",
        targetComponentId: "question-1",
        componentType: QUESTION_COMPONENT_TYPES.formulaInputQuestion,
        type: QUESTION_COMMAND_TYPES.validateFormula,
        params: { expectedExpression: "x+1", attempt: "1+x" },
        idempotencyKey: "question-1",
      },
    ];

    for (const command of commands) {
      expect(isTeachingCommandEnvelope(command)).toBe(true);
    }
  });
});
