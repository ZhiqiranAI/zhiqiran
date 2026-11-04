import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MockReports } from "../../src/mock-reports";
import { webcrypto } from "node:crypto";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("L21403-UI renders summary separately and removes restricted review on focus after rights change", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const id = "11111111-1111-4111-8111-111111111111";
  const summary = { id, paper: "m1", repeated: true, seen: 60, validity: "valid",
    blueprintRevision: 1, scoreUnits: 160, maxUnits: 200, unitsPerPoint: 2, answered: 59, elapsedSeconds: 61,
    domains: [{ id: "ai", label: "AI 基础", answered: 5, total: 6, correct: 4, units: 12, maximum: 20 }],
    types: [{ id: "single", answered: 39, total: 40, correct: 33, units: 99, maximum: 120 }],
  };
  const lessonId = "adp-fde.lesson.01-01";
  const sessionId = "22222222-2222-4222-8222-222222222222";
  let favorite = false, active = true;
  const fetchMock = vi.fn(async (url: string, request?: RequestInit) => {
    if (request?.method === "POST") {
      const action = JSON.parse(String(request.body));
      if (action.action === "favorite") {
        favorite = action.enabled;
        return Response.json({ data: { saved: true } });
      }
      return Response.json({ data: { sessionId, enrollmentId: "fixture" } });
    }
    if (!url.includes("&review=1"))
      return Response.json({ data: { csrfToken: "fixture", report: { ...summary, reviewAllowed: active } } });
    expect(active).toBe(true);
    return Response.json({ data: { report: { enrollmentId: "fixture", favoriteLessonIds: favorite ? [lessonId] : [],
      items: [{ position: 1, stem: "受限题干", pointId: "kp.model-basics", type: "single", canDrill: true,
        options: [{ id: "a", text: "题目选项" }, { id: "b", text: "正确选项" }], selected: ["a"], answer: ["b"],
        correct: false, lessonIds: [lessonId], explanation: "受限解析" }] } } });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(<MockReports attemptId={id} />);
  expect(await screen.findByText(/得分 80 \/ 100/)).toBeTruthy();
  expect(screen.getByText(/复做 · 已见题 60/)).toBeTruthy();
  expect(screen.getByText(/AI 基础/)).toBeTruthy();
  expect(screen.queryByText("受限解析")).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "读取本人题目复盘" }));
  expect(await screen.findByText("受限解析")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "收藏课节" }));
  expect(await screen.findByRole("button", { name: "取消收藏课节" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "从练习池同考点复练" }));
  expect(await screen.findByRole("link", { name: "打开已创建的练习池复练" }))
    .toHaveProperty("href", expect.stringContaining("practiceSession=" + sessionId));

  active = false;
  fireEvent.focus(window);
  await waitFor(() => expect(screen.queryByText("受限解析")).toBeNull());
  expect(await screen.findByText(/得分 80 \/ 100/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "读取本人题目复盘" })).toBeNull();
});
