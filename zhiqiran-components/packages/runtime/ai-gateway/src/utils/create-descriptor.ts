import type { AiGatewayValidationPolicy } from "../types/public-types";

function countComponents(policy: AiGatewayValidationPolicy): number {
  const components = new Set(policy.allowedComponentTypes ?? []);
  for (const metadata of policy.metadataProvider?.listCommandMetadata() ?? []) {
    if (metadata.componentType) {
      components.add(metadata.componentType);
    }
  }
  return components.size;
}

function countBoundaryRules(policy: AiGatewayValidationPolicy): number {
  return (
    (policy.boundaryRules?.length ?? 0) +
    (policy.boundaryRuleProvider?.listBoundaryRules().length ?? 0)
  );
}

/**
 * 为 ai-gateway 输出可观察描述，便于测试校验策略是否生效。
 */
export function createAiGatewayDescriptor(
  policy: AiGatewayValidationPolicy,
): {
  readonly componentCount: number;
  readonly boundedCommandCount: number;
} {
  return {
    componentCount: countComponents(policy),
    boundedCommandCount: countBoundaryRules(policy),
  };
}
