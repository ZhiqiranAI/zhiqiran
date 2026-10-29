import { afterEach, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import type { Course, ManagementCourseDTO } from "@zhiqiranxyz/core/courses";
import type {
  PublicationContext,
  PublishCandidate,
  PublishPlan,
} from "@zhiqiranxyz/core/courses/publishing";
import raw from "../../content/fixtures/sample-inquiry.json";
import { PublicationPanel } from "../../src/publication-panel";
const course = structuredClone(raw) as Course;
course.editorialState = "review_ready";
const draft: ManagementCourseDTO = {
  surface: "management",
  course,
  draftDigest: "d".repeat(64),
  siteState: "draft",
};
const plan: PublishPlan = {
  target: "trial",
  releaseScope: "L1-offline-teaching",
  offeringIds: ["offline"],
  trialUsers: [{ userId: "u1", surface: "learner" }],
  trialUntil: "2098-01-01T00:00:00Z",
  artifacts: [],
};
const candidate: PublishCandidate = {
  id: "candidate-1",
  subjectId: course.subject.id,
  candidateDigest: "c".repeat(64),
  publishNonce: "nonce-fixed",
  draftDigest: draft.draftDigest,
  baseDigest: "unpublished",
  state: "prepared",
  reviewRevision: 4,
  plan,
  targets: [],
  reviews: [],
  formalAdmitted: false,
};
const context: PublicationContext = {
  subjectId: course.subject.id,
  currentDigest: "unpublished",
  siteState: "draft",
  canPrepare: true,
  capabilities: ["publish", "content_review", "safety_review"],
  offerings: [{ id: "offline", mode: "offline_cohort" }],
  assets: [],
  candidates: [candidate],
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("F0302-UI sends fixed candidate expectations, separate reviews and explicit evidence through the protected API", async () => {
  const sent: Record<string, unknown>[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        sent.push(JSON.parse(String(init.body)));
        return Response.json({ data: { candidateId: candidate.id } });
      }
      return Response.json({ data: context });
    }),
  );
  render(
    <PublicationPanel draft={draft} csrfToken="session-csrf" unsaved={false} />,
  );
  await screen.findByText(/候选摘要：/);
  expect(screen.getByText(/网站发布状态：draft/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("审核证据引用"), {
    target: { value: "local-evidence" },
  });
  fireEvent.click(screen.getByText("批准content审核"));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toMatchObject({
    action: "review",
    candidateId: candidate.id,
    candidateDigest: candidate.candidateDigest,
    evidence: "local-evidence",
    kind: "content",
  });
  await waitFor(() =>
    expect(
      (screen.getByText("提交内部试用") as HTMLButtonElement).disabled,
    ).toBe(false),
  );
  fireEvent.click(screen.getByText("提交内部试用"));
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toMatchObject({
    action: "publish",
    publishNonce: "nonce-fixed",
    expectedReviewRevision: 4,
    expectedCurrentDigest: "unpublished",
    expectedDraftDigest: draft.draftDigest,
  });
});
it("F0302-UI previews the prepared snapshot from the server rather than the editable work draft", async () => {
  const preview = {
    subject: course.subject,
    nodes: [],
    lessons: [
      {
        id: "fixed",
        code: "S",
        title: "固定快照",
        format: "text",
        blocks: [
          {
            id: "body",
            title: "独立学员正文",
            kind: "text",
            markdown: "FIXED_PREVIEW_BODY",
          },
        ],
      },
    ],
  };
  const requests: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      requests.push(url);
      return Response.json({
        data: url.includes("candidateId=") ? { preview } : context,
      });
    }),
  );
  render(<PublicationPanel draft={draft} csrfToken="csrf" unsaved={false} />);
  await screen.findByText(/候选摘要：/);
  fireEvent.click(screen.getByText("学员候选视角"));
  await screen.findByText("FIXED_PREVIEW_BODY");
  expect(requests[1]).toContain("candidateDigest=" + candidate.candidateDigest);
  expect(requests[1]).toContain("view=learner");
  expect(screen.queryByText(/TEACHER_ONLY_SENTINEL/)).toBeNull();
});
it("F0302-UI blocks unsaved work and formal enablement without matching admission and retains input on conflict", async () => {
  const formal = {
    ...context,
    candidates: [
      {
        ...candidate,
        plan: { ...plan, target: "formal" as const, trialUsers: [] },
      },
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? Response.json({ error: { code: "DATA_CONFLICT" } }, { status: 409 })
        : Response.json({ data: formal }),
    ),
  );
  const { rerender } = render(
    <PublicationPanel draft={draft} csrfToken="csrf" unsaved={true} />,
  );
  await screen.findByText(/候选摘要：/);
  expect((screen.getByText("准备固定候选") as HTMLButtonElement).disabled).toBe(
    true,
  );
  expect((screen.getByText("提交正式启用") as HTMLButtonElement).disabled).toBe(
    true,
  );
  rerender(<PublicationPanel draft={draft} csrfToken="csrf" unsaved={false} />);
  fireEvent.change(screen.getByLabelText("审核证据引用"), {
    target: { value: "retained-evidence" },
  });
  fireEvent.click(screen.getByText("批准content审核"));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "发布操作状态" }).textContent,
    ).toContain("重新准备并复核"),
  );
  expect(
    (screen.getByLabelText("审核证据引用") as HTMLInputElement).value,
  ).toBe("retained-evidence");
});

it("F0302-UI ignores a late preview after the reviewer selects another candidate", async () => {
  let finish!: (value: Response) => void;
  const second = {
    ...candidate,
    id: "candidate-2",
    candidateDigest: "e".repeat(64),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.includes("candidateId=")
        ? new Promise<Response>((resolve) => {
            finish = resolve;
          })
        : Response.json({
            data: { ...context, candidates: [candidate, second] },
          }),
    ),
  );
  render(<PublicationPanel draft={draft} csrfToken="csrf" unsaved={false} />);
  await screen.findByText(/候选摘要：/);
  fireEvent.click(screen.getByText("管理固定候选预览"));
  fireEvent.change(screen.getByLabelText("已准备候选"), {
    target: { value: second.id },
  });
  finish(
    Response.json({
      data: {
        course: {
          ...course,
          subject: { ...course.subject, title: "LATE_OLD_CANDIDATE_PREVIEW" },
        },
      },
    }),
  );
  await waitFor(() =>
    expect(screen.getByText(/候选摘要：/).textContent).toContain(
      second.candidateDigest,
    ),
  );
  expect(screen.queryByText(/LATE_OLD_CANDIDATE_PREVIEW/)).toBeNull();
});

it("F0302-UI reports an unknown network outcome without claiming that a possibly committed publication was rolled back", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST")
        throw new Error("RESPONSE_LOST_AFTER_COMMIT");
      return Response.json({ data: context });
    }),
  );
  render(<PublicationPanel draft={draft} csrfToken="csrf" unsaved={false} />);
  await screen.findByText(/候选摘要：/);
  fireEvent.click(screen.getByText("提交内部试用"));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "发布操作状态" }).textContent,
    ).toContain("无法确认操作结果"),
  );
  expect(
    screen.getByRole("status", { name: "发布操作状态" }).textContent,
  ).not.toContain("不会由此变更");
});
