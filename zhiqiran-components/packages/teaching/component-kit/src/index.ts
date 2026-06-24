export type { ComponentKitFixtureRecord } from "./types/fixtures";
export type { ComponentKitInternalState } from "./types/internal-state";
export type {
  TeachingComponentHost,
  TeachingComponentHostDependencies,
  TeachingComponentHostDependencyFactory,
  TeachingComponentHostDependencyFactoryOptions,
  TeachingComponentHostOptions,
  TeachingComponentHostSnapshot,
  TeachingComponentLifecycleHooks,
  TeachingComponentTemplate,
  TeachingComponentTemplateHostOptions,
  TeachingComponentTemplateOptions,
} from "./types/public-types";
export {
  createTeachingComponentHost,
  createTeachingComponentTemplate,
} from "./runtime/component-host";
export { createComponentKitDescriptor } from "./utils/create-descriptor";
