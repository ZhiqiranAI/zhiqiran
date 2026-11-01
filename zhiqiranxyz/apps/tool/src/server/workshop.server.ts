import { comparisonAssemblyVersion } from "../../../../packages/prompt-optimizer-adapter/src/comparison-contract";
import { validateCompareInput } from "../../../../packages/prompt-optimizer-adapter/src/comparison.server";
import { fail } from "@zhiqiranxyz/ai-execution";
import {
  assertSnapshot,
  configuration,
  type PromptConfiguration,
  type PromptInput,
  type ModelSnapshot,
  type Templates,
  validateInput,
} from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
import { prepareMessages } from "../../../../packages/prompt-optimizer-adapter/src/request.server";
import { messageBudget } from "../../../../packages/prompt-optimizer-adapter/src/budget.server";
export function assertWorkshopConfiguration(cfg: PromptConfiguration) {
  assertSnapshot(cfg);
  messageBudget([], cfg.prompt.model, true);
}
export async function validateWorkshopInput(
  cfg: PromptConfiguration,
  operation: string,
  input: unknown,
) {
  assertWorkshopConfiguration(cfg);
  if (operation === "compare") {
    validateCompareInput(input);
    if (cfg.messageAssemblyVersion !== comparisonAssemblyVersion)
      fail("COMPARISON_PROFILE_NOT_CONFIGURED", 503);
    return;
  }
  if (
    !input ||
    !["optimize", "iterate"].includes(operation) ||
    (input as PromptInput).operation !== operation
  )
    fail("INVALID_PROMPT_OPERATION", 400);
  validateInput(input as PromptInput);
  if (
    operation === "iterate" &&
    !(input as Extract<PromptInput, { operation: "optimize" | "iterate" }>)
      .sourceRunId
  )
    fail("ITERATION_SOURCE_REQUIRED", 400);
  return prepareMessages(cfg, input as PromptInput); // Actual frozen core/template assembly, no transport.
}
// Explicit profile factory. No production model/endpoint/credentials/default discovery.
export function workshopConfiguration(model: ModelSnapshot, maxCost: number,buildId?:string) {
  const template = (
    id: string,
    type: string,
    content: string,
  ): Templates["system"] => ({
    id,
    name: id,
    content: [
      {
        role: "system",
        content:
          "改写提示词以明确任务、输入、输出与约束。保留变量占位符和既有事实，不编造信息。仅返回约定JSON正文。",
      },
      { role: "user", content },
    ],
    metadata: { version: "1", lastModified: 0, templateType: type as never },
  });
  const templates = {
    system: template(
      "workshop-system-v1",
      "optimize",
      "作为助手指令改写：\n{{{originalPrompt}}}",
    ),
    user: template(
      "workshop-user-v1",
      "userOptimize",
      "作为一次任务请求改写：\n{{{originalPrompt}}}",
    ),
    iterate: template(
      "workshop-iterate-v1",
      "iterate",
      "原文：\n{{{originalPrompt}}}\n上一版：\n{{{lastOptimizedPrompt}}}\n本次要求：\n{{{iterateInput}}}",
    ),
  };
  const cfg = configuration(
    model,
    templates,
    maxCost,
    false,
    buildId,
    comparisonAssemblyVersion,
  );
  assertWorkshopConfiguration(cfg);
  return cfg;
}
