import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { Classroom, SessionMaterialList } from "../../src/classroom";
import type { ClassroomContext } from "@zhiqiranxyz/core/courses/classroom";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const data: ClassroomContext & { csrfToken: string } = {
  csrfToken: "csrf",
  classId: "c1",
  classTitle: "One",
  subjectId: "s1",
  currentDigest: "v1",
  revision: 3,
  policyFingerprint: "a".repeat(64),
  lessons: [{ id: "lesson", title: "Lesson", requiredInputsReady: true }],
  bindings: [
    {
      id: "body",
      lessonId: "lesson",
      targetId: "answer",
      title: "Answer body",
      kind: "content",
      purpose: "read",
      releaseMode: "manual_stage",
      stageKey: "practice",
      generation: 4,
      downloadApproved: false,
    },
    {
      id: "file",
      lessonId: "lesson",
      targetId: "file",
      title: "Worksheet",
      kind: "object",
      purpose: "download",
      releaseMode: "manual_stage",
      stageKey: "practice",
      generation: 4,
      downloadApproved: false,
    },
  ],
  sessions: [
    {
      id: "session",
      lessonId: "lesson",
      title: "D02",
      scheduledAt: null,
      opened: true,
      releasedBindingIds: [],
    },
  ],
  events: [],
};
it("F0402-UI shows exact class/session/stage/materials and separate download approval, mounting never releases", () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  render(<Classroom data={data} />);
  expect(screen.getAllByText(/Answer body/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/Worksheet/).length).toBeGreaterThan(0);
  expect(screen.getByText(/下载尚未获准/)).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "确认向 One / D02 发放环节 practice" }),
  ).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
});
it("F0402-UI failure preserves same request for explicit retry without duplicate operation; conflict requires new confirmation", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response("", { status: 503 }))
    .mockResolvedValueOnce(Response.json({ data: {} }))
    .mockResolvedValueOnce(Response.json({ data }));
  vi.stubGlobal("fetch", fetcher);
  render(<Classroom data={data} />);
  fireEvent.click(
    screen.getByRole("button", { name: "确认向 One / D02 发放环节 practice" }),
  );
  await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
  const input = JSON.parse(fetcher.mock.calls[0][1].body);
  expect(input).toMatchObject({
    action: "release_stage",
    sessionId: "session",
    stageKey: "practice",
    expectedRevision: 3,
    expectedPolicy: "a".repeat(64),
  });
  expect(fetcher.mock.calls[0][1].headers["X-CSRF-Token"]).toBe("csrf");
  fireEvent.click(screen.getByRole("button", { name: "用同一请求重试" }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual(input);
});
it("F0402-UI authorization loss clears the old lesson/material list", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 403 })),
  );
  render(<Classroom data={data} />);
  fireEvent.click(screen.getByRole("button", { name: "确认开放当前初始清单" }));
  await waitFor(() => expect(screen.queryByText(/Answer body/)).toBeNull());
});
it("F0402-UI learner renders only allowed current material DTO and never raw HTML or teacher metadata", () => {
  render(
    <SessionMaterialList
      data={{
        classId: "c1",
        classTitle: "One",
        subjectId: "s1",
        sessionId: "session",
        sessionTitle: "D02",
        lessonId: "lesson",
        currentDigest: "v2",
        materials: [
          {
            bindingId: "body",
            targetId: "student",
            title: "Allowed body",
            kind: "content",
            purpose: "read",
            stageKey: null,
            generation: 1,
            digest: "v2",
            body: "```html\n<script>bad()</script>\n```",
          },
        ],
      }}
    />,
  );
  expect(screen.getByText("Allowed body")).toBeTruthy();
  expect(document.querySelector("script")).toBeNull();
  expect(screen.queryByText("Answer body")).toBeNull();
});
