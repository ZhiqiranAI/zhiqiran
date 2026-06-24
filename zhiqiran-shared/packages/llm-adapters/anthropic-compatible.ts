export type AnthropicCompatibleRole = "system" | "user" | "assistant";

export interface AnthropicCompatibleMessage {
  role: AnthropicCompatibleRole;
  content: string;
}

export interface AnthropicCompatibleClientInput {
  apiKey: string;
  baseUrl: string;
  model: string;
  providerName?: string;
  fetchImpl?: typeof fetch;
}

export interface InvokeAnthropicMessagesInput {
  messages: AnthropicCompatibleMessage[];
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}

export interface AnthropicCompatibleClient {
  kind: "anthropic-compatible";
  providerName: string;
  baseUrl: string;
  model: string;
  invokeMessages: (input: InvokeAnthropicMessagesInput) => Promise<unknown>;
}

function ensureTrailingSlash(url: string) {
  return url.endsWith("/") ? url : `${url}/`;
}

export function createAnthropicCompatibleClient(
  input: AnthropicCompatibleClientInput,
): AnthropicCompatibleClient {
  const fetchImpl = input.fetchImpl ?? fetch;

  return {
    kind: "anthropic-compatible",
    providerName: input.providerName ?? "anthropic-compatible",
    baseUrl: input.baseUrl,
    model: input.model,
    async invokeMessages(messagesInput) {
      const response = await fetchImpl(
        new URL("messages", ensureTrailingSlash(input.baseUrl)),
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": input.apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: input.model,
            messages: messagesInput.messages,
            max_tokens: messagesInput.maxTokens ?? 1024,
            temperature: messagesInput.temperature,
          }),
          signal: messagesInput.signal,
        },
      );

      if (!response.ok) {
        const payload = await response.text().catch(() => "");
        throw new Error(payload || "Anthropic-compatible 请求失败。");
      }

      return response.json();
    },
  };
}
