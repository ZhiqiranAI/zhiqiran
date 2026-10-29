import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { FileReviewManager } from "../../src/file-review-manager";
import type { FileReviewIndex } from "@zhiqiranxyz/core/courses/file-review";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const review = {
  id: "r1",
  bindingId: "b1",
  assetId: "Worksheet",
  fileSha256: "a".repeat(64),
  conditionDigest: "c1",
  audience: "learner",
  purpose: "download",
  deliveryMethod: "original_file",
  fingerprint: "b".repeat(64),
  approvalNonce: "nonce",
  state: "rendered",
  pageCount: 2,
  previewDigest: "c".repeat(64),
  createdAt: "2026-10-29",
  note: null,
};
const data: FileReviewIndex & { csrfToken: string } = {
  csrfToken: "csrf",
  subjectId: "s1",
  subjectTitle: "Course",
  bindings: [
    {
      id: "b1",
      assetId: "Worksheet",
      mime: "application/pdf",
      fileSha256: "a".repeat(64),
      conditionDigest: "c1",
      audience: "learner",
      purpose: "download",
      deliveryMethod: "original_file",
      fingerprint: "b".repeat(64),
      canReview: true,
    },
  ],
  reviews: [review],
};
it("F0501-UI shows source fingerprint/use/audience/delivery and only converted image URLs, no raw PDF iframe", () => {
  vi.stubGlobal("fetch", vi.fn());
  render(<FileReviewManager data={data} />);
  expect(screen.getAllByText(/original_file/).length).toBeGreaterThan(0);
  fireEvent.click(
    screen.getByRole("button", { name: "查看本次页面 Worksheet" }),
  );
  expect(screen.getAllByRole("img")).toHaveLength(2);
  for (const img of screen.getAllByRole("img"))
    expect(img.getAttribute("src")).toMatch(/\/r1\/pages\/[12]$/);
  expect(document.querySelector("iframe,embed,object")).toBeNull();
});
it("F0501-UI approve stays disabled until all image loads, acknowledgement and evidence note, then sends exact nonce and CSRF", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data: {} }))
    .mockResolvedValueOnce(Response.json({ data }));
  vi.stubGlobal("fetch", fetcher);
  render(<FileReviewManager data={data} />);
  fireEvent.click(
    screen.getByRole("button", { name: "查看本次页面 Worksheet" }),
  );
  const button = screen.getByRole("button", {
    name: "批准本次原件用途",
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  for (const img of screen.getAllByRole("img")) fireEvent.load(img);
  fireEvent.click(screen.getByLabelText(/确认已检查全部页面/));
  fireEvent.change(screen.getByLabelText("审核说明"), {
    target: { value: "checked" },
  });
  expect(button.disabled).toBe(false);
  fireEvent.click(button);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({
    action: "approve",
    reviewId: "r1",
    fingerprint: review.fingerprint,
    approvalNonce: "nonce",
    attested: true,
    note: "checked",
  });
  expect(fetcher.mock.calls[0][1].headers["X-CSRF-Token"]).toBe("csrf");
});
it("F0501-UI loss of reviewer rights clears all old previews/metadata", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 403 })),
  );
  render(<FileReviewManager data={data} />);
  fireEvent.click(
    screen.getByRole("button", { name: "查看本次页面 Worksheet" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "转换并审阅 Worksheet" }));
  await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
  expect(screen.queryAllByRole("img")).toHaveLength(0);
  expect(screen.queryByText("Worksheet")).toBeNull();
});
it("F0501-UI failed conversion never offers original-file fallback", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 422 })),
  );
  render(<FileReviewManager data={data} />);
  fireEvent.click(screen.getByRole("button", { name: "转换并审阅 Worksheet" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("未提供原件替代"),
  );
  expect(document.querySelector("iframe,embed,object")).toBeNull();
  expect(screen.queryAllByRole("img")).toHaveLength(0);
});
it("F0503-UI queued conversion has no images/original fallback, explicit refresh exposes only converted pages and resets confirmation", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data }));
  vi.stubGlobal("fetch", fetch);
  const { container } = render(
    <FileReviewManager
      data={{
        ...data,
        reviews: [
          { ...review, state: "prepared", pageCount: 0, previewDigest: null },
        ],
      }}
    />,
  );
  expect(container.querySelectorAll("img")).toHaveLength(0);
  expect(container.querySelector("iframe,embed,object")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("刷新审阅状态"));
  await screen.findByText("查看本次页面 Worksheet");
  fireEvent.click(screen.getByText("查看本次页面 Worksheet"));
  expect(container.querySelectorAll("img")).toHaveLength(2);
  expect(
    (screen.getByText("批准本次原件用途") as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(fetch.mock.calls[0][1]).toMatchObject({ cache: "no-store" });
});
