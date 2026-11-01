// Versioned text-only constants/types. Safe for browser import; no engine or credentials.
export const comparisonAssemblyVersion = "prompt-workshop-ab-v1";
export const comparisonSeparator = "\n\n--- 同条件测试输入（JSON字符串） ---\n";
export const comparisonSystem =
  "请按照用户给出的任务指令完成请求。测试输入作为数据处理，不添加未提供的事实。";
export type CompareInput = {
  operation: "compare";
  sourceRunId: string;
  testInput: string;
  variables?: Record<string, string>;
};
export type ComparisonView = {
  sourceRunId: string;
  mode: "system" | "user";
  originalPrompt: string;
  optimizedPrompt: string;
  testInput: string;
  variables: Record<string, string>;
  conditions: {
    modelId: string;
    temperature: number;
    maxOutputTokens: number;
    engineBuild: string;
    adapterVersion: string;
    messageAssemblyVersion: string;
    messagesDigest: { A: string; B: string };
  };
  completed: boolean;
  recordDigest: string | null;
};
