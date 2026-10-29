import { afterEach, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { CourseManager } from "../../src/course-manager";
import { CourseAccessBoundary } from "../../src/course-access-boundary";
import { SafeMarkdown, cleanMarkdown } from "../../src/content/safe-markdown";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("F0301-CLEAN renders dangerous Markdown/MDX as inert text or rejects it before SSR; fenced examples never create DOM elements", () => {
  const source =
    "# 标题\n\n[x](javascript:alert(1))\n\n```html\n<img src=x onerror=alert(1)><script>alert(1)</script>\n```";
  const { container } = render(<SafeMarkdown source={source} />);
  expect(container.querySelectorAll("script,img,a,iframe,video").length).toBe(
    0,
  );
  expect(container.textContent).toContain("<img src=x");
  const html = renderToStaticMarkup(<SafeMarkdown source={source} />);
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<script>");
  expect(() => cleanMarkdown("<script>x</script>")).toThrow();
});
it("F0301-UI imports a second course configuration through the API and shows separate draft/teaching/site state", async () => {
  const course = (await import("../../content/fixtures/sample-planning.json"))
    .default;
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return Response.json({
        data:
          init?.method === "POST"
            ? { subjectId: course.subject.id }
            : {
                surface: "management",
                course,
                draftDigest: "a".repeat(64),
                siteState: "draft",
              },
      });
    }),
  );
  render(
    <CourseManager
      data={{ canCreate: true, subjects: [], csrfToken: "csrf" }}
    />,
  );
  fireEvent.change(screen.getByLabelText("课程配置"), {
    target: { value: JSON.stringify(course) },
  });
  fireEvent.click(screen.getByText("保存工作稿"));
  await waitFor(() =>
    expect(
      screen.getByRole("status", { name: "工作稿操作状态" }).textContent,
    ).toContain("尚未审核或发布"),
  );
  const sent = JSON.parse(String(calls[0].init?.body));
  expect(sent.course.subject.id).toBe("sample-planning");
  expect(sent.expectedDigest).toBeNull();
  expect(
    (calls[0].init?.headers as Record<string, string>)["X-CSRF-Token"],
  ).toBe("csrf");
  expect(screen.getByText(/教学验证：NOT_RUN/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "发布" })).toBeNull();
});
it("F0301-UI preserves the submitted work on a conflict and displays a recoverable failure", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ error: { code: "DATA_CONFLICT" } }, { status: 409 }),
    ),
  );
  render(
    <CourseManager
      data={{ canCreate: true, subjects: [], csrfToken: "csrf" }}
    />,
  );
  fireEvent.change(screen.getByLabelText("课程配置"), {
    target: { value: '{"subject":{"id":"new-course"}}' },
  });
  fireEvent.click(screen.getByText("保存工作稿"));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain(
      "重新读取后合并修改",
    ),
  );
  expect(
    (screen.getByLabelText("课程配置") as HTMLTextAreaElement).value,
  ).toContain("new-course");
});

it("F0301-UI clears restricted editor state on logout relay and BFCache restoration until scope revalidation", async () => {
  let done!: () => void;
  const recheck = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        done = resolve;
      }),
  );
  render(
    <CourseAccessBoundary recheck={recheck}>
      <CourseManager
        data={{ canCreate: true, subjects: [], csrfToken: "csrf" }}
      />
    </CourseAccessBoundary>,
  );
  fireEvent.change(screen.getByLabelText("课程配置"), {
    target: { value: "PRIVATE_UNSAVED_DRAFT" },
  });
  fireEvent(
    window,
    new StorageEvent("storage", {
      key: "zhiqiranxyz.auth.frontchannel-logout",
    }),
  );
  expect(screen.queryByLabelText("课程配置")).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("重新确认");
  done();
  await waitFor(() => expect(screen.getByLabelText("课程配置")).toBeTruthy());
  expect((screen.getByLabelText("课程配置") as HTMLTextAreaElement).value).toBe(
    "",
  );
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  expect(screen.queryByLabelText("课程配置")).toBeNull();
  expect(recheck).toHaveBeenCalledTimes(2);
});
