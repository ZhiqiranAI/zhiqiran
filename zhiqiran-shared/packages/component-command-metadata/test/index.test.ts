import { describe, expect, it } from "vitest";

import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
} from "@zhiqiran/protocol";

import {
  DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER,
  DEFAULT_TEACHING_BOUNDARY_RULES,
  DEFAULT_TEACHING_COMMAND_METADATA,
  DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER,
  DEFAULT_TEACHING_COMPONENT_COMMAND_CATALOG,
  DEFAULT_TEACHING_GATEWAY_POLICY,
} from "../index";

describe("component-command-metadata", () => {
  it("flattens the catalog into unique command metadata records", () => {
    const expectedCount = DEFAULT_TEACHING_COMPONENT_COMMAND_CATALOG.reduce(
      (count, item) => count + item.commandTypes.length,
      0,
    );

    expect(expectedCount).toBe(81);
    expect(DEFAULT_TEACHING_COMMAND_METADATA).toHaveLength(expectedCount);

    const metadataKeys = DEFAULT_TEACHING_COMMAND_METADATA.map(
      ({ componentType, commandType }) => `${componentType}:${commandType}`,
    );
    expect(new Set(metadataKeys).size).toBe(metadataKeys.length);
    expect(
      DEFAULT_TEACHING_COMMAND_METADATA.every(
        ({ allowedTargets }) =>
          Array.isArray(allowedTargets) &&
          allowedTargets.length > 0 &&
          new Set(allowedTargets).size === allowedTargets.length,
      ),
    ).toBe(true);

    expect(DEFAULT_TEACHING_COMMAND_METADATA).toEqual(
      expect.arrayContaining([
        {
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          commandType: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          allowedTargets: ["demo-math-canvas"],
        },
        {
          componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
          commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine,
          allowedTargets: ["demo-function-plotter"],
        },
        {
          componentType: GEOMETRY_COMPONENT_TYPES.circleLab,
          commandType: GEOMETRY_COMMAND_TYPES.setRadius,
          allowedTargets: ["demo-circle-lab"],
        },
      ]),
    );
  });

  it("keeps boundary rules aligned with registered metadata", () => {
    const metadataKeys = new Set(
      DEFAULT_TEACHING_COMMAND_METADATA.map(
        ({ componentType, commandType }) => `${componentType}:${commandType}`,
      ),
    );

    for (const rule of DEFAULT_TEACHING_BOUNDARY_RULES) {
      expect(metadataKeys.has(`${rule.componentType}:${rule.commandType}`)).toBe(true);
    }

    expect(DEFAULT_TEACHING_BOUNDARY_RULES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          commandType: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          paramPath: "width",
          required: true,
        }),
        expect.objectContaining({
          componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
          commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine,
          paramPath: "x1",
          required: true,
        }),
        expect.objectContaining({
          componentType: GEOMETRY_COMPONENT_TYPES.circleLab,
          commandType: GEOMETRY_COMMAND_TYPES.setRadius,
          paramPath: "radius",
          required: true,
        }),
      ]),
    );
  });

  it("exposes providers and gateway policy backed by the default constants", () => {
    expect(DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER.listCommandMetadata()).toBe(
      DEFAULT_TEACHING_COMMAND_METADATA,
    );
    expect(DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER.listBoundaryRules()).toBe(
      DEFAULT_TEACHING_BOUNDARY_RULES,
    );
    expect(DEFAULT_TEACHING_GATEWAY_POLICY).toMatchObject({
      maxTtlMs: 60_000,
      metadataProvider: DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER,
      boundaryRuleProvider: DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER,
    });
  });
});
