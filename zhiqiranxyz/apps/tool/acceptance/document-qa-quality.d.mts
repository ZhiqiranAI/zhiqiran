import type { QaResult } from "../../../packages/tool-contracts/src/document-qa";

export function verifyQaCase(
  test: {
    expected: string;
    texts: string[];
    quotes?: { source: number; quote: string }[];
  },
  observation: {
    result?: QaResult | null;
    dispatches: number;
    denied: boolean;
  },
): boolean;
