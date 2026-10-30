import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { DownloadPanel } from "../../src/download-panel";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("F0703-SELECT a late seventeenth file can be selected separately without raising package limits or silently omitting originals", async () => {
  const items = Array.from({ length: 17 }, (_, i) => ({
      assetId: "a" + i,
      bindingId: "b" + i,
      title: "文件" + i,
    })),
    fetcher = vi
      .fn()
      .mockResolvedValue(
        Response.json({ data: { id: "job", state: "queued" } }),
      );
  vi.stubGlobal("fetch", fetcher);
  render(
    <DownloadPanel
      surface="learner"
      data={{
        items,
        csrfToken: "csrf",
        context: {
          kind: "cohort",
          classId: "c",
          enrollmentId: "e",
          teachingSessionId: "s",
        },
      }}
    />,
  );
  const create = screen.getByRole("button", {
    name: "创建 ZIP 作业",
  }) as HTMLButtonElement;
  expect(create.disabled).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText("选择 文件16"));
  expect(create.disabled).toBe(false);
  fireEvent.click(create);
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  const input = JSON.parse(fetcher.mock.calls[0][1].body);
  expect(input.inputs).toHaveLength(16);
  expect(input.inputs.some((v: any) => v.assetId === "a16")).toBe(false);
  expect(fetcher.mock.calls[0][1].headers["X-CSRF-Token"]).toBe("csrf");
});
