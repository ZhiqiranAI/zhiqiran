import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { MentorReviews } from "../../src/mentor-reviews";
import { ReviewManager } from "../../src/review-manager";
import { RetestScheduleForm } from "../../src/retest-schedule-form";
import { AttemptFeedback } from "../../src/attempt-feedback";
import type {
  ReviewEvidence,
  ReviewStatus,
  ReviewQueueItem,
} from "../../../../packages/core/src/courses/reviews";
const id = "3ebf982f-7002-49ec-bb04-f87a099dc0df";
const queue: ReviewQueueItem = {
  attemptId: id,
  subjectId: "study",
  taskId: "task1",
  submittedAt: "2026-11-02T04:00:00Z",
  dueAt: "2026-11-04T04:00:00Z",
  state: "waiting",
  revision: 0,
  assignmentRevision: 1,
  mentorId: "teacher",
  supervisorId: "manager",
  escalatedAt: null,
  initialFeedbackAt: null,
};
const evidence: ReviewEvidence = {
  attemptId: id,
  revision: 0,
  headId: null,
  assignmentRevision: 1,
  requiredKind: "mentor",
  allowedResults: ["mentor_confirmed", "rejected"],
  snapshot: {
    task: { title: "固定复核任务", criterion: "核对原件事实" },
    instructions: "原任务说明",
    requirements: "原始成果",
    rubric: "固定标准",
    allowedAssistance: "须说明帮助",
  },
  text: "本人原始文本 <script>window.executed=true</script>",
  links: [],
  files: [],
  assistance: {
    aiUsed: false,
    toolsUsed: "无",
    helpNotes: "",
    elapsedMinutes: 12,
    sourceKind: "own_work",
  },
  evidenceDigest: "a".repeat(64),
  rule: null,
  feedback: [],
};
const status: ReviewStatus = {
  attemptId: id,
  revision: 0,
  headId: null,
  requiredKind: "mentor",
  currentResult: null,
  queue: {
    state: "waiting",
    submittedAt: queue.submittedAt,
    dueAt: queue.dueAt,
    calendarTitle: "公布日历",
    timezone: "Asia/Shanghai",
    workingDays: 2,
    escalatedAt: null,
    initialFeedbackAt: null,
    assignmentRevision: 1,
  },
  feedback: [],
  services: [],
};
const response = (data: unknown, code = 200) =>
  new Response(JSON.stringify({ data }), {
    status: code,
    headers: { "content-type": "application/json" },
  });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function mentor(post?: () => Promise<Response>) {
  vi.stubGlobal("crypto", webcrypto);
  const mock = vi.fn(async (url: string, o?: RequestInit) =>
    o?.method === "POST"
      ? post
        ? post()
        : response({ reviewId: id, revision: 1, result: "mentor_confirmed" })
      : response(
          url === "/api/mentor/reviews"
            ? { queue: [queue], userId: "teacher" }
            : evidence,
        ),
  );
  vi.stubGlobal("fetch", mock);
  render(
    <MentorReviews
      initial={{ queue: [queue], userId: "teacher", csrfToken: "csrf" }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /task1/ }));
  await screen.findByLabelText("已提交原始文本");
  return mock;
}
function fill() {
  fireEvent.click(screen.getByLabelText("引用已提交原始文本"));
  fireEvent.change(screen.getByLabelText("向本人公开的反馈"), {
    target: { value: "依据原件公开反馈" },
  });
  fireEvent.change(
    screen.getByLabelText("内部备注（不向学员或本人导出提供）"),
    { target: { value: "仅导师内部讨论" } },
  );
  fireEvent.change(screen.getByLabelText("判断或纠正理由"), {
    target: { value: "事实与固定标准相符" },
  });
  fireEvent.click(
    screen.getByLabelText("已核对所选原件及固定标准，确认追加人工结论"),
  );
}
it("L20302-UI-EVIDENCE assigned original and frozen standards render as inert text without unsent draft or execution", async () => {
  await mentor();
  expect(screen.getByLabelText("已提交原始文本")).toHaveTextContent(
    "<script>window.executed=true</script>",
  );
  expect(
    (window as unknown as { executed?: boolean }).executed,
  ).toBeUndefined();
  expect(screen.getByText("评价依据：固定标准 · 核对原件事实")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "确认并追加人工结论" }),
  ).toBeDisabled();
});
it("L20302-UI-HUMAN explicit human confirmation sends scoped evidence separate public internal fields revision reason and CSRF", async () => {
  const mock = await mentor();
  fill();
  fireEvent.click(screen.getByRole("button", { name: "确认并追加人工结论" }));
  await screen.findByText("人工结论已追加；原反馈和原件保留。");
  const call = mock.mock.calls.find(([, o]) => o?.method === "POST")!,
    body = JSON.parse(call[1]!.body as string);
  expect(body.result).toBe("mentor_confirmed");
  expect(body.publicFeedback).toBe("依据原件公开反馈");
  expect(body.internalNote).toBe("仅导师内部讨论");
  expect(body.expectedRevision).toBe(0);
  expect(body.assignmentRevision).toBe(1);
  expect(body.evidenceRefs[0]).toEqual({
    kind: "text",
    start: 0,
    end: Array.from(evidence.text).length,
  });
  expect((call[1]!.headers as Record<string, string>)["X-CSRF-Token"]).toBe(
    "csrf",
  );
});
it("L20302-UI-UNKNOWN unknown review result preserves typed fields and never resends until explicit identical-request confirmation", async () => {
  let fail = true;
  const mock = await mentor(async () =>
    fail ? response({}, 503) : response({ reviewId: id, revision: 1 }),
  );
  fill();
  fireEvent.click(screen.getByRole("button", { name: "确认并追加人工结论" }));
  await screen.findByRole("button", { name: "查询后确认重试同一人工请求" });
  expect(screen.getByLabelText("向本人公开的反馈")).toHaveValue(
    "依据原件公开反馈",
  );
  expect(mock.mock.calls.filter(([, o]) => o?.method === "POST")).toHaveLength(
    1,
  );
  fail = false;
  fireEvent.click(
    screen.getByRole("button", { name: "查询后确认重试同一人工请求" }),
  );
  await screen.findByText("已确认同一人工结论请求。");
  const posts = mock.mock.calls.filter(([, o]) => o?.method === "POST");
  expect(posts[0][1]!.body).toBe(posts[1][1]!.body);
});
it("L20302-UI-CAS stale feedback remains based on its old revision until the reviewer explicitly adopts a queried latest revision", async () => {
  const mock = await mentor(async () => response({}, 409));
  fill();
  fireEvent.click(screen.getByRole("button", { name: "确认并追加人工结论" }));
  await screen.findByText(/记录或条件已变化/);
  mock.mockImplementation(async (url, o) =>
    o?.method === "POST"
      ? response({}, 409)
      : response(
          url === "/api/mentor/reviews"
            ? { queue: [queue], userId: "teacher" }
            : {
                ...evidence,
                revision: 2,
                headId: id,
                feedback: [{ id, publicFeedback: "另一已确认结论" }],
              },
        ),
  );
  fireEvent.click(screen.getByRole("button", { name: "查询服务器队列与结论" }));
  await screen.findByLabelText("服务器最新评价");
  expect(
    screen.getByText("服务器评价修订：2，当前编辑仍基于：0"),
  ).toBeVisible();
  expect(screen.getByLabelText("向本人公开的反馈")).toHaveValue(
    "依据原件公开反馈",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "核对后采用最新评价修订，保留填写" }),
  );
  expect(screen.queryByLabelText("服务器最新评价")).not.toBeInTheDocument();
  expect(screen.getByLabelText("向本人公开的反馈")).toHaveValue(
    "依据原件公开反馈",
  );
});
it("L20302-UI-REVOKED next authority refusal masks the assigned original and internal history immediately", async () => {
  const mock = await mentor();
  mock.mockImplementation(async () => response({}, 403));
  fireEvent.click(screen.getByRole("button", { name: "查询服务器队列与结论" }));
  await screen.findByRole("alert");
  expect(screen.queryByLabelText("已提交原始文本")).not.toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("原件已遮蔽");
});
it("L20302-UI-OWNER owner sees initial feedback deadline and escalation without any internal-note field", () => {
  vi.stubGlobal("fetch", vi.fn());
  render(
    <AttemptFeedback
      attemptId={id}
      initial={{
        ...status,
        queue: {
          ...status.queue!,
          state: "escalated",
          escalatedAt: "2026-11-04T04:00:00Z",
        },
        feedback: [
          {
            id,
            method: "mentor",
            result: "rejected",
            publicFeedback: "公开需要修订",
            reason: "原件依据不足",
            evidenceRefs: [{ kind: "submission", digest: "a".repeat(64) }],
            createdAt: queue.dueAt,
            supersedesId: null,
            valid: true,
          },
        ],
      }}
      csrfToken="csrf"
      submitted
      personal={false}
      onStatus={() => {}}
      onDenied={() => {}}
    />,
  );
  expect(screen.getByText(/已超时，进入负责人队列/)).toBeVisible();
  expect(screen.getByText(/两个工作日/)).toBeVisible();
  expect(screen.getByText("公开需要修订")).toBeVisible();
  expect(screen.queryByLabelText(/内部备注/)).not.toBeInTheDocument();
});
it("L20302-UI-PERSONAL a published personal service is shared only after explicit choice and consent for that submission", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const requested = {
    ...status,
    queue: null,
    requiredKind: "submission" as const,
    services: [
      {
        id: "personal",
        title: "个人导师",
        timezone: "Asia/Shanghai",
        calendarTitle: "公布日历",
        workingDays: 2 as const,
      },
    ],
  };
  const mock = vi.fn(async (_url: string, o?: RequestInit) =>
    response(
      o?.method === "POST"
        ? { attemptId: id, state: "waiting" }
        : { ...status, services: [] },
    ),
  );
  vi.stubGlobal("fetch", mock);
  render(
    <AttemptFeedback
      attemptId={id}
      initial={requested}
      csrfToken="csrf"
      submitted
      personal
      onStatus={() => {}}
      onDenied={() => {}}
    />,
  );
  expect(
    screen.getByRole("button", { name: "申请本次导师复核" }),
  ).toBeDisabled();
  fireEvent.change(screen.getByLabelText("已公布导师服务"), {
    target: { value: "personal" },
  });
  expect(mock).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText("确认把本次已提交原件分配给所选服务导师"),
  );
  fireEvent.click(screen.getByRole("button", { name: "申请本次导师复核" }));
  await screen.findByText("已申请本人这次提交的导师复核。");
  expect(
    JSON.parse(
      mock.mock.calls.find(([, o]) => o?.method === "POST")![1]!.body as string,
    ).confirm,
  ).toBe("REQUEST_ASSIGNED_MENTOR");
});
it("L20302-UI-ADMIN metadata reassignment uses its current CAS and reason without changing the original due date or forced result", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const data = {
      userId: "manager",
      csrfToken: "csrf",
      scopes: [{ id: "study", title: "课程" }],
      personalAdministration: false,
      policies: [],
      queue: [queue],
    },
    mock = vi.fn(async (_url: string, _options?: RequestInit) =>
      response(data),
    );
  vi.stubGlobal("fetch", mock);
  render(<ReviewManager initial={data} />);
  expect(
    screen.queryByRole("button", { name: /强制通过/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /task1/ }));
  fireEvent.change(screen.getByLabelText("调整或撤销理由"), {
    target: { value: "超时后调整个人分配" },
  });
  fireEvent.click(
    screen.getByLabelText("确认该范围及人员责任，保留原提交时间与截止"),
  );
  fireEvent.click(screen.getByRole("button", { name: "确认调整分配" }));
  await screen.findByText("分配已保存；截止未重置，旧导师读取立即停止。");
  const call = mock.mock.calls.find(
    ([, options]) => options?.method === "POST",
  )!;
  const p = JSON.parse(call[1]!.body as string);
  expect(p.action).toBe("assign");
  expect(p.expectedRevision).toBe(1);
  expect(p.reason).toBe("超时后调整个人分配");
  expect(p.dueAt).toBeUndefined();
  expect(p.result).toBeUndefined();
});

