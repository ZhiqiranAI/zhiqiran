import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { CourseReader } from "../../src/course-reader";
import { courseSchema } from "@zhiqiranxyz/core/courses";
import fixtureCourse from "../../content/fixtures/study-media/course.json";
import { LessonStudy } from "../../src/lesson-study";
import { StudyManager } from "../../src/study-manager";
import type { LearnerCourseDTO } from "@zhiqiranxyz/core/courses";
const lesson: LearnerCourseDTO["lessons"][number] = {
  id: "study.mixed",
  code: "M",
  title: "混合样例",
  format: "mixed",
  blocks: [
    {
      id: "study.mixed.body-1",
      title: "输入",
      kind: "text",
      markdown: "第一步正文",
    },
    {
      id: "study.mixed.body-2",
      title: "输出",
      kind: "text",
      markdown: "第二步正文",
    },
  ],
  study: {
    status: "ready",
    fingerprint: "a".repeat(64),
    revision: 1,
    taskUrl: "/task?context=self&v=a",
    steps: [
      {
        id: "study.mixed.step-1",
        title: "确认输入",
        blockId: "study.mixed.body-1",
        startMs: 0,
        endMs: 2000,
      },
      {
        id: "study.mixed.step-2",
        title: "核对结果",
        blockId: "study.mixed.body-2",
        startMs: 2000,
        endMs: 4000,
      },
    ],
    video: {
      poster: "/poster",
      durationMs: 4000,
      segments: [
        {
          url: "/segment-0",
          captionUrl: "/caption-0",
          startMs: 0,
          durationMs: 2000,
        },
        {
          url: "/segment-1",
          captionUrl: "/caption-1",
          startMs: 2000,
          durationMs: 2000,
        },
      ],
    },
  },
};
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "duration", "get").mockReturnValue(2);
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(1);
  vi.spyOn(HTMLMediaElement.prototype, "textTracks", "get").mockReturnValue([
    { mode: "hidden" },
  ] as never);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
it("L20102-UI-PLAYER two-way navigation changes actual segment/current time, playback rate and authenticated caption source", () => {
  render(
    <CourseReader
      data={{
        subject: courseSchema.parse(fixtureCourse).subject,
        nodes: courseSchema
          .parse(fixtureCourse)
          .nodes.filter((n) => n.lessonId === lesson.id),
        lessons: [lesson],
      }}
      deviceScope="u1"
    />,
  );
  const video = screen.getByLabelText("课节视频") as HTMLVideoElement;
  fireEvent.loadedMetadata(video);
  expect(video.querySelector("track")?.getAttribute("src")).toBe("/caption-0");
  fireEvent.change(screen.getByLabelText("播放倍速"), {
    target: { value: "1.5" },
  });
  expect(video.playbackRate).toBe(1.5);
  fireEvent.click(screen.getByText("从“核对结果”定位视频"));
  expect(video.getAttribute("src")).toBe("/segment-1");
  fireEvent.loadedMetadata(video);
  expect(video.currentTime).toBe(0);
  expect(video.querySelector("track")?.getAttribute("src")).toBe("/caption-1");
  video.currentTime = 0.5;
  fireEvent.timeUpdate(video);
  const scroll = vi.fn();
  document.getElementById("study.mixed.body-2")!.scrollIntoView = scroll;
  fireEvent.click(screen.getByText("定位到对应文字步骤"));
  expect(scroll).toHaveBeenCalledOnce();
});
it("L20102-UI-RESUME device position is scoped by owner and frozen fingerprint and never marks a task passed", () => {
  localStorage.setItem("u1:study:" + lesson.study!.fingerprint, "2500");
  render(<LessonStudy lesson={lesson} scope="u1" blockId={(id) => id} />);
  const video = screen.getByLabelText("课节视频") as HTMLVideoElement;
  expect(video.getAttribute("src")).toBe("/segment-1");
  fireEvent.loadedMetadata(video);
  expect(video.currentTime).toBe(0.5);
  expect(screen.queryByText("已通过")).toBeNull();
});
it("L20102-UI-BLOCK mismatch shows current text for review, hides stale video and disables task instead of interpreting watched as completion", () => {
  render(
    <LessonStudy
      lesson={{
        ...lesson,
        study: { status: "mismatch", reason: "内容已变化，任务暂停。" },
      }}
      blockId={(id) => id}
    />,
  );
  expect(screen.getByText("第一步正文")).toBeInTheDocument();
  expect(screen.queryByLabelText("课节视频")).toBeNull();
  expect(
    screen.getByRole("button", { name: "进入本课任务要求" }),
  ).toBeDisabled();
});
it("L20102-UI-TASK task opens only from a current server response, access denial clears media/private text and does not post outcomes", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        data: {
          unit: {
            task: "人工完成任务",
            deliverable: "证据",
            rubric: "核对",
            aiAssistance: "仅解释",
          },
        },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ error: { code: "ACCESS_DENIED" } }, { status: 403 }),
    );
  vi.stubGlobal("fetch", fetch);
  render(<LessonStudy lesson={lesson} blockId={(id) => id} />);
  fireEvent.click(screen.getByText("进入本课任务要求"));
  await screen.findByText("人工完成任务");
  fireEvent.click(screen.getByText("进入本课任务要求"));
  await screen.findByText(/课节已更新或访问已变化/);
  expect(screen.queryByText("第一步正文")).toBeNull();
  expect(fetch.mock.calls.every((x) => x[1].method === undefined)).toBe(true);
});
it("L20102-UI-EDITOR stale mapping save preserves JSON draft and requires explicit revision refresh", async () => {
  const initial = {
      subjectId: "study",
      media: { canEdit: true, canReview: false, lessons: [], versions: [], history: [] },
      csrfToken: "csrf",
      assets: [],
      lessons: [
        {
          lessonId: "study.mixed",
          title: "混合样例",
          format: "mixed" as const,
          blocks: [],
          lessonDigest: "a".repeat(64),
          revision: 1,
          manifest: null,
          state: "held",
        },
      ],
    },
    fetch = vi.fn(async () =>
      Response.json({ error: { code: "DATA_CONFLICT" } }, { status: 409 }),
    );
  vi.stubGlobal("fetch", fetch);
  render(<StudyManager data={initial} />);
  const draft = '{"schema":"lesson-study-v1","steps":[]}';
  fireEvent.change(screen.getByLabelText("映射（JSON）"), {
    target: { value: draft },
  });
  fireEvent.click(screen.getByText("验证并保存映射"));
  await screen.findByText(/草稿保留/);
  expect(screen.getByLabelText("映射（JSON）")).toHaveValue(draft);
  await waitFor(() => expect(screen.getByText("验证并保存映射")).toBeEnabled());
});
