import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import type { MockSnapshot } from "../../src/server/mock-snapshot.server";
import { MockSnapshotPanel } from "../../src/mock-snapshot-panel";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

it("L21402-UI restores the last attempt, retries the same save, and shows a confirmed score without questions", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const preview: Partial<MockSnapshot> = {
    id: null, paper: "m1", blueprintRevision: 1, seen: 0, canStart: true,
    domains: [], rules: { unitsPerPoint: 2 } as MockSnapshot["rules"], questions: null, scoreUnits: null,
  };
  let snapshot = preview;
  const writes: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, request?: RequestInit) => {
    if (request?.method !== "POST") {
      const restored = new URL(url, "http://127.0.0.1").searchParams.get("session");
      if (restored) expect(restored).toBe(snapshot.id);
      return Response.json({ data: { snapshot: restored ? snapshot : preview, csrfToken: "fixture" } });
    }
    const body = JSON.parse(String(request.body));
    if (body.action === "save") {
      writes.push(String(request.body));
      snapshot = { ...snapshot, answerRevision: 1, answers: { 1: ["b"] } };
      if (writes.length === 1) throw Error("fixture connection lost after commit");
    } else if (body.action === "submit") {
      expect(body.expected).toBe(1);
      snapshot = { ...snapshot, questions: null, validity: "valid", scoreUnits: 3 };
    } else {
      snapshot = { ...preview, id: body.id, validity: "open", answerRevision: 0, answers: {},
        questions: [{ position: 1, type: "single", stem: "题目", options: [{ id: "b", text: "选项 B" }] }] };
    }
    return Response.json({ data: { ...snapshot, outcome: "confirmed" } });
  }));
  const view = render(<MockSnapshotPanel enrollmentId="fixture" />);
  fireEvent.click(screen.getByRole("button", { name: "查看 M1 规则" }));
  fireEvent.click(await screen.findByRole("button", { name: "开始并固定试卷" }));
  fireEvent.click(await screen.findByRole("radio", { name: "选项 B" }));
  fireEvent.click(screen.getByRole("button", { name: "保存本题" }));
  expect(screen.getByRole("button", { name: "确认交卷" })).toHaveProperty("disabled", true);
  fireEvent.click(await screen.findByRole("button", { name: "确认重试原请求" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "确认交卷" })).toHaveProperty("disabled", false));
  expect(writes).toHaveLength(2);
  expect(writes[0]).toBe(writes[1]);
  view.unmount();

  render(<MockSnapshotPanel enrollmentId="fixture" />);
  fireEvent.click(screen.getByRole("button", { name: "恢复或查询上次模考" }));
  expect(await screen.findByRole("radio", { name: "选项 B" })).toHaveProperty("checked", true);
  fireEvent.click(screen.getByRole("button", { name: "确认交卷" }));
  expect(await screen.findByText("得分 1.5 / 100")).toBeTruthy();
  expect(screen.queryByText("选项 B")).toBeNull();
});
