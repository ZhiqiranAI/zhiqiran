import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PracticeSessionPanel } from "../../src/practice-session-panel";
import { webcrypto } from "node:crypto";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("L21301-UI does not count a lost answer response until the server confirms the same request", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const base = {
    id: "fixture-session", mode: "random", total: 1, answered: 0, score: 0, complete: false,
    questions: [{ position: 1, type: "single", stem: "核对结果", options: [{ id: "a", text: "选项 A" }] }],
  };
  const commands: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, req?: RequestInit) => {
    if (req?.method !== "POST") return Response.json({ data: { practice: [], csrfToken: "fixture" } });
    const body = String(req.body);
    if (JSON.parse(body).action === "start") return Response.json({ data: base });
    commands.push(body);
    if (commands.length === 1) throw Error("fixture lost response");
    return Response.json({ data: { ...base, answered: 1, complete: true, score: 1 } });
  }));
  render(<PracticeSessionPanel enrollmentId="fixture" lessons={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "查询本人会话" }));
  await vi.waitFor(() => expect((screen.getByRole("button", { name: "开始新会话" }) as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByRole("button", { name: "开始新会话" }));
  fireEvent.click(await screen.findByLabelText("选项 A"));
  fireEvent.click(screen.getByRole("button", { name: "提交本题" }));
  const retry = await screen.findByRole("button", { name: "查询后确认重试同一请求" });
  expect(screen.getByText(/已保存 0 \/ 1/)).toBeTruthy();
  fireEvent.click(retry);
  expect(await screen.findByText(/已保存 1 \/ 1/)).toBeTruthy();
  expect(commands[0]).toBe(commands[1]);
});
