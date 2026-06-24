import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  createFormulaEngine,
  createFormulaEngineDescriptor,
  findNodeById,
  flattenNodes,
} from "../index";

describe("FormulaEngine", () => {
  it("replays shared formula fixtures", async () => {
    const fixturePath = path.resolve(
      process.cwd(),
      "tests/fixtures/formula/basic-expression.fixture.json",
    );
    const fixture = JSON.parse(await readFile(fixturePath, "utf8")) as {
      expression: string;
      expectedStringified: string;
    };
    const engine = createFormulaEngine();

    const result = engine.parse(fixture.expression);

    expect(engine.stringify(result.root)).toBe(fixture.expectedStringified);
  });

  it("parses arithmetic, powers, fractions, groups and roots", () => {
    const engine = createFormulaEngine();
    const result = engine.parse("\\frac{x+1}{2} + y^2 - \\sqrt{z}");

    expect(createFormulaEngineDescriptor(result)).toEqual({
      rootKind: "binary",
      tokenCount: 18,
    });
    expect(result.root.kind).toBe("binary");
    expect(flattenNodes(result.root).some((node) => node.kind === "fraction")).toBe(true);
    expect(flattenNodes(result.root).some((node) => node.kind === "power")).toBe(true);
    expect(flattenNodes(result.root).some((node) => node.kind === "root")).toBe(true);
  });

  it("stringifies parsed nodes back to formula text", () => {
    const engine = createFormulaEngine();
    const { root } = engine.parse("a*(b+c)");

    expect(engine.stringify(root)).toBe("a * (b + c)");
  });

  it("creates cursor and structure selections", () => {
    const engine = createFormulaEngine();

    expect(engine.createCursor("node-1")).toEqual({
      anchorNodeId: "node-1",
      focusNodeId: "node-1",
      mode: "cursor",
    });
    expect(engine.createStructureSelection("node-1", "node-2")).toEqual({
      anchorNodeId: "node-1",
      focusNodeId: "node-2",
      mode: "range",
    });
  });

  it("replaces selected subexpressions", () => {
    const engine = createFormulaEngine();
    const original = engine.parse("x+1").root;
    const nodes = flattenNodes(original);
    const literalOne = nodes.find((node) => node.kind === "literal" && node.value === "1");

    expect(literalOne).toBeDefined();

    const replacement = engine.parse("\\sqrt{y}").root;
    const next = engine.replaceSelection(
      original,
      engine.createStructureSelection(literalOne!.id),
      replacement,
    );

    expect(engine.stringify(next)).toBe("x + \\sqrt{y}");
    expect(findNodeById(next, literalOne!.id)).toBeNull();
  });

  it("rejects unsupported token sequences", () => {
    const engine = createFormulaEngine();

    expect(() => engine.parse("x @ 1")).toThrow("无法识别的公式 token");
  });
});
