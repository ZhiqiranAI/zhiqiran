import { DEFAULT_TEACHING_GATEWAY_POLICY } from "@zhiqiran/component-command-metadata";
import {
  type TeachingCommandType,
  type TeachingComponentType,
} from "@zhiqiran/protocol";

import type {
  AiGatewayValidationPolicy,
  BoundaryRuleProvider,
  CommandMetadata,
  CommandMetadataProvider,
} from "../types/public-types";

function createAllowedTargetsMap(
  metadata: readonly CommandMetadata<TeachingCommandType, TeachingComponentType>[],
): Partial<Record<TeachingComponentType, readonly string[]>> {
  const targets = new Map<TeachingComponentType, Set<string>>();

  for (const item of metadata) {
    if (!item.componentType || !item.allowedTargets || item.allowedTargets.length === 0) {
      continue;
    }

    const componentTargets = targets.get(item.componentType) ?? new Set<string>();
    for (const target of item.allowedTargets) {
      componentTargets.add(target);
    }
    targets.set(item.componentType, componentTargets);
  }

  return Object.fromEntries(
    Array.from(targets.entries(), ([componentType, componentTargets]) => [
      componentType,
      Array.from(componentTargets),
    ]),
  ) as Partial<Record<TeachingComponentType, readonly string[]>>;
}

if (!DEFAULT_TEACHING_GATEWAY_POLICY.metadataProvider) {
  throw new Error("DEFAULT_TEACHING_GATEWAY_POLICY.metadataProvider is required");
}

if (!DEFAULT_TEACHING_GATEWAY_POLICY.boundaryRuleProvider) {
  throw new Error("DEFAULT_TEACHING_GATEWAY_POLICY.boundaryRuleProvider is required");
}

export const DEFAULT_GATEWAY_COMMAND_METADATA_PROVIDER: CommandMetadataProvider<
  TeachingCommandType,
  TeachingComponentType
> = DEFAULT_TEACHING_GATEWAY_POLICY.metadataProvider;

export const DEFAULT_GATEWAY_BOUNDARY_RULE_PROVIDER: BoundaryRuleProvider<
  TeachingCommandType,
  TeachingComponentType
> = DEFAULT_TEACHING_GATEWAY_POLICY.boundaryRuleProvider;

export const DEFAULT_GATEWAY_TARGETS = createAllowedTargetsMap(
  DEFAULT_GATEWAY_COMMAND_METADATA_PROVIDER?.listCommandMetadata() ?? [],
);

export const DEFAULT_GATEWAY_POLICY: AiGatewayValidationPolicy = {
  ...DEFAULT_TEACHING_GATEWAY_POLICY,
};
