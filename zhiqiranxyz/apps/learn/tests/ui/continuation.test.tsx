import { courseSchema } from "@zhiqiranxyz/core/courses";
import sourceCourse from "../../content/fixtures/study-media/course.json";
import { continuationSessionCommandSchema } from "../../../../packages/core/src/courses/continuation";
import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { ContinuationPanel } from "../../src/continuation-panel";
import type { LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import { CompletionManager } from "../../src/completion-manager";
const course = {
  surface: "learner",
  subject: courseSchema.parse(sourceCourse).subject,
  lessons: [
    {
      id: "lesson",
      title: "文字课节",
      code: "01",
      format: "text",
      blocks: [{ id: "body", title: "正文", kind: "text", markdown: "text" }],
      study: { status: "ready", fingerprint: "a".repeat(64) },
    },
  ],
  nodes: [],
} as LearnerCourseDTO;
const saved = () => ({
  enrollmentId: "enroll",
  csrfToken: "csrf",
  lessons: [
    {
      lessonId: "lesson",
      revision: 1,
      readingBlockId: "body",
      positionMs: null,
      draft: "本人旧草稿",
      preparation: "drafting",
      updatedAt: "2026-01-01",
    },
  ],
  completion: {
    status: "ready",
    revision: 1,
    courseTasksComplete: false,
    required: [
      {
        id: "human",
        title: "人工确认",
        kind: "mentor",
        satisfied: false,
        receiptId: null,
      },
    ],
    retests: [
      {
        id: "retest",
        title: "独立复测",
        kind: "rule",
        satisfied: false,
        receiptId: null,
      },
    ],
    history: [],
  },
});
const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), {
    status,
    headers: { "content-type": "application/json" },
  });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("L20202-UI-ACCOUNT initializes account draft exact stable reading and separate preparation without reading private localStorage", async () => {
  const local = vi.spyOn(Storage.prototype, "getItem");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response(saved())),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await waitFor(() =>
    expect(screen.getByLabelText("课节个人草稿")).toHaveValue("本人旧草稿"),
  );
  expect(screen.getByLabelText("阅读位置")).toHaveValue("body");
  expect(screen.getByText("本轮课程任务尚未完成")).toBeVisible();
  expect(screen.getByText("独立复测：待复测")).toBeVisible();
  expect(local).not.toHaveBeenCalled();
});
it("L20202-UI-CONFLICT preserves unsaved draft on conflict and advances expected revision only after explicit refresh", async () => {
  let gets = 0;
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        bodies.push(JSON.parse(String(init.body)));
        return response({ revision: 3 }, bodies.length === 1 ? 409 : 200);
      }
      const v = saved();
      v.lessons[0].revision = ++gets;
      return response(v);
    }),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByDisplayValue("本人旧草稿");
  fireEvent.change(screen.getByLabelText("课节个人草稿"), {
    target: { value: "冲突时保留" },
  });
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await screen.findByText(/修订冲突/);
  expect(screen.getByLabelText("课节个人草稿")).toHaveValue("冲突时保留");
  fireEvent.click(screen.getByText("读取最新修订，保留填写"));
  await waitFor(() => expect(gets).toBe(2));
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await waitFor(() => expect(bodies).toHaveLength(2));
  expect(bodies[1]).toMatchObject({ expectedRevision: 2, draft: "冲突时保留" });
});
it("L20202-UI-UNKNOWN transport loss freezes draft and confirms the same serialized request rather than issuing a new save", async () => {
  const bodies: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        bodies.push(String(init.body));
        if (bodies.length === 1) throw Error("unknown");
        return response({ revision: 2 });
      }
      return response(saved());
    }),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByDisplayValue("本人旧草稿");
  fireEvent.change(screen.getByLabelText("课节个人草稿"), {
    target: { value: "未知响应草稿" },
  });
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await screen.findByText("确认原保存请求");
  expect(screen.getByLabelText("课节个人草稿")).toBeDisabled();
  fireEvent.click(screen.getByText("确认原保存请求"));
  await waitFor(() => expect(bodies).toHaveLength(2));
  expect(bodies[1]).toBe(bodies[0]);
  expect(
    continuationSessionCommandSchema.safeParse(JSON.parse(bodies[0])).success,
  ).toBe(true);
});
it("L20202-UI-MASK denied current session clears originals and private draft without exposing completion", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) =>
      response(saved(), init?.method === "POST" ? 403 : 200),
    ),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByDisplayValue("本人旧草稿");
  fireEvent.change(screen.getByLabelText("课节个人草稿"), {
    target: { value: "private-new" },
  });
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await screen.findByText(/已清除私有草稿/);
  expect(screen.queryByDisplayValue("private-new")).not.toBeInTheDocument();
  expect(screen.queryByText("本人旧草稿")).not.toBeInTheDocument();
});
it("L20202-UI-COMPLETE complete required human contracts retain retest todo and newly required items show supplement while history remains", async () => {
  const v = saved();
  v.completion.courseTasksComplete = true;
  v.completion.required[0].satisfied = true;
  v.completion.history = [
    {
      receiptId: "old",
      taskId: "old-task",
      result: "passed",
      revoked: false,
      createdAt: "date",
    },
  ] as never;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response(v)),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByText("本轮课程任务完成");
  expect(screen.getByText("独立复测：待复测")).toBeVisible();
  fireEvent.click(screen.getByText(/此前任务结果记录/));
  expect(screen.getByText(/old-task/)).toBeInTheDocument();
});
it("L20202-UI-POLICY explicit current editor classification submits required human and retest IDs without writing result fields", async () => {
  const calls: unknown[] = [];
  const data = {
    csrfToken: "csrf",
    offerings: [
      {
        id: "online",
        revision: 1,
        graphFingerprint: "a".repeat(64),
        tasks: [
          { id: "human", title: "人工", kind: "mentor" },
          { id: "retest", title: "复测", kind: "rule" },
        ],
        policy: null,
      },
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") calls.push(JSON.parse(String(init.body)));
      return response(data);
    }),
  );
  render(<CompletionManager data={data} subjectId="study" />);
  fireEvent.change(screen.getByLabelText("本轮必修任务ID"), {
    target: { value: "human" },
  });
  fireEvent.change(screen.getByLabelText("另列复测任务ID"), {
    target: { value: "retest" },
  });
  fireEvent.click(screen.getByText("校验并保存完成条件"));
  await screen.findByText(/没有写入任何学习结果/);
  expect(calls[0]).toMatchObject({
    requiredTaskIds: ["human"],
    retestTaskIds: ["retest"],
    expectedRevision: 1,
  });
  expect(calls[0]).not.toHaveProperty("result");
});
