import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { OperationsPanel } from "../../src/operations-panel";
const data = {
  active: true,
  deletions: [],
  goals: [{ id: "g1", objective: "my work", revision: 1 }],
  tickets: [],
  failures: [],
  csrfToken: "csrf",
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("F0801-UI mounting never deletes or exports; account closure is explicit with consequence acknowledgement and CSRF", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { state: "recorded" } }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { ...data, active: false, goals: [] } }),
    });
  vi.stubGlobal("fetch", fetch);
  render(<OperationsPanel data={data} surface="account" />);
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.getByText("导出本人记录 JSON").getAttribute("href")).toBe(
    "/api/account/export",
  );
  const checkbox = screen.getByLabelText(
    "我已了解停止处理和30天清理的后果",
  ) as HTMLInputElement;
  expect(checkbox.required).toBe(true);
  fireEvent.click(checkbox);
  fireEvent.submit(screen.getByText("确认注销学习数据").closest("form")!);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    action: "close_account",
    confirm: "DELETE_AFTER_30_DAYS",
  });
  expect(fetch.mock.calls[0][1].headers["X-CSRF-Token"]).toBe("csrf");
  await waitFor(() =>
    expect(screen.queryByText("导出本人记录 JSON")).toBe(null),
  );
});
it("F0801-UI failed command displays request identifier without retry or raw server error", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue({
      ok: false,
      json: async () => ({
        requestId: "1234567890abcdef",
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "/private/server/password",
        },
      }),
    });
  vi.stubGlobal("fetch", fetch);
  render(<OperationsPanel data={data} surface="account" />);
  fireEvent.submit(screen.getByText("删除此目标").closest("form")!);
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("1234567890abcdef"),
  );
  expect(screen.getByRole("alert").textContent).not.toContain("password");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("my work")).toBe(null);
});
it("F0801-UI operations renders only returned minimal metadata and explicit status commands", async () => {
  const ops = {
    tickets: [
      {
        id: "ticket",
        requestId: "1234567890abcdef",
        category: "access",
        state: "open",
        revision: 1,
        description: null,
      },
    ],
    audit: [],
    jobs: { queued: 2 },
    packages: {},
    roles: { coursePeople: 1, fileReviewers: 1 },
    recovery: "READY",
    retention: { personalDays: 30, logDays: 90, backupDays: 30 },
    csrfToken: "csrf",
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ data: {} }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ data: ops }) });
  vi.stubGlobal("fetch", fetch);
  render(<OperationsPanel data={ops} surface="operator" />);
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.queryByText("my work")).toBe(null);
  fireEvent.change(screen.getByLabelText("处理状态"), {
    target: { value: "processing" },
  });
  fireEvent.submit(screen.getByText("更新处理状态").closest("form")!);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    action: "status",
    id: "ticket",
    revision: 1,
    state: "processing",
  });
});
