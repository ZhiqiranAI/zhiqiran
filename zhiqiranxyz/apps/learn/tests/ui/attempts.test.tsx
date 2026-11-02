import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { PersonalAttempts } from "../../src/personal-attempts";
import {
  EMPTY_ASSISTANCE,
  type AttemptView,
} from "../../../../packages/core/src/courses/attempts";
const id = "ec136140-131e-43f0-88e5-59a12ec22a26";
const snapshot = {
  goal: { id: "g1", objective: "本人目标", revision: 1 },
  task: {
    id: "t1",
    title: "固定任务",
    kind: "submission" as const,
    criterion: "提交原件",
  },
  instructions: "原任务",
  requirements: "本人作品",
  rubric: "原标准",
  allowedAssistance: "可用工具须声明",
  graphFingerprint: "a".repeat(64),
  materialDigests: [{ id: "input", digest: "digest" }],
};
const a: AttemptView = {
  id,
  goalId: "g1",
  subjectId: "s1",
  enrollmentId: "e1",
  taskId: "t1",
  revision: 1,
  state: "draft",
  snapshot,
  snapshotRestricted: false,
  canWrite: true,
  text: "已保存原始文本",
  links: [],
  assistance: { ...EMPTY_ASSISTANCE, toolsUsed: "无", elapsedMinutes: 1 },
  files: [],
  createdAt: "2026-11-02",
  submittedAt: null,
  evidenceDigest: null,
  decision: "not_submitted",
};
const initial = {
  userId: "u1",
  csrfToken: "csrf",
  goals: [{ id: "g1", objective: "本人目标" }] as never,
  attempts: [
    { id, goalId: "g1", taskId: "t1", state: "draft", createdAt: "2026-11-02" },
  ],
};
const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), {
    status,
    headers: { "content-type": "application/json" },
  });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});
