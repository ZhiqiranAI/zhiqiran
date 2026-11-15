import { beforeEach, afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
  waitFor,
} from "@testing-library/react";
import { LearningWorkspace } from "../../src/learning-workspace";
import { CourseAccessBoundary } from "../../src/course-access-boundary";
import { positionKey } from "../../src/reading-state";
import type {
  ExperienceDTO,
} from "@zhiqiranxyz/core/courses/experience";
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
