import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
  act,
} from "@testing-library/react";
import { ComparisonTrial, type TrialSource } from "../../src/comparison-trial";
import { useState } from "react";
const source: TrialSource = {
  id: "source",
  mode: "system",
  originalPrompt: "原版",
  optimizedPrompt: "改写版",
  variables: {},
};
const envelope = (state = "succeeded", mode: "system" | "user" = "system") => ({
  run: {
    id: "comparison",
    toolId: "prompt-optimizer",
    operation: "compare",
    state,
    revision: 1,
    result: null,
    partial: state !== "succeeded",
    steps: [
      {
        step: "A",
        state: "succeeded",
        output: { text: "A <script>literal</script>" },
      },
      {
        step: "B",
        state: state === "succeeded" ? "succeeded" : "pending",
        output: state === "succeeded" ? { text: "B answer" } : null,
      },
    ],
  },
  input: {
    operation: "compare",
    sourceRunId: "source",
    testInput: mode === "user" ? "" : "case",
    variables: {},
  },
  comparison: {
    sourceRunId: "source",
    mode,
    originalPrompt: "原版",
    optimizedPrompt: "改写版",
    testInput: mode === "user" ? "" : "case",
    variables: {},
    conditions: {
      modelId: "fixture-model",
      temperature: 0.2,
      maxOutputTokens: 4096,
      engineBuild: "engine",
      adapterVersion: "adapter",
      messageAssemblyVersion: "prompt-workshop-ab-v1",
      messagesDigest: { A: "a", B: "b" },
    },
    completed: state === "succeeded",
    recordDigest: state === "succeeded" ? "record" : null,
  },
});
const ok = (data: unknown) => Response.json({ data });
function view(
  initialId?: string,
  s = source,
  ready = true,
  onAccessChanged = vi.fn(),
) {
  const onActivity = vi.fn();
  function Host() {
    const [text, setText] = useState("");
    return (
      <ComparisonTrial
        source={s}
        ready={ready}
        initialId={initialId}
        testInput={text}
        onTestInput={setText}
        csrf="csrf"
        onAccessChanged={onAccessChanged}
        onActivity={onActivity}
      />
    );
  }
  return { onActivity, onAccessChanged, ...render(<Host />) };
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});
it("F1102-UI-GATE comparison requires a compatible profile and nonblank system case with input retained locally", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const v = view(undefined, source, false);
  expect(screen.getByRole("button", { name: "A/B同条件试跑" })).toBeDisabled();
  v.unmount();
  view();
  fireEvent.click(screen.getByRole("button", { name: "A/B同条件试跑" }));
  await screen.findByText("助手指令试跑需要一个非空测试输入。");
  expect(fetch).not.toHaveBeenCalled();
});
it("F1102-UI-USER explicit empty user case and immutable owned source are the only comparison payload controls", async () => {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === "POST"
      ? ok({ id: "comparison" })
      : ok(envelope("succeeded", "user")),
  );
  vi.stubGlobal("fetch", fetch);
  view(undefined, { ...source, mode: "user" });
  fireEvent.click(screen.getByRole("button", { name: "A/B同条件试跑" }));
  await screen.findByLabelText("B改写版回答");
  const call = fetch.mock.calls.find((c) => c[1]?.method === "POST")!;
  const body = JSON.parse(String(call[1]!.body));
  expect(body.input).toEqual({
    operation: "compare",
    sourceRunId: "source",
    testInput: "",
    variables: {},
  });
  expect(Object.keys(body).sort()).toEqual([
    "idempotencyKey",
    "input",
    "operation",
  ]);
  expect(body.idempotencyKey).toBeTruthy();
  expect(call[1]!.headers).toEqual({
    "content-type": "application/json",
    "x-csrf-token": "csrf",
  });
});
it("F1102-UI-PARTIAL partial A is visible while B and full success stay absent and reconnect never posts a new request", async () => {
  const fetch = vi.fn(async (_url: string) => ok(envelope("uncertain")));
  vi.stubGlobal("fetch", fetch);
  view("comparison");
  await screen.findByLabelText("A原版回答");
  expect(screen.queryByLabelText("B改写版回答")).toBeNull();
  expect(screen.getByText(/部分成果：已成功步骤保留/)).toBeInTheDocument();
  expect(
    screen.getByText("供应商执行尚未确认，不自动重发未知步骤。"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/比较记录已持久保存/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "查询原试跑" }));
  await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThan(1));
  expect(
    fetch.mock.calls.every(
      (c) => c[0] === "/api/prompt-workshop/runs/comparison",
    ),
  ).toBe(true);
});
it("F1102-UI-COMPLETE both committed answers and frozen conditions are shown as text without a model quality verdict", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ok(envelope())),
  );
  view("comparison");
  await screen.findByLabelText("B改写版回答");
  expect(screen.getByLabelText("A原版回答")).toHaveValue(
    "A <script>literal</script>",
  );
  expect(document.querySelector("script")).toBeNull();
  expect(screen.getByText(/比较记录已持久保存/)).toBeInTheDocument();
  expect(
    screen.getByText("模型 fixture-model · temperature 0.2 · 输出上限 4096"),
  ).toBeInTheDocument();
  expect(screen.getByText(/不自动评价哪版更好/)).toBeInTheDocument();
  expect(screen.getByLabelText("同条件测试输入")).toBeDisabled();
});
it("F1102-UI-CONFIRM an ambiguous POST requires explicit confirmation of the identical key and frozen case without double-click dispatch", async () => {
  const posts: string[] = [];
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      posts.push(String(init.body));
      if (posts.length === 1) throw Error();
      return ok({ id: "comparison" });
    }
    return ok(envelope());
  });
  vi.stubGlobal("fetch", fetch);
  view();
  fireEvent.change(screen.getByLabelText("同条件测试输入"), {
    target: { value: "case" },
  });
  fireEvent.click(screen.getByRole("button", { name: "A/B同条件试跑" }));
  await screen.findByText(/提交结果未确认/);
  expect(posts).toHaveLength(1);
  expect(screen.getByLabelText("同条件测试输入")).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "确认试跑提交" }));
  await screen.findByLabelText("B改写版回答");
  expect(posts).toHaveLength(2);
  expect(posts[0]).toBe(posts[1]);
  expect(window.location.search).toContain("compare=comparison");
});
it("F1102-UI-CANCEL cancellation uses the existing protected parent endpoint and retains the original query identity", async () => {
  const fetch = vi.fn(async (url: string) =>
    url.includes("/cancel")
      ? ok({ state: "canceled" })
      : ok({
          ...envelope("running"),
          run: { ...envelope("running").run, state: "running" },
        }),
  );
  vi.stubGlobal("fetch", fetch);
  view("comparison");
  await screen.findByRole("button", { name: "取消试跑" });
  fireEvent.click(screen.getByRole("button", { name: "取消试跑" }));
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(
        (c) =>
          c[0] ===
          "/api/runs/comparison/cancel?expectedToolId=prompt-optimizer",
      ),
    ).toBe(true),
  );
  const call = fetch.mock.calls.find((c) =>
    c[0].includes("/cancel"),
  ) as unknown as [string, RequestInit];
  expect(call[1].method).toBe("POST");
  expect(call[1].headers).toEqual({ "x-csrf-token": "csrf" });
});
it("F1102-UI-ACCESS denied or stale asynchronous reads never restore private comparison content after unmount", async () => {
  let resolve!: (r: Response) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>((r) => (resolve = r))),
  );
  const v = view("comparison");
  v.unmount();
  await act(async () => resolve(ok(envelope())));
  expect(screen.queryByLabelText("A原版回答")).toBeNull();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 403 })),
  );
  const deny = vi.fn();
  view("comparison", source, true, deny);
  await waitFor(() => expect(deny).toHaveBeenCalled());
  expect(screen.queryByLabelText("A原版回答")).toBeNull();
});
it("F1102-UI-BOUNDS over-limit astral case is preserved and rejected without a network request", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  view(undefined, { ...source, mode: "user" });
  fireEvent.change(screen.getByLabelText("同条件测试输入"), {
    target: { value: "😀".repeat(8001) },
  });
  fireEvent.click(screen.getByRole("button", { name: "A/B同条件试跑" }));
  await screen.findByText("测试输入最多8,000个Unicode码点。");
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.getByLabelText("同条件测试输入")).toHaveValue(
    "😀".repeat(8001),
  );
});
it("F1102-UI-NEW-TRIAL an explicit new trial clears old results and keeps the case but never automatically reruns successful A", async () => {
  const fetch = vi.fn(async () => ok(envelope("failed")));
  vi.stubGlobal("fetch", fetch);
  view("comparison");
  await screen.findByLabelText("A原版回答");
  fireEvent.click(
    screen.getByRole("button", { name: "准备新试跑（重新执行两侧）" }),
  );
  expect(screen.queryByLabelText("A原版回答")).toBeNull();
  expect(screen.getByLabelText("同条件测试输入")).toHaveValue("case");
  expect(
    screen.getByText(/新试跑会重新执行两侧并单独计费/),
  ).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("F1102-UI-NOT-COMPARABLE mismatched frozen conditions clear answers and explicitly mark the result not comparable", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json(
        { error: { code: "COMPARISON_CONDITIONS_MISMATCH" } },
        { status: 409 },
      ),
    ),
  );
  view("comparison");
  await screen.findByText(
    "条件或消息摘要不一致，结果不可比。正文已清除，请核对原运行。",
  );
  expect(screen.queryByLabelText("A原版回答")).toBeNull();
  expect(screen.queryByText(/比较记录已持久保存/)).toBeNull();
});
