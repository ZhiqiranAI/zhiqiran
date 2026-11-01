import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { courseSchema, type LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
import source from "../../content/fixtures/study-media/course.json";
import { ContinuationPanel } from "../../src/continuation-panel";
import { writeRecovery, recoveryPrefix } from "../../src/continuation-recovery";
const course = {
  subject: courseSchema.parse(source).subject,
  nodes: [],
  lessons: [
    {
      id: "lesson",
      title: "课节",
      code: "01",
      format: "text",
      blocks: [{ id: "body", title: "正文", kind: "text", markdown: "text" }],
      study: { status: "ready", fingerprint: "a".repeat(64) },
    },
  ],
} as LearnerCourseDTO;
const view = () => ({
  csrfToken: "csrf",
  enrollmentId: "enroll",
  session: { state: "active", revision: 0 },
  lessons: [
    {
      lessonId: "lesson",
      revision: 1,
      readingBlockId: "body",
      positionMs: null,
      draft: "账号原文",
      preparation: "drafting",
      updatedAt: "date",
    },
  ],
  completion: {
    status: "unconfigured",
    revision: 0,
    courseTasksComplete: false,
    required: [],
    retests: [],
    history: [],
  },
});
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), {
    status,
    headers: { "content-type": "application/json" },
  });
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("L20203-UI-PAUSE explicit checkpoint pause freezes preparation and resumes without submitting any task result", async () => {
  const bodies: Record<string, unknown>[] = [];
  let paused = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      const v = view();
      if (init?.method === "POST") {
        const p = JSON.parse(String(init.body));
        bodies.push(p);
        paused = p.action === "pause";
        return reply({
          action: p.action,
          revision: p.action === "pause" ? 2 : undefined,
          session: {
            state: paused ? "paused" : "active",
            revision: paused ? 1 : 2,
          },
        });
      }
      v.session = {
        state: paused ? "paused" : "active",
        revision: paused ? 1 : bodies.length ? 2 : 0,
      };
      return reply(v);
    }),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByDisplayValue("账号原文");
  fireEvent.click(screen.getByText("保存并暂停账号续学"));
  await screen.findByText(/已保存并暂停/);
  expect(screen.getByLabelText("课节个人草稿")).toBeDisabled();
  fireEvent.click(screen.getByText("恢复账号续学"));
  await screen.findByText(/账号续学已恢复/);
  expect(bodies.map((p) => p.action)).toEqual(["pause", "resume"]);
  expect(bodies[1]).toMatchObject({ expectedSessionRevision: 1 });
  expect(bodies[1]).not.toHaveProperty("draft");
});
it("L20203-UI-CONFLICT stale device retains draft and compares remote record before explicit refresh and new save", async () => {
  let gets = 0;
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        bodies.push(JSON.parse(String(init.body)));
        return reply(
          { revision: 3, session: { state: "active", revision: 2 } },
          bodies.length === 1 ? 409 : 200,
        );
      }
      const v = view();
      if (++gets > 1) {
        v.lessons[0].revision = 2;
        v.lessons[0].draft = "远端新原文";
        v.session.revision = 2;
      }
      return reply(v);
    }),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByDisplayValue("账号原文");
  fireEvent.change(screen.getByLabelText("课节个人草稿"), {
    target: { value: "旧设备仍保留" },
  });
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await screen.findByRole("alert");
  expect(screen.getByLabelText("课节个人草稿")).toHaveValue("旧设备仍保留");
  expect(screen.getByText("保存阅读、播放与草稿")).toBeDisabled();
  fireEvent.click(screen.getByText("读取最新修订，保留填写"));
  await waitFor(() =>
    expect(screen.getByText("保存阅读、播放与草稿")).toBeEnabled(),
  );
  fireEvent.click(screen.getByText("查看账号最新记录以比较"));
  expect(screen.getByText("远端新原文")).toBeVisible();
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await waitFor(() => expect(bodies).toHaveLength(2));
  expect(bodies[1]).toMatchObject({
    expectedRevision: 2,
    expectedSessionRevision: 2,
    draft: "旧设备仍保留",
  });
});
it("L20203-UI-ACK committed response loss is resolved through read-only query without a second POST", async () => {
  let posts = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts++;
        throw Error("lost");
      }
      if (String(u).includes("/requests/"))
        return reply({ status: "applied", response: {} });
      return reply(view());
    }),
  );
  render(
    <ContinuationPanel
      course={course}
      enrollmentId="enroll"
      recoveryScope="owner"
    />,
  );
  await screen.findByDisplayValue("账号原文");
  fireEvent.change(screen.getByLabelText("课节个人草稿"), {
    target: { value: "未知原文" },
  });
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await screen.findByText("查询原保存结果（不提交）");
  fireEvent.click(screen.getByText("查询原保存结果（不提交）"));
  await screen.findByText(/原请求已确认成功/);
  expect(posts).toBe(1);
  expect(sessionStorage.getItem(recoveryPrefix + "owner")).toBeNull();
});
it("L20203-UI-NOTFOUND not-found after failed transport remains unresolved and exact same original request is explicitly retried", async () => {
  const bodies: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        bodies.push(String(init.body));
        if (bodies.length === 1) throw Error("offline");
        return reply({
          revision: 2,
          session: { state: "active", revision: 0 },
        });
      }
      return reply(
        String(u).includes("/requests/") ? { status: "not_found" } : view(),
      );
    }),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByDisplayValue("账号原文");
  fireEvent.click(screen.getByText("保存阅读、播放与草稿"));
  await screen.findByText("查询原保存结果（不提交）");
  fireEvent.click(screen.getByText("查询原保存结果（不提交）"));
  await screen.findByText(/不推断成功或零次执行/);
  expect(screen.getByLabelText("课节个人草稿")).toBeDisabled();
  fireEvent.click(screen.getByText("确认原保存请求"));
  await waitFor(() => expect(bodies).toHaveLength(2));
  expect(bodies[1]).toBe(bodies[0]);
});
it("L20203-UI-RESTORE same-tab reload offers original unsaved draft only after authorized read and requires explicit restore without auto POST", async () => {
  let posts = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") posts++;
      return reply(view());
    }),
  );
  const first = render(
    <ContinuationPanel
      course={course}
      enrollmentId="enroll"
      recoveryScope="owner"
    />,
  );
  await screen.findByDisplayValue("账号原文");
  fireEvent.change(screen.getByLabelText("课节个人草稿"), {
    target: { value: "标签页中断原文" },
  });
  await waitFor(() =>
    expect(sessionStorage.getItem(recoveryPrefix + "owner")).toContain(
      "标签页中断原文",
    ),
  );
  first.unmount();
  render(
    <ContinuationPanel
      course={course}
      enrollmentId="enroll"
      recoveryScope="owner"
    />,
  );
  await screen.findByText("恢复中断填写（不提交）");
  expect(screen.getByLabelText("课节个人草稿")).toBeDisabled();
  fireEvent.click(screen.getByText("恢复中断填写（不提交）"));
  await screen.findByDisplayValue("标签页中断原文");
  expect(posts).toBe(0);
});
it("L20203-UI-PENDING-RESTORE recovered unknown operation keeps original serialized payload and freezes edits until query or confirmation", async () => {
  const p = {
    action: "save",
    requestId: "00000000-0000-4000-8000-000000000001",
    lessonId: "lesson",
    expectedRevision: 1,
    expectedSessionRevision: 0,
    fingerprint: "a".repeat(64),
    readingBlockId: "body",
    positionMs: null,
    draft: "中断未知原文",
    preparation: "drafting" as const,
  };
  writeRecovery(sessionStorage, {
    version: 1,
    scope: "owner",
    at: Date.now(),
    lessonId: "lesson",
    revision: 1,
    sessionRevision: 0,
    draft: {
      readingBlockId: p.readingBlockId,
      positionMs: p.positionMs,
      draft: p.draft,
      preparation: p.preparation,
    },
    pending: JSON.stringify(p),
  });
  const bodies: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        bodies.push(String(init.body));
        return reply({
          revision: 2,
          session: { state: "active", revision: 0 },
        });
      }
      return reply(view());
    }),
  );
  render(
    <ContinuationPanel
      course={course}
      enrollmentId="enroll"
      recoveryScope="owner"
    />,
  );
  await screen.findByText("恢复中断填写（不提交）");
  fireEvent.click(screen.getByText("恢复中断填写（不提交）"));
  await screen.findByText("确认原保存请求");
  expect(screen.getByLabelText("课节个人草稿")).toBeDisabled();
  fireEvent.click(screen.getByText("确认原保存请求"));
  await waitFor(() => expect(bodies).toHaveLength(1));
  expect(bodies[0]).toBe(JSON.stringify(p));
});
it("L20203-UI-AUTH denied session clears tab recovery and private fields and does not restore another scope", async () => {
  let denied = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => reply(view(), denied ? 403 : 200)),
  );
  render(
    <ContinuationPanel
      course={course}
      enrollmentId="enroll"
      recoveryScope="owner"
    />,
  );
  await screen.findByDisplayValue("账号原文");
  fireEvent.change(screen.getByLabelText("课节个人草稿"), {
    target: { value: "私有中断" },
  });
  await waitFor(() =>
    expect(sessionStorage.getItem(recoveryPrefix + "owner")).not.toBeNull(),
  );
  denied = true;
  fireEvent.click(screen.getByText("读取最新修订，保留填写"));
  await screen.findByText(/已清除私有草稿/);
  expect(sessionStorage.getItem(recoveryPrefix + "owner")).toBeNull();
  expect(screen.queryByDisplayValue("私有中断")).not.toBeInTheDocument();
});
it("L20203-UI-PAUSE-EVENT current paused status notifies the actual player integration and preparation stays frozen", async () => {
  const seen: unknown[] = [];
  const listener = (e: Event) => seen.push((e as CustomEvent).detail);
  window.addEventListener("learn:continuation-state", listener);
  const v = view();
  v.session = { state: "paused", revision: 7 };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => reply(v)),
  );
  render(<ContinuationPanel course={course} enrollmentId="enroll" />);
  await screen.findByText(/状态修订 7/);
  expect(seen).toContainEqual({ enrollmentId: "enroll", state: "paused" });
  expect(screen.getByLabelText("本人准备状态")).toBeDisabled();
  window.removeEventListener("learn:continuation-state", listener);
});
