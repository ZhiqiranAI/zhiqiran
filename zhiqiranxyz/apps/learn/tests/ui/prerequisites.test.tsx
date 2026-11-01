import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { PrerequisitePanel } from "../../src/prerequisite-panel";
import { PrerequisiteManager } from "../../src/prerequisite-manager";
import type { PrerequisiteView } from "../../../../packages/core/src/courses/prerequisites";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const view: PrerequisiteView = {
  status: "ready",
  fingerprint: "a".repeat(64),
  lessons: [{ lessonId: "advanced", allowed: false, missing: ["base"] }],
  tasks: [
    {
      id: "base",
      title: "基础证据",
      kind: "submission",
      entryLessonId: "start",
      criterion: "本人提交指定证据",
      requiredResult: "submitted",
      satisfied: false,
      available: true,
      missing: [],
      url: "/contract",
    },
    {
      id: "advanced",
      title: "能力确认",
      kind: "mentor",
      entryLessonId: "advanced",
      criterion: "导师明确确认",
      requiredResult: "mentor_confirmed",
      satisfied: false,
      available: false,
      missing: ["base"],
      url: "/locked",
    },
  ],
};
it("L20103-UI-PATH locked lessons show personal missing results starting path and declared kind without a completion checkbox", () => {
  render(<PrerequisitePanel data={view} />);
  expect(screen.getAllByText(/基础证据/).length).toBeGreaterThan(0);
  expect(
    screen.getByRole("button", { name: "查看“能力确认”契约" }),
  ).toBeDisabled();
  expect(screen.getAllByRole("link")[0]).toHaveAttribute(
    "href",
    "#lesson-start",
  );
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.getByText(/AI初评均不替代/)).toBeInTheDocument();
});
it("L20103-UI-CONTRACT task details come from current GET only and permission denial removes stale detail", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        data: {
          task: { criterion: "当前服务端契约" },
          requiredResult: "submitted",
        },
      }),
    )
    .mockResolvedValueOnce(Response.json({}, { status: 403 }));
  vi.stubGlobal("fetch", fetch);
  render(<PrerequisitePanel data={view} />);
  fireEvent.click(screen.getByText("查看“基础证据”契约"));
  await screen.findByText("当前服务端契约");
  fireEvent.click(screen.getByText("查看“基础证据”契约"));
  await screen.findByText(/入口已暂停/);
  expect(screen.queryByText("当前服务端契约")).toBeNull();
  expect(fetch.mock.calls.every((c) => !c[1].method)).toBe(true);
});
it("L20103-UI-HELD source or evidence changes show a held entry rather than a fabricated passing status", () => {
  render(
    <PrerequisitePanel
      data={{ ...view, status: "held", tasks: [], lessons: [] }}
    />,
  );
  expect(screen.getByText(/入口已暂停/)).toBeInTheDocument();
  expect(screen.queryByText("已满足当前契约")).toBeNull();
});
it("L20103-UI-EDITOR failed graph validation keeps editable draft and requires explicit current-source refresh", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({}, { status: 409 })),
  );
  render(
    <PrerequisiteManager
      data={{
        subjectId: "study",
        sourceDigest: "a".repeat(64),
        csrfToken: "csrf",
        lessons: [],
        offerings: [
          { id: "study.online", revision: 1, state: "validated", graph: null },
        ],
      }}
    />,
  );
  const input = screen.getByLabelText("前置图（JSON）");
  fireEvent.change(input, { target: { value: '{"tasks":[]}' } });
  fireEvent.click(screen.getByText("校验并发布前置图"));
  await screen.findByText(/草稿保留/);
  expect(input).toHaveValue('{"tasks":[]}');
});
