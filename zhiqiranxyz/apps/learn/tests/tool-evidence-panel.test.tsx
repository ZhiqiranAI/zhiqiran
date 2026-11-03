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

it("L20603-UI shows real practice rows and labels changed transfer conditions without asserting improvement", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ data: {
    conditionDigest: "conditions", assistance: {}, items: [],
    practice: [
      { kind: "retest", state: "missing" },
      {
        kind: "transfer", state: "available", attemptId: "actual-attempt",
        sourceText: "相同开头\n旧环境", text: "相同开头\n新环境",
        conditionsChanged: true,
        feedback: [{ id: "feedback", valid: true, publicFeedback: "迁移材料不同" }],
      },
    ],
  } })));
  render(<ToolEvidencePanel attemptId="source-attempt" />);
  fireEvent.click(screen.getByRole("button", { name: "核对固定引用" }));
  expect(await screen.findByText("评价或材料条件有变化，仅并列核对。")).toBeTruthy();
  expect(screen.getByText("文本从第 2 行起有差异。")).toBeTruthy();
  expect(screen.getByText(/有效反馈.*迁移材料不同/)).toBeTruthy();
  expect(screen.getByRole("region", { name: "复测" }).textContent).toContain("缺失");
});