it("L20601-UI confirms only the offered review revision after an explicit click", async () => {
  const offer = { state: "ready", reviewId: id, reviewRevision: 4 } as const;
  const mock = vi.fn(async (_url: string, options?: RequestInit) =>
    options?.method === "POST"
      ? response({ state: "confirmed" })
      : response({ ...status, firstRetest: { state: "confirmed", planId: id } }),
  );
  vi.stubGlobal("fetch", mock);
  const props = {
    attemptId: id, csrfToken: "current-csrf", submitted: true, personal: false,
    onStatus: vi.fn(), onDenied: vi.fn(),
  };
  const { unmount } = render(
    <AttemptFeedback {...props} initial={{ ...status, firstRetest: { state: "unavailable" } }} />,
  );
  expect(screen.queryByRole("button", { name: "确认首次复测" })).toBeNull();
  unmount();
  render(<AttemptFeedback {...props} initial={{ ...status, firstRetest: offer }} />);
  expect(mock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "确认首次复测" }));
  await screen.findByText("已确认首次复测，等待安排复测任务和时间。");
  expect(JSON.parse(String(mock.mock.calls[0][1]?.body))).toEqual({
    confirm: "CONFIRM_FIRST_RETEST", reviewId: id, reviewRevision: 4,
  });
  expect(mock.mock.calls.filter(([, o]) => o?.method === "POST")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "确认首次复测" })).toBeNull();
});

