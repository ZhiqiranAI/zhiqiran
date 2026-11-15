import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DownloadPanel } from "../../src/download-panel";

const context = { kind: "self_paced" as const, enrollmentId: "e1" };
afterEach(cleanup);

it("L20802-DOWNLOAD-UI exposes only individual original links for approved bindings", () => {
  render(<DownloadPanel data={{
    items: [{ assetId: "approved", bindingId: "binding", title: "练习输入" }],
    context,
  }} />);
  const link = screen.getByRole("link", { name: "练习输入：下载原文件" });
  const url = new URL(link.getAttribute("href")!, "https://learn.example.invalid");
  expect(url.pathname).toBe("/api/learner/assets/approved/download");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    bindingId: "binding",
    context: JSON.stringify(context),
  });
  expect(screen.queryByRole("button")).toBeNull();
});

it("hides the downloads section when the learner has no current approvals", () => {
  render(<DownloadPanel data={{ items: [], context }} />);
  expect(screen.queryByRole("region", { name: "课程资料下载" })).toBeNull();
});
