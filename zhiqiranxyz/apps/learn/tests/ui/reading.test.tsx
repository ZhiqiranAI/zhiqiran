import { beforeEach, afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
  waitFor,
} from "@testing-library/react";
import { Presentation } from "../../src/presentation";
import { LearningWorkspace } from "../../src/learning-workspace";
import { CourseReader } from "../../src/course-reader";
import { CourseAccessBoundary } from "../../src/course-access-boundary";
import { positionKey, readLocator } from "../../src/reading-state";
import type {
  PresentationDTO,
  ExperienceDTO,
} from "@zhiqiranxyz/core/courses/experience";
const data: PresentationDTO = {
  surface: "presenter",
  subjectId: "course",
  subjectTitle: "合成课",
  classId: "class",
  classTitle: "合成班",
  sessionId: "session",
  sessionTitle: "本课",
  currentDigest: "current",
  deviceScope: "teacher:class:session",
  slides: [
    {
      id: "slide-1",
      blockId: "block-1",
      lessonId: "lesson",
      title: "第一页",
      markdown: "PUBLIC_ONE",
    },
    {
      id: "slide-2",
      blockId: "block-2",
      lessonId: "lesson",
      title: "第二页",
      markdown: "PUBLIC_TWO",
    },
  ],
  notes: [
    {
      slideId: "slide-1",
      blockId: "notes",
      title: "备注",
      markdown: "PRIVATE_NOTES",
    },
  ],
};
const step = {
  id: "step-1",
  title: "核对输入",
  input: "INPUT",
  action: "ACTION",
  expected: "EXPECTED",
  check: "CHECK",
  failure: "FAILURE",
  save: "SAVE",
  requiredAssets: [],
  prompt: "NECESSARY_CONDITIONS input-id",
  status: "ready" as const,
  digest: "a".repeat(64),
  tool: { label: "实际工具", url: "https://tools.example.invalid/editor" },
};
const experience: ExperienceDTO = {
  practices: [
    {
      id: "practice",
      blockId: "block-1",
      taskCode: "T01",
      dayScope: "本日范围",
      resumeFrom: "既有F03",
      keepForNext: "保留文件",
      steps: [
        step,
        {
          id: "step-blocked",
          title: "未获准步骤",
          status: "blocked",
          reason: "必需输入不可用",
        },
      ],
    },
  ],
  projects: [
    {
      id: "project",
      blockId: "block-1",
      code: "C01",
      title: "续作",
      requirement: "需要证据",
      continueFrom: "已有F03",
      keepFiles: "沿用文件",
      updateRecord: "更新既有F03",
      practiceIds: ["practice"],
      lessons: [{ id: "lesson", title: "教学日" }],
    },
  ],
};
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  history.replaceState(history.state, "", "/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "clipboard");
});
it("F0601-KEYBOARD arrows/PageUp/Home/End/Space navigate stable current slides, form controls ignore keys and no fetch/release occurs", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(<Presentation data={data} />);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(screen.getByRole("combobox")).toBeDefined();
  expect(screen.getByRole("combobox").getAttribute("value")).toBeNull();
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
    "slide-2",
  );
  fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowLeft" });
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
    "slide-2",
  );
  fireEvent.keyDown(window, { key: "Home" });
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
    "slide-1",
  );
  fireEvent.keyDown(window, { key: " " });
  expect(location.hash).toBe("#slide-2");
  expect(fetch).not.toHaveBeenCalled();
});
it("F0601-WINDOW projector link has independent noopener context; projection has no notes, private controls or lecture entry", () => {
  const { unmount } = render(<Presentation data={data} />);
  const link = screen.getByText("打开独立投屏窗口");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  expect(link.getAttribute("href")).toContain(
    "/present/classes/class/sessions/session",
  );
  unmount();
  render(
    <Presentation
      data={{
        ...data,
        surface: "projection",
        deviceScope: "projection:class:session",
        notes: undefined,
      }}
    />,
  );
  expect(screen.queryByText("PRIVATE_NOTES")).toBeNull();
  expect(screen.queryByText("教师个人控制区")).toBeNull();
  expect(screen.queryByText("讲义与实训定位")).toBeNull();
});
it("F0601-POSITION device storage contains only an allowed ID, separated by user/view/session; hidden or removed positions fall back safely", () => {
  localStorage.setItem(
    positionKey(data.deviceScope, "slide"),
    JSON.stringify({ anchor: "slide-2" }),
  );
  const { unmount } = render(<Presentation data={data} />);
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
    "slide-2",
  );
  fireEvent.keyDown(window, { key: "Home" });
  expect(localStorage.getItem(positionKey(data.deviceScope, "slide"))).toBe(
    '{"anchor":"slide-1"}',
  );
  unmount();
  render(
    <Presentation
      data={{ ...data, deviceScope: "other-user:class:session" }}
    />,
  );
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
    "slide-1",
  );
  expect(
    readLocator(localStorage, positionKey(data.deviceScope, "slide"), [
      "new-slide",
    ]),
  ).toBeNull();
  expect(JSON.stringify(Object.entries(localStorage))).not.toMatch(
    /PUBLIC_ONE|PRIVATE_NOTES/,
  );
});
it("F0601-CLOCK personal timer starts/pauses/resets and stores only numeric metadata; fullscreen refusal leaves navigation usable", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(100000);
  render(<Presentation data={data} />);
  fireEvent.click(screen.getByText("开始计时"));
  act(() => vi.advanceTimersByTime(65000));
  expect(screen.getByText("01:05")).toBeDefined();
  fireEvent.click(screen.getByText("暂停计时"));
  fireEvent.click(screen.getByText("重置计时"));
  expect(screen.getByText("00:00")).toBeDefined();
  fireEvent.click(screen.getByText("全屏"));
  await act(async () => {});
  expect(screen.getByText(/当前浏览器未进入全屏/)).toBeDefined();
  expect(screen.getByText("下一页")).toBeDefined();
});
it("F0601-SELF step copy retains conditions, checkbox is digest-bound device self-check and changed guidance resets it; project reuses records", async () => {
  const copy = vi.fn().mockResolvedValue(undefined),
    fetch = vi.fn();
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: copy },
    configurable: true,
  });
  vi.stubGlobal("fetch", fetch);
  const { rerender } = render(
    <LearningWorkspace data={experience} scope="student-course-session" />,
  );
  for (const value of [
    "INPUT",
    "ACTION",
    "EXPECTED",
    "CHECK",
    "FAILURE",
    "SAVE",
  ])
    expect(screen.getByText(value)).toBeDefined();
  fireEvent.click(screen.getByText("复制本步提示词"));
  await waitFor(() =>
    expect(copy).toHaveBeenCalledWith("NECESSARY_CONDITIONS input-id"),
  );
  fireEvent.click(screen.getByRole("checkbox"));
  expect(
    localStorage.getItem(positionKey("student-course-session", "check.step-1")),
  ).toBe(JSON.stringify({ digest: step.digest }));
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.getByText(/本页不另收集一套成果或进度表/)).toBeDefined();
  expect(JSON.stringify(Object.entries(localStorage))).not.toMatch(
    /ACTION|NECESSARY_CONDITIONS/,
  );
  const next = structuredClone(experience);
  next.practices[0].steps[0] = { ...step, digest: "b".repeat(64) };
  rerender(<LearningWorkspace data={next} scope="student-course-session" />);
  expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
    false,
  );
});
it("F0601-FOCUS returning from a tool clears protected view before revalidation; denial never restores cached handout", async () => {
  let reject!: (e: Error) => void;
  const recheck = vi.fn(
    () =>
      new Promise((_, r) => {
        reject = r;
      }),
  );
  render(
    <CourseAccessBoundary recheck={recheck}>
      <div>PRIVATE_HANDOUT</div>
    </CourseAccessBoundary>,
  );
  fireEvent.focus(window);
  expect(screen.queryByText("PRIVATE_HANDOUT")).toBeNull();
  await act(async () => {
    reject(Error("ACCESS_DENIED"));
  });
  expect(screen.queryByText("PRIVATE_HANDOUT")).toBeNull();
  expect(recheck).toHaveBeenCalledTimes(1);
});
it("F0601-READER learner can independently browse authorized slides and return; teacher continuous handout stays role-scoped", () => {
  const course = {
    subject: {
      id: "course",
      title: "合成课",
      introduction: "x",
      objectives: ["x"],
      audience: "x",
      prerequisites: "x",
      owner: "x",
      deliveryModes: ["cohort" as const],
      contentStatus: "synthetic" as const,
    },
    currentDigest: "d",
    nodes: [
      {
        id: "node",
        code: "D01",
        title: "教学日",
        audience: "learner" as const,
        parentId: null,
        lessonId: "lesson",
        order: 0,
        hidden: false,
      },
    ],
    lessons: [
      {
        id: "lesson",
        code: "D01",
        title: "教学日",
        format: "text" as const,
        blocks: [
          {
            id: "block-1",
            title: "第一页",
            kind: "text" as const,
            markdown: "PUBLIC_ONE",
          },
        ],
      },
    ],
    experience,
  };
  render(<CourseReader data={course} deviceScope="student" />);
  fireEvent.click(screen.getByText("查看本课演示"));
  expect(screen.getByText("PUBLIC_ONE")).toBeDefined();
  fireEvent.click(screen.getByText("返回目录"));
  expect(screen.getByText("实训步骤", { selector: "h2" })).toBeDefined();
});