async function mount(
  next: Partial<AttemptView> = {},
  post?: () => Promise<Response>,
) {
  history.replaceState(null, "", "/workspace/attempts?attemptId=" + id);
  vi.stubGlobal("crypto", webcrypto);
  const mock = vi.fn(async (_url: string, opts?: RequestInit) =>
    opts?.method === "POST"
      ? post
        ? post()
        : response({ attemptId: id, revision: 2, state: "draft" })
      : response({ ...a, ...next, userId: "u1" }),
  );
  vi.stubGlobal("fetch", mock);
  render(<PersonalAttempts initial={initial} />);
  await screen.findByDisplayValue("已保存原始文本");
  return mock;
}
it("L20301-UI-SNAPSHOT frozen task and original source display separately from submitted or passing decisions", async () => {
  await mount();
  expect(screen.getByLabelText("尝试条件快照")).toHaveTextContent("原标准");
  expect(screen.getByText("判定状态：尚未提交")).toBeVisible();
  expect(screen.getByLabelText("实际使用了AI")).not.toBeChecked();
  expect(
    screen.getByRole("button", { name: "提交当前原始成果" }),
  ).toBeDisabled();
});
it("L20301-UI-SAVE explicit draft save retains exact original and self reported assistance with CSRF", async () => {
  const mock = await mount();
  fireEvent.change(screen.getByLabelText("原始成果文本"), {
    target: { value: "本人\n<script>原文</script>" },
  });
  fireEvent.click(screen.getByLabelText("实际使用了AI"));
  fireEvent.change(screen.getByLabelText("他人及AI帮助说明"), {
    target: { value: "仅辅助结构" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存原始成果草稿" }));
  await screen.findByText("原始成果草稿已保存。");
  const call = mock.mock.calls.find(([, o]) => o?.method === "POST")!,
    p = JSON.parse(call[1]!.body as string);
  expect(p.text).toBe("本人\n<script>原文</script>");
  expect(p.assistance.aiUsed).toBe(true);
  expect((call[1]!.headers as Record<string, string>)["X-CSRF-Token"]).toBe(
    "csrf",
  );
  expect(p.result).toBeUndefined();
});
it("L20301-UI-CONFLICT rejected or unknown save preserves typed original and retries only identical explicit request", async () => {
  let fail = true;
  const mock = await mount({}, async () =>
    fail
      ? response({ code: "UNCONFIRMED" }, 503)
      : response({ attemptId: id, revision: 2, state: "draft" }),
  );
  fireEvent.change(screen.getByLabelText("原始成果文本"), {
    target: { value: "不能被覆盖的本页原文" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存原始成果草稿" }));
  await screen.findByRole("button", { name: "查询后确认并重试同一请求" });
  expect(screen.getByLabelText("原始成果文本")).toHaveValue(
    "不能被覆盖的本页原文",
  );
  expect(mock.mock.calls.filter(([, o]) => o?.method === "POST")).toHaveLength(
    1,
  );
  fail = false;
  fireEvent.click(
    screen.getByRole("button", { name: "查询后确认并重试同一请求" }),
  );
  await screen.findByText("已确认同一请求的服务器结果。");
  const posts = mock.mock.calls.filter(([, o]) => o?.method === "POST");
  expect(posts[0][1]?.body).toBe(posts[1][1]?.body);
});
it("L20301-UI-IMMUTABLE submitted mentor evidence remains read only and cannot masquerade as mentor approval", async () => {
  await mount({
    state: "submitted",
    canWrite: false,
    decision: "pending_mentor",
  });
  expect(screen.getByLabelText("原始成果文本")).toBeDisabled();
  expect(
    screen.getByText("判定状态：已提交，导师确认尚待后续功能"),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "保存原始成果草稿" }),
  ).toBeDisabled();
});
it("L20301-UI-RESTRICT old course snapshot is masked while own saved original remains visible", async () => {
  await mount({ snapshot: null, snapshotRestricted: true, canWrite: false });
  expect(screen.queryByText("原标准")).not.toBeInTheDocument();
  expect(screen.getByLabelText("原始成果文本")).toHaveValue("已保存原始文本");
  expect(
    screen.getByRole("button", { name: "提交当前原始成果" }),
  ).toBeDisabled();
});
it("L20301-UI-AUTH expired identity masks original immediately and stale in flight responses cannot repopulate it", async () => {
  await mount({}, async () => response({}, 401));
  fireEvent.change(screen.getByLabelText("原始成果文本"), {
    target: { value: "私有未存文本" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存原始成果草稿" }));
  await waitFor(() =>
    expect(screen.queryByLabelText("原始成果文本")).not.toBeInTheDocument(),
  );
  expect(screen.getByRole("alert")).toHaveTextContent("内容已遮蔽");
});
it("L20301-UI-KNOWN a definitive rejected save releases its request while retaining editable original for correction", async () => {
  await mount({}, async () => response({}, 409));
  fireEvent.change(screen.getByLabelText("原始成果文本"), {
    target: { value: "冲突原文保留" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存原始成果草稿" }));
  await screen.findByText(/记录或条件已变化/);
  expect(screen.getByLabelText("原始成果文本")).toHaveValue("冲突原文保留");
  expect(screen.getByLabelText("原始成果文本")).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "查询后确认并重试同一请求" }),
  ).not.toBeInTheDocument();
});
it("L20301-UI-PERSONAL independent practice requires manual frozen conditions and never asks for a fabricated course enrollment", async () => {
  history.replaceState(null, "", "/workspace/attempts");
  vi.stubGlobal("crypto", webcrypto);
  const mock = vi.fn(async (_url: string, opts?: RequestInit) =>
    opts?.method === "POST"
      ? response({ attemptId: id, revision: 1, state: "draft" })
      : response({
          ...a,
          enrollmentId: null,
          subjectId: null,
          taskId: null,
          userId: "u1",
        }),
  );
  vi.stubGlobal("fetch", mock);
  render(<PersonalAttempts initial={initial} />);
  fireEvent.change(screen.getByLabelText("关联本人目标"), {
    target: { value: "g1" },
  });
  for (const label of [
    "个人实践说明",
    "个人预期成果",
    "个人检查标准",
    "个人允许辅助",
  ])
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: "本人填写 " + label },
    });
  fireEvent.click(
    screen.getByRole("button", { name: "固定本人条件并开始个人实践" }),
  );
  await screen.findByText(/本人个人实践条件已固定/);
  const p = JSON.parse(
    mock.mock.calls.find(([, o]) => o?.method === "POST")![1]!.body as string,
  );
  expect(p.action).toBe("create_personal");
  expect(p.enrollmentId).toBeUndefined();
  expect(p.rubric).toBe("本人填写 个人检查标准");
});
