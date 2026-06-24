import { createOpenAI } from "@ai-sdk/openai";

export interface OpenAICompatibleModelInput {
  apiKey: string;
  baseUrl: string;
  model: string;
  providerName?: string;
}

export type OpenAICompatibleChatModel = ReturnType<
  ReturnType<typeof createOpenAI>["chat"]
>;

export function createOpenAICompatibleChatModel(
  input: OpenAICompatibleModelInput,
): OpenAICompatibleChatModel {
  const provider = createOpenAI({
    apiKey: input.apiKey,
    baseURL: input.baseUrl,
    name: input.providerName ?? "openai-compatible",
  });

  return provider.chat(
    input.model as Parameters<typeof provider.chat>[0],
  ) as OpenAICompatibleChatModel;
}
