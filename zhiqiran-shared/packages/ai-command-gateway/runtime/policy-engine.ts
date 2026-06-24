import type {
  CommandBoundaryRule,
  CommandMetadata,
  GatewayPolicy,
  GatewayValidationIssue,
} from "../index";

export interface GatewayPolicyCommandAdapter<
  TCommand,
  TCommandType extends string = string,
  TComponentType extends string = string,
> {
  getComponentType(command: TCommand): TComponentType;
  getCommandType(command: TCommand): TCommandType;
  getTargetComponentId(command: TCommand): string | undefined;
  getParams(command: TCommand): Record<string, unknown>;
  getTtlMs(command: TCommand): number | undefined;
}

export interface ResolvedGatewayPolicy<
  TCommandType extends string = string,
  TComponentType extends string = string,
> extends GatewayPolicy<TCommandType, TComponentType> {
  readonly allowedComponentTypes?: readonly TComponentType[];
  readonly allowedTargets?: Partial<Record<TComponentType, readonly string[]>>;
  readonly allowedCommandsByComponent?: Partial<
    Record<TComponentType, readonly TCommandType[]>
  >;
  readonly boundaryRules?: readonly CommandBoundaryRule<TCommandType, TComponentType>[];
}

export function getValueAtPath(
  source: Record<string, unknown>,
  path: string,
): unknown {
  return path.split(".").reduce<unknown>((current, segment) => {
    if (typeof current !== "object" || current === null) {
      return undefined;
    }

    return (current as Record<string, unknown>)[segment];
  }, source);
}

function validateBoundaryRule<
  TCommand,
  TCommandType extends string,
  TComponentType extends string,
>(
  command: TCommand,
  rule: CommandBoundaryRule<TCommandType, TComponentType>,
  adapter: GatewayPolicyCommandAdapter<TCommand, TCommandType, TComponentType>,
): GatewayValidationIssue | null {
  if (
    rule.componentType &&
    adapter.getComponentType(command) !== rule.componentType
  ) {
    return null;
  }

  if (adapter.getCommandType(command) !== rule.commandType) {
    return null;
  }

  const value = getValueAtPath(adapter.getParams(command), rule.paramPath);

  if (value === undefined || value === null) {
    if (!rule.required) {
      return null;
    }

    return {
      code: "param_missing",
      path: rule.paramPath,
      message: `参数 ${rule.paramPath} 缺失。`,
    };
  }

  switch (rule.kind) {
    case "number":
      if (typeof value !== "number") {
        return {
          code: "param_out_of_range",
          path: rule.paramPath,
          message: `参数 ${rule.paramPath} 必须为数字。`,
        };
      }

      if (
        (rule.min !== undefined && value < rule.min) ||
        (rule.max !== undefined && value > rule.max)
      ) {
        return {
          code: "param_out_of_range",
          path: rule.paramPath,
          message: `参数 ${rule.paramPath} 超出允许范围。`,
        };
      }
      return null;
    case "string":
      if (typeof value !== "string") {
        return {
          code: "param_out_of_range",
          path: rule.paramPath,
          message: `参数 ${rule.paramPath} 必须为字符串。`,
        };
      }

      if (rule.maxLength !== undefined && value.length > rule.maxLength) {
        return {
          code: "param_out_of_range",
          path: rule.paramPath,
          message: `参数 ${rule.paramPath} 长度超出限制。`,
        };
      }
      return null;
    case "enum":
      if (!rule.allowedValues?.includes(value as string | number | boolean)) {
        return {
          code: "param_out_of_range",
          path: rule.paramPath,
          message: `参数 ${rule.paramPath} 不在允许枚举内。`,
        };
      }
      return null;
    default:
      return null;
  }
}

function mergeCommandMetadata<
  TCommandType extends string,
  TComponentType extends string,
