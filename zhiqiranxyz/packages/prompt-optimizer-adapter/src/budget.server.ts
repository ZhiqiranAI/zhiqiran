import { fail } from "../../ai-execution/src/index";
import type { ModelSnapshot } from "./contracts.server";
import type { Message } from "../releases/server.js";
// An explicit conservative admission policy, not an exact universal tokenizer.
// Model/provider-specific tokenizer compatibility must be established in I.
export function messageBudget(
  messages: Message[],
  model: ModelSnapshot,
  required = false,
) {
  if (model.contextWindowTokens === undefined && !required) return null; // Historical F10 snapshots remain executable.
  if (
    !Number.isSafeInteger(model.contextWindowTokens) ||
    model.tokenBudgetVersion !== "utf8-bytes-v1" ||
    !Number.isSafeInteger(model.maxOutputTokens) ||
    model.maxOutputTokens < 1 ||
    model.maxOutputTokens > 32768
  )
    fail("MODEL_CONTEXT_NOT_CONFIGURED", 503);
  const inputUpperBound =
    256 +
    messages.reduce(
      (n, m) =>
        n +
        32 +
        new TextEncoder().encode(m.role).length +
        new TextEncoder().encode(m.content).length,
      0,
    );
  if (inputUpperBound + model.maxOutputTokens > model.contextWindowTokens!)
    fail("MODEL_CONTEXT_LIMIT", 400);
  return {
    policy: model.tokenBudgetVersion,
    inputUpperBound,
    outputReserved: model.maxOutputTokens,
    contextWindowTokens: model.contextWindowTokens!,
  };
}
