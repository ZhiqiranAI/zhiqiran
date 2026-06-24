import type {
  BoundaryRuleProvider,
  CommandMetadataProvider,
  GatewayPolicy,
} from "@zhiqiran/ai-command-gateway";
import {
  DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER,
  DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER,
  DEFAULT_TEACHING_GATEWAY_POLICY,
} from "@zhiqiran/component-command-metadata";
import type {
  TeachingCommandType,
  TeachingComponentType,
} from "@zhiqiran/protocol";

export interface PlaygroundCommandMetadataRegistry {
  registerCommandMetadataProvider(
    provider: CommandMetadataProvider<TeachingCommandType, TeachingComponentType>,
  ): void;
  registerBoundaryRuleProvider(
    provider: BoundaryRuleProvider<TeachingCommandType, TeachingComponentType>,
  ): void;
  listCommandMetadata(): ReturnType<
    CommandMetadataProvider<TeachingCommandType, TeachingComponentType>["listCommandMetadata"]
  >;
  listBoundaryRules(): ReturnType<
    BoundaryRuleProvider<TeachingCommandType, TeachingComponentType>["listBoundaryRules"]
  >;
  createPolicy(
    basePolicy?: GatewayPolicy<TeachingCommandType, TeachingComponentType>,
  ): GatewayPolicy<TeachingCommandType, TeachingComponentType>;
}

export interface CreatePlaygroundCommandMetadataRegistryOptions {
  readonly metadataProviders?: readonly CommandMetadataProvider<
    TeachingCommandType,
    TeachingComponentType
  >[];
  readonly boundaryRuleProviders?: readonly BoundaryRuleProvider<
    TeachingCommandType,
    TeachingComponentType
  >[];
}

export function createPlaygroundCommandMetadataRegistry(
  options: CreatePlaygroundCommandMetadataRegistryOptions = {},
): PlaygroundCommandMetadataRegistry {
  const metadataProviders = [
    DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER,
    ...(options.metadataProviders ?? []),
  ];
  const boundaryRuleProviders = [
    DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER,
    ...(options.boundaryRuleProviders ?? []),
  ];

  return {
    registerCommandMetadataProvider(provider) {
      metadataProviders.push(provider);
    },
    registerBoundaryRuleProvider(provider) {
      boundaryRuleProviders.push(provider);
    },
    listCommandMetadata() {
      return metadataProviders.flatMap((provider) =>
        provider ? provider.listCommandMetadata() : [],
      );
    },
    listBoundaryRules() {
      return boundaryRuleProviders.flatMap((provider) =>
        provider ? provider.listBoundaryRules() : [],
      );
    },
    createPolicy(basePolicy = DEFAULT_TEACHING_GATEWAY_POLICY) {
      return {
        ...basePolicy,
        metadataProvider: {
          listCommandMetadata: () => this.listCommandMetadata(),
        },
        boundaryRuleProvider: {
          listBoundaryRules: () => this.listBoundaryRules(),
        },
      };
    },
  };
}
