import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { AssessmentRemediationPanel } from "../../src/assessment-remediation-panel";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("L21501-UI requires explicit confirmation and shows the same plan in personal todos", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const sourceId = "11111111-1111-4111-8111-111111111111";
  const source = { kind: "assessment", id: sourceId };
  const commands: Record<string, unknown>[] = [];
  let plans: object[] = [];
  const http = vi.fn(async (url: string, options?: RequestInit) => {
    if (options?.method === "POST") {
      const command = JSON.parse(String(options.body));
      commands.push(command);
      const plan = { id: command.planId, revision: commands.length,
        state: command.action === "cancel" ? "cancelled" : "scheduled",
        dueAt: command.dueAt, timezone: command.timezone, source, pointId: "kp.model-basics" };
      plans = [plan];
      return Response.json({ data: plan });
    }
    const remediation = url.includes("?source=") ? {
      source, enrollmentId: "fixture", plans,
      goals: [{ id: "goal", objective: "原备考目标" }],
      suggestions: [{ pointId: "kp.model-basics", label: "模型基础", wrong: 1, blank: 0,
        available: 9, unseen: 2, resources: [{ lessonId: "lesson", stepId: "step", stepTitle: "复习模型选择",
          videoStartMs: 1000, videoEndMs: 3000 }] }],
    } : plans;
    return Response.json({ data: { csrfToken: "fixture", remediation } });
  });
  vi.stubGlobal("fetch", http);
  const view = render(<AssessmentRemediationPanel source={sourceId} />);
  fireEvent.click(screen.getByRole("button", { name: "查询补弱清单" }));
  expect(await screen.findByText(/错 1 题/)).toBeTruthy();
  expect(screen.getByText(/视频片段 1–3 秒/)).toBeTruthy();
  expect(screen.getByText(/将包含已见题/)).toBeTruthy();
  const confirm = screen.getByRole("button", { name: "本人确认并加入待办" });
  expect(confirm).toHaveProperty("disabled", true);
  expect(commands).toHaveLength(0);
  fireEvent.change(screen.getByLabelText("备考目标"), { target: { value: "goal" } });
  fireEvent.change(screen.getByLabelText(/到期时间/), { target: { value: "2027-01-04T19:30+08:00" } });
  fireEvent.click(confirm);
  expect(await screen.findByText(/已排期/)).toBeTruthy();
  expect(commands[0]).toMatchObject({ action: "confirm", sourceId, goal: { id: "goal" } });
  view.unmount();

  render(<AssessmentRemediationPanel />);
  fireEvent.click(screen.getByRole("button", { name: "查询测评待办" }));
  fireEvent.click(await screen.findByRole("button", { name: "取消计划" }));
  expect(await screen.findByText(/已取消/)).toBeTruthy();
  expect(commands[1]).toMatchObject({ action: "cancel", planId: commands[0].planId, expectedRevision: 1 });
});
