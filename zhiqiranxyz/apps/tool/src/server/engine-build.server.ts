// The request-level ILLMService bridge and Worker registration belong to F10-02.
// Do not import this module from a route/component/client asset.
export {
  engineBuild,
  loadCore as loadPromptCore,
} from "../../../../packages/prompt-optimizer-adapter/src/core.server.mjs";