>(
  policy: GatewayPolicy<TCommandType, TComponentType>,
  metadata: readonly CommandMetadata<TCommandType, TComponentType>[],
): ResolvedGatewayPolicy<TCommandType, TComponentType> {
  if (metadata.length === 0) {
    return policy;
  }

  const allowedComponentTypes = new Set(policy.allowedComponentTypes ?? []);
  const allowedTargets: Partial<Record<TComponentType, readonly string[]>> = {
    ...(policy.allowedTargets ?? {}),
  };
  const allowedCommandsByComponent: Partial<
    Record<TComponentType, readonly TCommandType[]>
  > = {
    ...(policy.allowedCommandsByComponent ?? {}),
  };

  for (const item of metadata) {
    if (item.componentType) {
      allowedComponentTypes.add(item.componentType);

      const existingCommands = new Set(
        allowedCommandsByComponent[item.componentType] ?? [],
      );
      existingCommands.add(item.commandType);
      allowedCommandsByComponent[item.componentType] = Array.from(existingCommands);

      if (item.allowedTargets && item.allowedTargets.length > 0) {
        const existingTargets = new Set(
          allowedTargets[item.componentType] ?? [],
        );
        for (const target of item.allowedTargets) {
          existingTargets.add(target);
        }
        allowedTargets[item.componentType] = Array.from(existingTargets);
      }

      continue;
    }

    for (const componentType of allowedComponentTypes) {
      const existingCommands = new Set(
        allowedCommandsByComponent[componentType] ?? [],
      );
      existingCommands.add(item.commandType);
      allowedCommandsByComponent[componentType] = Array.from(existingCommands);
    }
  }

  return {
    ...policy,
    allowedComponentTypes: Array.from(allowedComponentTypes),
    allowedTargets,
    allowedCommandsByComponent,
  };
}

export function resolveGatewayPolicy<
  TCommandType extends string,
  TComponentType extends string,
>(
  policy: GatewayPolicy<TCommandType, TComponentType>,
): ResolvedGatewayPolicy<TCommandType, TComponentType> {
  const withMetadata = mergeCommandMetadata(
    policy,
    policy.metadataProvider?.listCommandMetadata() ?? [],
  );
  const providerRules = policy.boundaryRuleProvider?.listBoundaryRules() ?? [];
  if (providerRules.length === 0) {
    return withMetadata;
  }

  return {
    ...withMetadata,
    boundaryRules: [...(withMetadata.boundaryRules ?? []), ...providerRules],
  };
}

export function validateCommandAgainstPolicy<
  TCommand,
  TCommandType extends string,
  TComponentType extends string,
>(
  command: TCommand,
  policy: ResolvedGatewayPolicy<TCommandType, TComponentType>,
  adapter: GatewayPolicyCommandAdapter<TCommand, TCommandType, TComponentType>,
): GatewayValidationIssue[] {
  const issues: GatewayValidationIssue[] = [];
  const componentType = adapter.getComponentType(command);
  const commandType = adapter.getCommandType(command);
  const targetComponentId = adapter.getTargetComponentId(command);
  const ttlMs = adapter.getTtlMs(command);

  if (
    policy.allowedComponentTypes &&
    !policy.allowedComponentTypes.includes(componentType)
  ) {
    issues.push({
      code: "component_not_allowed",
      message: `组件类型 ${componentType} 不在允许列表中。`,
    });
  }

  const allowedCommands = policy.allowedCommandsByComponent?.[componentType];
  if (allowedCommands && !allowedCommands.includes(commandType)) {
    issues.push({
      code: "command_not_allowed",
      message: `命令 ${commandType} 不允许发往组件 ${componentType}。`,
    });
  }

  const allowedTargets = policy.allowedTargets?.[componentType];
  if (
    allowedTargets &&
    targetComponentId &&
    !allowedTargets.includes(targetComponentId)
  ) {
    issues.push({
      code: "target_not_allowed",
      message: `目标实例 ${targetComponentId} 不在白名单中。`,
    });
  }

  if (
    policy.maxTtlMs !== undefined &&
    ttlMs !== undefined &&
    ttlMs > policy.maxTtlMs
  ) {
    issues.push({
      code: "ttl_out_of_range",
      path: "ttlMs",
      message: `命令 TTL 超出最大限制 ${policy.maxTtlMs}ms。`,
    });
  }

  for (const rule of policy.boundaryRules ?? []) {
    const issue = validateBoundaryRule(command, rule, adapter);
    if (issue) {
      issues.push(issue);
    }
  }

  return issues;
}
