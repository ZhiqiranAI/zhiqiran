import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { DownloadPanel } from "../../src/download-panel";
const data = {
  items: [{ assetId: "approved", bindingId: "binding", title: "练习输入" }],
  context: { kind: "self_paced" as const, enrollmentId: "e1" },
  csrfToken: "csrf-value",
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("F0502-UI mount never creates jobs; fixed surface original link carries exact binding/context only", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(<DownloadPanel data={data} surface="teacher" />);
  expect(fetch).not.toHaveBeenCalled();
  const a = screen.getByText("练习输入：下载原文件");
  expect(a.getAttribute("href")).toContain(
    "/api/teacher/assets/approved/download?bindingId=binding",
  );
  expect(a.getAttribute("href")).not.toContain("objectKey");
});
it("F0502-UI explicit ZIP request includes CSRF and fixed inputs, status download then cancel removes stale link", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ data: { id: "job", state: "queued" } }),
    )
    .mockResolvedValueOnce(
      Response.json({
        data: { id: "job", state: "succeeded", canDownload: true },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ data: { id: "job", state: "canceled" } }),
    );
  vi.stubGlobal("fetch", fetch);
  render(<DownloadPanel data={data} surface="learner" />);
  fireEvent.click(screen.getByText("创建 ZIP 作业"));
  await screen.findByText("ZIP job：queued");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
    inputs: [{ assetId: "approved", bindingId: "binding" }],
    context: data.context,
  });
  expect(fetch.mock.calls[0][1].headers["X-CSRF-Token"]).toBe("csrf-value");
  fireEvent.click(screen.getByText("刷新 ZIP 状态"));
  await screen.findByText("下载 ZIP");
  fireEvent.click(screen.getByText("取消 ZIP"));
  await screen.findByText("ZIP job：canceled");
  expect(screen.queryByText("下载 ZIP")).toBeNull();
  expect(fetch.mock.calls[2][1].method).toBe("DELETE");
});
it("F0502-UI authorization loss clears old package and file links; no old-request auto retry", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        data: { id: "job", state: "succeeded", canDownload: true },
      }),
    )
    .mockResolvedValueOnce(Response.json({ error: {} }, { status: 403 }));
  vi.stubGlobal("fetch", fetch);
  render(<DownloadPanel data={data} surface="learner" />);
  fireEvent.click(screen.getByText("创建 ZIP 作业"));
  await screen.findByText("下载 ZIP");
  fireEvent.click(screen.getByText("刷新 ZIP 状态"));
  await waitFor(() => expect(screen.queryByText("下载 ZIP")).toBeNull());
  expect(screen.queryByText("练习输入：下载原文件")).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
});
