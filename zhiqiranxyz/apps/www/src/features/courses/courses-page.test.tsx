import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { publicCatalogSchema } from "@zhiqiranxyz/core/courses/public";
import { learnPreviewUrl, publicCourses } from "@/core/courses/catalog";
import { CoursesPage, PreviewPage } from "./courses-page";
it("F0301-PUBLIC discovers two synthetic courses and independent explicitly approved public previews", () => {
  render(<CoursesPage courses={publicCourses} />);
  expect(screen.getAllByText(/筹备中 · 合成测试课程/)).toHaveLength(2);
  expect(
    screen.getAllByRole("link", { name: "阅读独立公开试看" }),
  ).toHaveLength(2);
  const course = publicCourses[0];
  const html = renderToString(<PreviewPage preview={course.preview!} />);
  expect(html).toContain("课程正文尚未开放");
  for (const marker of [
    "TEACHER_ONLY_SENTINEL",
    "INTERNAL_ANSWER_SENTINEL",
    "STAGED_ANSWER_SENTINEL",
    "assetId",
    "source",
    "objectKey",
    "private/",
  ])
    expect(JSON.stringify(publicCourses) + html).not.toContain(marker);
  expect(
    publicCatalogSchema.safeParse([{ ...course, restrictedBody: "private" }])
      .success,
  ).toBe(false);
  expect(
    publicCatalogSchema.safeParse([
      { ...course, preview: { ...course.preview, publication: "draft" } },
    ]).success,
  ).toBe(false);
});
it("F0301-PUBLIC keeps public routes and their data dependency free of learn, DB, source documents and remote fetches", () => {
  const root = path.resolve("src");
  const files = [
    "routes/courses.tsx",
    "routes/previews.$publicItemId.tsx",
    "features/courses/courses-page.tsx",
    "core/courses/catalog.ts",
    "../../../packages/core/src/courses/public.ts",
    "../../../packages/core/src/courses/public-catalog.json",
  ];
  for (const name of files) {
    const source = readFileSync(path.join(root, name), "utf8");
    expect(source).not.toMatch(
      /apps\/learn|learn\/src|database|process\.env|fetch\(|server-only|fixtures\//,
    );
  }
  // Ensure every public corpus file has been inspected by this boundary check.
  expect(readdirSync(path.join(root, "core/courses")).sort()).toEqual([
    "catalog.ts",
  ]);
});

it("links approved standalone samples to Learn when its public origin is configured", () => {
  const origin = "https://learn.example.test";
  const { getAllByRole } = render(
    <CoursesPage courses={publicCourses} learnOrigin={origin} />,
  );
  expect(
    getAllByRole("link", { name: "阅读独立公开试看" }).map((link) =>
      link.getAttribute("href"),
    ),
  ).toEqual([
    origin + "/previews/sample-inquiry-welcome",
    origin + "/previews/sample-planning-welcome",
  ]);
});

it("L20803-WWW-PREVIEW redirects only a reviewed preview-to-lesson match to the configured Learn origin", () => {
  const preview = publicCourses[0].preview!;
  const origin = "https://learn.example.test";
  expect(learnPreviewUrl(preview, origin)).toBeUndefined();
  const mapped = {
    ...preview,
    learnLesson: {
      courseId: "prompt-basics",
      lessonId: "prompt-basics.what-is-a-prompt",
      approvalRef: "test-match",
    },
  };
  expect(learnPreviewUrl(mapped, origin)).toBe(
    origin + "/courses/prompt-basics/lessons/prompt-basics.what-is-a-prompt",
  );
  for (const value of [
    undefined,
    "javascript:alert(1)",
    origin + "/unexpected",
    "https://user@learn.example.test",
  ])
    expect(learnPreviewUrl(mapped, value)).toBeUndefined();
  expect(
    publicCatalogSchema.safeParse([
      {
        ...publicCourses[0],
        preview: {
          ...mapped,
          learnLesson: { ...mapped.learnLesson, lessonId: "../other" },
        },
      },
    ]).success,
  ).toBe(false);
});
