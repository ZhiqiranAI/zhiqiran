import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { QuestionFeedback } from "../../src/certification-feedback";
import { QuestionBankManager } from "../../src/question-bank-manager";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("L21503-UI exposes feedback only for reviewable positions and resolves cases through the explicit management detail", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const sourceId = "887af9ad-467b-4a2e-9470-7cfc6bb1c84c";
  let entry = { id: "", position: 1, sourceKind: "mock", state: "open", revision: 1, disposition: null as string | null };
  const ref = { id: "mock.case", revision: 2 };
  const requests: object[] = [];
  const note = "合成学员反馈";
  vi.stubGlobal("fetch", vi.fn(async (url: string, request?: RequestInit) => {
    const manage = url.includes("/manage/");
    if (request?.method === "POST") {
      expect(request.headers).toMatchObject({ "X-CSRF-Token": "fixture" });
      const command = JSON.parse(String(request.body));
      requests.push(command);
      if (command.action === "submit") entry = { ...entry, id: command.id };
      if (command.action === "claim") entry = { ...entry, state: "reviewing", revision: 2 };
      if (command.action === "close") entry = { ...entry, state: "closed", revision: 3, disposition: command.disposition };
      return Response.json({ data: entry });
    }
    if (!manage) return Response.json({ data: { feedback: entry.id ? [entry] : [] } });
    const item = { ...entry, ref, assignedToMe: entry.state !== "open", correctionId: null };
    return Response.json({ data: { feedback: url.includes("&case=")
      ? { ...item, message: note, resolution: "审核说明已保存" }
      : { pending: entry.state === "closed" ? 0 : 1, cases: [item], metrics: { cohorts: [], catalog: {} } } } });
  }));
  const user = render(<QuestionFeedback csrf="fixture" sourceKind="mock" sourceId={sourceId} positions={[1]} />);
  expect(screen.queryByRole("option", { name: "第 2 题" })).toBeNull();
  fireEvent.change(screen.getByLabelText("反馈题号"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("题目问题说明"), { target: { value: note } });
  fireEvent.click(screen.getByRole("button", { name: "提交题目反馈" }));
  expect(await screen.findByText(/第 1 题 · 待审核/)).toBeTruthy();
  user.unmount();

  const manager = render(<QuestionBankManager subjectId="adp-fde" csrf="fixture" />);
  fireEvent.click(screen.getByRole("button", { name: "查询审核队列与运营计数" }));
  const summary = await screen.findByRole("button", { name: /mock.case · r2/ });
  expect(screen.queryByText(note)).toBeNull();
  fireEvent.click(summary);
  expect(await screen.findByText(note)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "认领审核" }));
  const close = await screen.findByRole("button", { name: "关闭反馈" });
  expect(close).toHaveProperty("disabled", true);
  fireEvent.change(screen.getByLabelText("审核说明"), { target: { value: "核对公开解释" } });
  fireEvent.click(close);
  expect(await screen.findByText(/审核说明已保存/)).toBeTruthy();
  expect(requests).toEqual([
    { action: "submit", id: entry.id, sourceKind: "mock", sourceId, position: 1, message: note },
    { action: "claim", id: entry.id, expectedRevision: 1 },
    { action: "close", id: entry.id, expectedRevision: 2, disposition: "no_issue", message: "核对公开解释" },
  ]);
  manager.unmount();

  render(<QuestionFeedback csrf="fixture" sourceKind="mock" sourceId={sourceId} positions={[]} />);
  expect(screen.queryByRole("button", { name: "提交题目反馈" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "查询本人反馈状态" }));
  expect(await screen.findByText(/第 1 题 · 已关闭 · 复核未发现题目问题/)).toBeTruthy();
  expect(screen.queryByText("审核说明已保存")).toBeNull();
});
