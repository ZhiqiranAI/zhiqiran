import { afterEach, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import type {
  Course,
  ManagementCourseDTO,
  LearnerCourseDTO,
} from "@zhiqiranxyz/core/courses";
import raw from "../../content/fixtures/sample-inquiry.json";
import { ArrangementPanel } from "../../src/arrangement-panel";
import { CourseReader } from "../../src/course-reader";
const course = structuredClone(raw) as Course;
const draft: ManagementCourseDTO = {
  surface: "management",
  course,
  draftDigest: "d".repeat(64),
  siteState: "draft",
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = "";
});
it("F0303-UI adds a shared lesson reference through the scoped CAS API and refreshes the work draft", async () => {
  const calls: Record<string, unknown>[] = [],
    saved = vi.fn(async () => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)));
      return Response.json({ data: { subjectId: course.subject.id } });
    }),
  );
  render(
    <ArrangementPanel
      draft={draft}
      csrfToken="csrf"
      canEdit
      unsaved={false}
      onSaved={saved}
    />,
  );
  fireEvent.change(screen.getByLabelText("新章节标题"), {
    target: { value: "共享课节的新入口" },
  });
  fireEvent.change(screen.getByLabelText("新章节编号"), {
    target: { value: "REF" },
  });
  fireEvent.change(screen.getByLabelText("引用课节"), {
    target: { value: course.lessons[0].id },
  });
  fireEvent.click(screen.getByText("添加目录引用"));
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
  expect(calls[0]).toMatchObject({
    expectedDigest: draft.draftDigest,
    operation: {
      action: "add",
      lessonId: course.lessons[0].id,
      title: "共享课节的新入口",
      code: "REF",
    },
  });
});
it("F0303-UI wires hide, ordering, removal and required inputs to explicit draft commands", async () => {
  const sent: { operation: Record<string, unknown> }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return Response.json({ data: {} });
    }),
  );
  render(
    <ArrangementPanel
      draft={draft}
      csrfToken="csrf"
      canEdit
      unsaved={false}
      onSaved={async () => {}}
    />,
  );
  for (const label of ["隐藏 S01", "上移 S01", "移除目录引用 S01"]) {
    fireEvent.click(screen.getByText(label));
    await waitFor(() =>
      expect((screen.getByText(label) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    );
  }
  fireEvent.change(screen.getByLabelText(course.lessons[0].id + " 必需输入"), {
    target: { value: "asset-a\nasset-b" },
  });
  fireEvent.click(screen.getByText("保存必需依赖 S01"));
  await waitFor(() => expect(sent).toHaveLength(4));
  expect(sent.map((s) => s.operation.action)).toEqual([
    "visibility",
    "move",
    "remove",
    "requirements",
  ]);
  expect(sent[3].operation.assets).toEqual(["asset-a", "asset-b"]);
});
it("F0303-UI blocks unsaved and read-only edits and reports conflicts without a fake success", async () => {
  const saved = vi.fn(async () => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ error: { code: "DATA_CONFLICT" } }, { status: 409 }),
    ),
  );
  const { rerender } = render(
    <ArrangementPanel
      draft={draft}
      csrfToken="csrf"
      canEdit={false}
      unsaved={false}
      onSaved={saved}
    />,
  );
  expect(
    (
      screen
        .getByText("添加目录引用")
        .closest("fieldset") as HTMLFieldSetElement
    ).disabled,
  ).toBe(true);
  rerender(
    <ArrangementPanel
      draft={draft}
      csrfToken="csrf"
      canEdit
      unsaved
      onSaved={saved}
    />,
  );
  expect(
    (
      screen
        .getByText("添加目录引用")
        .closest("fieldset") as HTMLFieldSetElement
    ).disabled,
  ).toBe(true);
  rerender(
    <ArrangementPanel
      draft={draft}
      csrfToken="csrf"
      canEdit
      unsaved={false}
      onSaved={saved}
    />,
  );
  fireEvent.click(screen.getByText("隐藏 S01"));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "编排操作状态" }).textContent,
    ).toContain("工作稿已变化"),
  );
  expect(saved).not.toHaveBeenCalled();
});
const dto: LearnerCourseDTO = {
  subject: course.subject,
  currentDigest: "current",
  nodes: course.nodes.slice(0, 1),
  lessons: [
    {
      id: course.lessons[0].id,
      code: "S01",
      title: "独立学员页",
      format: "text",
      availability: "ready",
      blocks: [
        {
          id: "stable-block",
          title: "学员正文",
          kind: "text",
          markdown: "CURRENT_LEARNER_TEXT",
        },
      ],
    },
  ],
};
it("F0303-READER renders stable current anchors and shows an unavailable old link without offering history", () => {
  window.location.hash = "#removed-node";
  render(<CourseReader data={dto} />);
  expect(screen.getByText(/原链接已隐藏或移除/)).toBeTruthy();
  expect(screen.getByText("CURRENT_LEARNER_TEXT")).toBeTruthy();
  expect(document.getElementById(dto.nodes[0].id)).not.toBeNull();
  expect(document.getElementById("stable-block")).not.toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
});
it("F0303-READER blocks navigation into a lesson with missing required input and prevents duplicate IDs for shared references", () => {
  const blocked = {
    ...dto,
    nodes: [...dto.nodes, { ...dto.nodes[0], id: "shared", code: "REF" }],
    lessons: [{ ...dto.lessons[0], availability: "blocked" as const }],
  };
  const { rerender } = render(<CourseReader data={blocked} />);
  expect(screen.queryByText("CURRENT_LEARNER_TEXT")).toBeNull();
  expect(screen.getAllByText(/必需输入或依赖当前不可用/)).toHaveLength(2);
  rerender(<CourseReader data={{ ...blocked, lessons: dto.lessons }} />);
  expect(document.querySelectorAll('[id="stable-block"]')).toHaveLength(1);
  expect(
    within(
      screen.getByRole("navigation", { name: "当前课程目录" }),
    ).getAllByRole("link"),
  ).toHaveLength(2);
});