it("L20602-UI explicit replan sends current plan and feedback revisions with the parallel task", () => {
  const onUpdate = vi.fn();
  render(<RetestScheduleForm disabled={false} onUpdate={onUpdate} plan={{
    planId: id, revision: 3, state: "replan_pending", variant: null, assistance: null,
    dueAt: null, timezone: "Asia/Shanghai", reviewId: id, reviewRevision: 4,
    criterion: "依据日志核对处置理由", originalAssistance: "只允许查阅公开手册",
  }} />);
  expect(screen.getByText("待重排，旧安排已失效")).toBeInTheDocument();
  expect(screen.getByText("原评价标准 依据日志核对处置理由")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/平行任务/), { target: { value: "用新日志核对处置理由" } });
  fireEvent.change(screen.getByLabelText(/计划时间/), { target: { value: "2030-03-04T19:30+08:00" } });
  expect(onUpdate).not.toHaveBeenCalled();
  fireEvent.submit(screen.getByRole("button", { name: "确认重排" }).closest("form")!);
  expect(onUpdate).toHaveBeenCalledWith({
    confirm: "UPDATE_FIRST_RETEST", action: "replan", planId: id, expectedRevision: 3,
    reviewId: id, reviewRevision: 4, variant: "用新日志核对处置理由", assistance: "independent",
    dueAt: "2030-03-04T19:30+08:00", timezone: "Asia/Shanghai",
  });
});
