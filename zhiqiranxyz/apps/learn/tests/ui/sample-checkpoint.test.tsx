import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { Classroom } from "../../src/classroom";
import type { ClassroomContext } from "@zhiqiranxyz/core/courses/classroom";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const data: ClassroomContext & { csrfToken: string } = {
  csrfToken: "csrf",
  classId: "a",
  classTitle: "A",
  subjectId: "s",
  currentDigest: "v",
  revision: 1,
  policyFingerprint: "a".repeat(64),
  lessons: [{ id: "l", title: "D02", requiredInputsReady: true }],
  bindings: [
    {
      id: "b",
      lessonId: "l",
      targetId: "m04",
      title: "M04",
      kind: "object",
      purpose: "download",
      releaseMode: "manual_stage",
      stageKey: "m04",
      generation: 1,
      downloadApproved: true,
    },
  ],
  sessions: [
    {
      id: "session",
      lessonId: "l",
      title: "D02",
      scheduledAt: null,
      opened: true,
      releasedBindingIds: [],
    },
  ],
  events: [],
  checkpointRequirements: [
    {
      sessionId: "session",
      checkpointKey: "v0-saved",
      stageKey: "m04",
      label: "教师核对已保存的 G-V0",
      participants: [{ enrollmentId: "e", userId: "u", saved: false }],
    },
  ],
};
it("F0702-UI saved-file attestation is separate from explicit release and never an automatic grade", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data: {} }))
    .mockResolvedValueOnce(Response.json({ data }));
  vi.stubGlobal("fetch", fetcher);
  render(<Classroom data={data} />);
  const release = screen.getByRole("button", {
    name: "确认向 A / D02 发放环节 m04",
  }) as HTMLButtonElement;
  expect(release.disabled).toBe(true);
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("已保存文件名"), {
    target: { value: "G-V0.md" },
  });
  fireEvent.change(screen.getByLabelText("文件 SHA256"), {
    target: { value: "b".repeat(64) },
  });
  fireEvent.click(
    screen.getByLabelText("我已核对该学员保存的文件与本环节要求"),
  );
  fireEvent.submit(
    screen.getByRole("button", { name: "登记教师核对记录" }).closest("form")!,
  );
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({
    action: "record_checkpoint",
    checkpointKey: "v0-saved",
    fileName: "G-V0.md",
    fileSha256: "b".repeat(64),
    enrollmentId: "e",
    attested: true,
  });
  expect(fetcher.mock.calls[0][1].headers["X-CSRF-Token"]).toBe("csrf");
  expect(release.disabled).toBe(true);
});
