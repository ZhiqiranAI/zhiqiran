import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { Classroom, SessionMaterialList } from "../../src/classroom";
import type {
  ClassroomContext,
  SessionMaterials,
} from "@zhiqiranxyz/core/courses/classroom";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const context: ClassroomContext & { csrfToken: string } = {
  csrfToken: "csrf",
  classId: "class1",
  classTitle: "One",
  subjectId: "s1",
  currentDigest: "v1",
  revision: 1,
  policyFingerprint: "a".repeat(64),
  lessons: [{ id: "lesson", title: "Lesson", requiredInputsReady: true }],
  bindings: [
    {
      id: "stage",
      lessonId: "lesson",
      targetId: "answer",
      title: "Update Card",
      kind: "content",
      purpose: "read",
      releaseMode: "manual_stage",
      stageKey: "practice",
      generation: 1,
      downloadApproved: false,
    },
  ],
  sessions: [
    {
      id: "session",
      lessonId: "lesson",
      title: "D02",
      scheduledAt: null,
      opened: false,
      releasedBindingIds: [],
    },
  ],
  events: [],
  offlineNotes: [],
};
const materials: SessionMaterials = {
  classId: "class1",
  classTitle: "One",
  sessionId: "session",
  sessionTitle: "D02",
  subjectId: "s1",
  lessonId: "lesson",
  currentDigest: "v1",
  materials: [
    {
      bindingId: "read",
      targetId: "read",
      title: "Current Body",
      kind: "content",
      purpose: "read",
      stageKey: null,
      generation: 1,
      body: "allowed",
      digest: "v1",
    },
  ],
};
it("F0403-UI explicit offline form submits only a fact with original time, never calls release on mount or navigation", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data: {} }))
    .mockResolvedValueOnce(Response.json({ data: context }));
  vi.stubGlobal("fetch", fetcher);
  render(<Classroom data={context} />);
  expect(fetcher).not.toHaveBeenCalled();
  expect(screen.getByText(/不创建或恢复线上开放/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Update Card（read/));
  fireEvent.change(screen.getByLabelText("实际线下发放时间"), {
    target: { value: "2026-10-01T09:00" },
  });
  fireEvent.change(screen.getByLabelText("过程说明"), {
    target: { value: "实际发放过程" },
  });
  fireEvent.click(screen.getByLabelText(/确认仅补记实际发生/));
  fireEvent.submit(
    screen.getByRole("button", { name: "保存线下事实" }).closest("form")!,
  );
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  const sent = JSON.parse(fetcher.mock.calls[0][1].body);
  expect(sent).toMatchObject({
    action: "record_offline",
    sessionId: "session",
    bindingIds: ["stage"],
    note: "实际发放过程",
    attested: true,
  });
  expect(Date.parse(sent.occurredAt)).toBeLessThan(Date.now());
  expect(sent.action).not.toBe("release_stage");
});
it("F0403-UI fact history is distinct, preserves both times and renders note as plain text", () => {
  render(
    <Classroom
      data={{
        ...context,
        offlineNotes: [
          {
            id: "n",
            actorId: "teacher",
            sessionId: "session",
            bindingIds: ["stage"],
            occurredAt: "2026-10-01",
            recordedAt: "2026-10-29",
            note: "<script>fact only</script>",
          },
        ],
      }}
    />,
  );
  expect(screen.getByText(/实际发放 2026-10-01/)).toBeTruthy();
  expect(screen.getByText(/补记 2026-10-29/)).toBeTruthy();
  expect(document.querySelector("script")).toBeNull();
});
it("F0403-UI learner refresh hides old content while pending and stays closed on failed reauthorization", async () => {
  let reject!: (e: Error) => void;
  const refresh = vi.fn(
    () =>
      new Promise((_, r) => {
        reject = r;
      }),
  );
  render(<SessionMaterialList data={materials} refresh={refresh} />);
  fireEvent.click(screen.getByRole("button", { name: "刷新当前材料" }));
  expect(screen.queryByText("Current Body")).toBeNull();
  reject(new Error("expired"));
  await waitFor(() => expect(screen.getByText(/旧材料已隐藏/)).toBeTruthy());
  expect(screen.getByRole("button", { name: "重试刷新" })).toBeTruthy();
});
it("F0403-UI refreshed server DTO replaces the old materials without logging in again", async () => {
  const refresh = vi.fn().mockResolvedValue(undefined);
  const view = render(
    <SessionMaterialList data={materials} refresh={refresh} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "刷新当前材料" }));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  view.rerender(
    <SessionMaterialList
      data={{ ...materials, currentDigest: "v2", materials: [] }}
      refresh={refresh}
    />,
  );
  await waitFor(() => expect(screen.queryByText("Current Body")).toBeNull());
  expect(screen.getByText("当前没有可获取的材料。")).toBeTruthy();
});
it("F0403-UI authorization loss clears previously shown offline notes and invalid requests are not retried", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response("", { status: 403 }));
  vi.stubGlobal("fetch", fetcher);
  render(
    <Classroom
      data={{
        ...context,
        offlineNotes: [
          {
            id: "n",
            actorId: "teacher",
            sessionId: "session",
            bindingIds: ["stage"],
            occurredAt: "2026-10-01",
            recordedAt: "2026-10-29",
            note: "PRIVATE_OFFLINE_NOTE",
          },
        ],
      }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "确认开放当前初始清单" }));
  await waitFor(() =>
    expect(screen.queryByText(/PRIVATE_OFFLINE_NOTE/)).toBeNull(),
  );
  expect(screen.queryByRole("button", { name: "用同一请求重试" })).toBeNull();
});
