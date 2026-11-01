import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { PersonalGoals } from "../../src/personal-goals";
import type {
  GoalIndex,
  GoalDetail,
} from "../../../../packages/core/src/courses/personal-goals";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const profile = {
    objective: "本人目标",
    minutesPerWeek: null,
    scenario: "",
    audience: "",
    deliverable: "",
    criteria: "",
    timeNotes: "",
  },
  detail: GoalDetail = {
    id: "g1",
    revision: 1,
    enrollmentId: null,
    objective: "本人目标",
    profile,
    baselineCount: 0,
    baselines: [],
    nextBefore: null,
  },
  initial: GoalIndex & { csrfToken: string } = {
    userId: "u1",
    csrfToken: "csrf",
    goals: [detail],
    nextCursor: null,
    courses: [],
  };
const ok = (data: unknown) => Response.json({ data });
it("L20201-UI-MINIMAL blank manual creation has no invented time baseline ability or course link and no AI generation control", () => {
  render(<PersonalGoals initial={{ ...initial, goals: [] }} />);
  expect(screen.getByLabelText("目标")).toHaveValue("");
  expect(screen.getByLabelText("每周可用分钟")).toHaveValue(null);
  expect(screen.getByLabelText("关联自学课程")).toHaveValue("");
  expect(screen.queryByLabelText("本人原始文本")).toBeNull();
  expect(screen.queryByRole("button", { name: /生成|AI填写/ })).toBeNull();
});
it("L20201-UI-ORIGINAL existing goal opens an empty unjudged baseline form and saved original text is escaped rather than executed", async () => {
  const body = '<img src="https://unsafe.invalid/test" onerror="alert(1)">';
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      ok({
        ...detail,
        baselineCount: 1,
        baselines: [
          {
            id: "b1",
            seq: 1,
            goalRevision: 1,
            goalSnapshot: { ...profile, enrollmentId: null },
            prompt: "本人任务",
            state: "unable",
            work: body,
            elapsedMinutes: null,
            allowedTools: "查资料",
            usedTools: "",
            entryMethod: "self_reported_manual",
            createdAt: "2026-11-01T00:00:00Z",
          },
        ],
      }),
    ),
  );
  render(<PersonalGoals initial={initial} />);
  fireEvent.click(screen.getByText("打开目标：本人目标"));
  await screen.findByLabelText("本人原始文本");
  expect(screen.getByLabelText("本人原始文本")).toHaveValue("");
  expect(screen.getByLabelText("本人基线状态")).toHaveValue("");
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByLabelText("基线原始文本 b1")).toHaveTextContent(body);
  expect(screen.queryByRole("img")).toBeNull();
  expect(screen.getByRole("heading", { name: "不会" })).toBeInTheDocument();
});
it("L20201-UI-UNKNOWN lost response keeps draft and confirms exact original request without generating another baseline or local copy", async () => {
  const storage = vi.spyOn(Storage.prototype, "setItem"),
    post: unknown[] = [],
    fetch = vi.fn(async (_url: string, opts?: RequestInit) => {
      if (opts?.method === "POST") {
        post.push(JSON.parse(String(opts.body)));
        if (post.length === 1) throw Error("NETWORK_LOST");
        return ok({ goalId: "g1", revision: 1 });
      }
      return ok(_url === "/api/personal/goals" ? initial : detail);
    });
  vi.stubGlobal("fetch", fetch);
  render(<PersonalGoals initial={{ ...initial, goals: [] }} />);
  fireEvent.change(screen.getByLabelText("目标"), {
    target: { value: "未确认草稿" },
  });
  fireEvent.click(screen.getByText("保存目标与时间"));
  await screen.findByText("确认原保存请求");
  expect(screen.getByLabelText("目标")).toHaveValue("未确认草稿");
  expect(screen.getByLabelText("目标")).toBeDisabled();
  fireEvent.click(screen.getByText("确认原保存请求"));
  await screen.findByText(/目标与可用时间已保存/);
  expect(post).toHaveLength(2);
  expect(post[0]).toEqual(post[1]);
  expect(storage).not.toHaveBeenCalled();
});
it("L20201-UI-CONFLICT stale revision retains user draft and explicit current revision refresh does not replace it", async () => {
  let gets = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, opts?: RequestInit) =>
      opts?.method === "POST"
        ? Response.json({}, { status: 409 })
        : ok({ ...detail, revision: ++gets === 1 ? 1 : 2 }),
    ),
  );
  render(<PersonalGoals initial={initial} />);
  fireEvent.click(screen.getByText("打开目标：本人目标"));
  await screen.findByLabelText("本人原始文本");
  fireEvent.change(screen.getByLabelText("目标"), {
    target: { value: "保留新草稿" },
  });
  fireEvent.click(screen.getByText("保存目标与时间"));
  await screen.findByText(/修订已变化/);
  expect(screen.getByLabelText("目标")).toHaveValue("保留新草稿");
  fireEvent.click(screen.getByText("读取最新修订，保留填写"));
  await screen.findByText(/当前目标修订 2/);
  expect(screen.getByLabelText("目标")).toHaveValue("保留新草稿");
});
it("L20201-UI-OWNER denied current identity clears private objective baseline text and uncertain pending payload from the rendered page", async () => {
  let denied = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      denied ? Response.json({}, { status: 403 }) : ok(detail),
    ),
  );
  render(<PersonalGoals initial={initial} />);
  fireEvent.click(screen.getByText("打开目标：本人目标"));
  await screen.findByLabelText("本人原始文本");
  fireEvent.change(screen.getByLabelText("本人原始文本"), {
    target: { value: "仅本人的私有草稿" },
  });
  denied = true;
  fireEvent.click(screen.getByText("读取最新修订，保留填写"));
  await screen.findByText(/已清除页面内的个人填写/);
  expect(screen.queryByText("仅本人的私有草稿")).toBeNull();
  expect(screen.queryByLabelText("目标")).toBeNull();
  await waitFor(() => expect(screen.queryByRole("checkbox")).toBeNull());
});
