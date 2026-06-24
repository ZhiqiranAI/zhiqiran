const cjkCharPattern = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u;

export interface AiTokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export function countTokens(input: string) {
  const trimmed = input.trim();
  if (!trimmed) {
    return 0;
  }

  let cjkCount = 0;
  let latinLikeChars = 0;

  for (const char of trimmed) {
    if (/\s/u.test(char)) {
      continue;
    }

    if (cjkCharPattern.test(char)) {
      cjkCount += 1;
    } else {
      latinLikeChars += 1;
    }
  }

  const latinEstimate = Math.ceil(latinLikeChars / 4);
  return cjkCount + latinEstimate;
}

function normalizeTexts(input: string | string[] | null | undefined) {
  if (!input) {
    return [];
  }

  return Array.isArray(input) ? input.filter(Boolean) : [input];
}

export function measureTokenUsage(input: {
  inputText?: string | string[] | null;
  outputText?: string | string[] | null;
}): AiTokenUsage {
  const inputTokens = normalizeTexts(input.inputText).reduce(
    (total, current) => total + countTokens(current),
    0,
  );
  const outputTokens = normalizeTexts(input.outputText).reduce(
    (total, current) => total + countTokens(current),
    0,
  );

  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
  };
}
