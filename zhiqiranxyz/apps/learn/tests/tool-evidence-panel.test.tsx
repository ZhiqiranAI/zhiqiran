import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ToolEvidencePanel } from "../src/tool-evidence-panel";
import type { Artifact } from "../../../packages/tool-contracts/src/evidence";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("F0501-VIEW comparison renders actual line changes and masks evidence when focus leaves", async () => {
  const first: Artifact = {
    ref: {
      toolId: "prompt-optimizer",
      runId: "qa-test",
      version: "original",
      revision: 1,
      digest: "b".repeat(64),
    },
    format: "text",
    content: "共同前缀\n原版\n共同结尾",
    conditions: "tool-conditions",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        data: {
          conditionDigest: "task-conditions",
          assistance: {
            aiUsed: true,
            toolsUsed: "测试工具",
            elapsedMinutes: 12,
          },
          items: [
            { slot: "first", state: "available", artifact: first },
            {
              slot: "revision",
              state: "available",
              artifact: {
                ...first,
                ref: { ...first.ref, version: "revision-1" },
                content: "共同前缀\n人工修订\n共同结尾",
              },
            },
          ],
        },
      }),
    ),
  );
  render(<ToolEvidencePanel attemptId="attempt-1" mentor />);
  fireEvent.click(screen.getByRole("button", { name: "核对固定引用" }));
  expect(await screen.findByText("从第 2 行开始的差异")).toBeTruthy();
  expect(screen.getByLabelText("新版本差异").textContent).toBe("人工修订");
  expect(screen.getAllByText("缺失或当前不可访问")).toHaveLength(2);
  expect(screen.queryByRole("button", { name: "确认关联" })).toBeNull();
  fireEvent.blur(window);
  expect(screen.queryByLabelText("新版本差异")).toBeNull();
});
