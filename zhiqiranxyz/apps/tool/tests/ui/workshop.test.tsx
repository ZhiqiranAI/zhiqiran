import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
  act,
} from "@testing-library/react";
import { PromptWorkshop } from "../../src/prompt-workshop";
import { textChange } from "../../src/workshop-utils";
const input = {
  operation: "optimize",
  mode: "system",
  prompt: "原始任务",
  variables: {},
};
const envelope = (
  state = "succeeded",
  text = "改写正文 <script>literal</script>",
  id = "run-workshop",
) => ({
  run: {
    id,
    toolId: "prompt-optimizer",
    state,
    revision: 1,
    operation: "optimize",
    result: null,
    partial: false,
    steps:
      state === "succeeded"
        ? [{ step: "main", state: "succeeded", output: { text } }]
        : [],
  },
  input,
});
const ok = (data: unknown) => Response.json({ data });
function view(resumeId?: string, onAccessChanged = vi.fn()) {
  return {
    onAccessChanged,
    ...render(
      <PromptWorkshop
        capability={{
          ready: true,
          maxOutputTokens: 4096,
          contextWindowTokens: 131072,
          resumeId,
        }}
        csrf="csrf"
        onAccessChanged={onAccessChanged}
      />,
    ),
  };
}
const fill = () =>
  fireEvent.change(screen.getByLabelText("原提示词"), {
    target: { value: "原始任务" },
  });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});
it("F1101-UI-STEPS original four step workflow gates AB on a compatible profile and completed source while unavailable private saves remain disabled", () => {
  render(
    <PromptWorkshop
      capability={{ ready: false }}
      csrf="csrf"
      onAccessChanged={() => {}}
    />,
  );
  expect(screen.getByText("描述任务")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "生成改写" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "A/B同条件试跑" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "保存为私有提示词" }),
  ).toBeDisabled();
  expect(
    screen.getByText("高级设置：提示词类型与变量").closest("details"),
  ).not.toHaveAttribute("open");
});
it("F1101-UI-COUNTS astral counters and field validation preserve over-limit drafts without a network call", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  view();
  fireEvent.change(screen.getByLabelText("原提示词"), {
    target: { value: "😀".repeat(20001) },
  });
  expect(screen.getByText("20,001 / 20,000 个Unicode码点")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "生成改写" }));
  expect(screen.getByRole("status")).toHaveTextContent("20,000");
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.getByLabelText("原提示词")).toHaveValue("😀".repeat(20001));
});
it("F1101-UI-RESULT valid plain text diff and clipboard contain only the committed prompt without running markup or scoring quality", async () => {
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ok(envelope())),
  );
  view("run-workshop");
  await screen.findByLabelText("改写正文");
  expect(document.querySelector("script")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "复制正文" }));
  await waitFor(() =>
    expect(writeText).toHaveBeenCalledWith("改写正文 <script>literal</script>"),
  );
  expect(screen.getByText(/文字变化不代表质量提升/)).toBeInTheDocument();
  expect(textChange("a😀c", "a🧪c")).toMatchObject({
    prefix: "a",
    removed: "😀",
    added: "🧪",
    suffix: "c",
  });
});
it("F1101-UI-ITERATE user mode and immutable completed source are carried into the next explicit request", async () => {
  const fetch = vi.fn(async (_url: string, init?: RequestInit) =>
    init?.method === "POST"
      ? ok({ id: "next-run" })
      : ok({ ...envelope(), input: { ...input, mode: "user" } }),
  );
  vi.stubGlobal("fetch", fetch);
  view("run-workshop");
  await screen.findByLabelText("改写正文");
  fireEvent.change(screen.getByLabelText("继续迭代的要求"), {
    target: { value: "更简洁" },
  });
  fireEvent.click(screen.getByRole("button", { name: "按上一版继续迭代" }));
  await waitFor(() =>
    expect(fetch.mock.calls.some((c) => c[1]?.method === "POST")).toBe(true),
  );
  const body = JSON.parse(
    String(fetch.mock.calls.find((c) => c[1]?.method === "POST")![1]!.body),
  );
  expect(body.input).toMatchObject({
    operation: "iterate",
    mode: "user",
    prompt: "原始任务",
    lastPrompt: "改写正文 <script>literal</script>",
    instruction: "更简洁",
    sourceRunId: "run-workshop",
  });
  expect(Object.keys(body).sort()).toEqual([
    "idempotencyKey",
    "input",
    "operation",
  ]);
});
it("F1101-UI-AMBIGUOUS a lost POST response requires explicit confirmation with the identical key and frozen input", async () => {
  const posts: string[] = [];
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      posts.push(String(init.body));
      if (posts.length === 1) throw Error("offline");
      return ok({ id: "accepted-run" });
    }
    return ok(envelope("queued", "", "accepted-run"));
  });
  vi.stubGlobal("fetch", fetch);
  view();
  fill();
  fireEvent.click(screen.getByRole("button", { name: "生成改写" }));
  await screen.findByText(/提交结果未确认/);
  expect(posts).toHaveLength(1);
  expect(screen.getByLabelText("原提示词")).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "确认提交" }));
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[1]).toBe(posts[0]);
  await waitFor(() => expect(window.location.search).toContain("accepted-run"));
});
it("F1101-UI-RECONNECT a disconnected read clears output and reconnect queries the original run without POST", async () => {
  let connected = false;
  const fetch = vi.fn(async () => {
    if (!connected) throw Error();
    return ok(envelope());
  });
  vi.stubGlobal("fetch", fetch);
  view("run-workshop");
  await screen.findByText(/连接中断/);
  expect(screen.queryByLabelText("改写正文")).toBeNull();
  connected = true;
  fireEvent.click(screen.getByRole("button", { name: "查询原运行" }));
  await screen.findByLabelText("改写正文");
  expect(
    fetch.mock.calls.every(
      (c: unknown[]) => c[0] === "/api/prompt-workshop/runs/run-workshop",
    ),
  ).toBe(true);
});
it("F1101-UI-TERMINALS unknown empty failed and canceled results never enable copying or implicit retries", async () => {
  const fetch = vi.fn(async () => ok(envelope("uncertain")));
  vi.stubGlobal("fetch", fetch);
  const r = view("run-workshop");
  await screen.findByText(/供应商结果尚不确定/);
  expect(screen.queryByRole("button", { name: "复制正文" })).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
  r.unmount();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ok(envelope("succeeded", " "))),
  );
  view("run-workshop");
  await screen.findByText("运行状态：已完成");
  expect(screen.queryByRole("button", { name: "复制正文" })).toBeNull();
  expect(screen.getByText(/空结果、失败或未确认/)).toBeInTheDocument();
});
it("F1101-UI-ACCESS denied access masks inputs and late responses after unmount cannot restore private content", async () => {
  let resolve!: (v: Response) => void;
  const fetch = vi.fn(() => new Promise<Response>((r) => (resolve = r)));
  vi.stubGlobal("fetch", fetch);
  const r = view("run-workshop");
  r.unmount();
  await act(async () => resolve(ok(envelope())));
  expect(screen.queryByLabelText("改写正文")).toBeNull();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 403 })),
  );
  const deny = vi.fn();
  view("run-workshop", deny);
  await waitFor(() => expect(deny).toHaveBeenCalled());
  expect(screen.queryByLabelText("改写正文")).toBeNull();
});
it("F1101-UI-CANCEL cancel uses the existing protected run endpoint and then queries without repeating creation", async () => {
  const fetch = vi.fn(async (url: string) =>
    url.includes("/cancel")
      ? ok({ state: "canceled" })
      : ok(envelope("queued")),
  );
  vi.stubGlobal("fetch", fetch);
  view("run-workshop");
  await screen.findByRole("button", { name: "取消运行" });
  fireEvent.click(screen.getByRole("button", { name: "取消运行" }));
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(
        (c) =>
          c[0] ===
          "/api/runs/run-workshop/cancel?expectedToolId=prompt-optimizer",
      ),
    ).toBe(true),
  );
  const call = fetch.mock.calls.find((c) =>
    c[0].includes("/cancel"),
  ) as unknown as [string, RequestInit];
  expect(call[1].method).toBe("POST");
  expect(call[1].headers).toEqual({ "x-csrf-token": "csrf" });
});
it("F1101-UI-RECOVERY quota failures retain editable input and clipboard refusal provides a manual copy path", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ error: { code: "SUCCESS_QUOTA" } }, { status: 409 }),
    ),
  );
  view();
  fill();
  fireEvent.click(screen.getByRole("button", { name: "生成改写" }));
  await screen.findByText(/今日成功次数/);
  expect(screen.getByLabelText("原提示词")).toHaveValue("原始任务");
  expect(screen.getByLabelText("原提示词")).not.toBeDisabled();
  cleanup();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ok(envelope())),
  );
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: vi.fn(async () => {
        throw Error();
      }),
    },
  });
  view("run-workshop");
  await screen.findByLabelText("改写正文");
  fireEvent.click(screen.getByRole("button", { name: "复制正文" }));
  await screen.findByText(/请在正文框中选择并复制/);
});
it("F1101-UI-FROZEN completed run inputs remain fixed until an explicit new task while iteration requirements stay editable", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ok(envelope())),
  );
  view("run-workshop");
  await screen.findByLabelText("改写正文");
  expect(screen.getByLabelText("原提示词")).toBeDisabled();
  expect(screen.getByLabelText("一次任务（用户提示词）")).toBeDisabled();
  expect(screen.getByLabelText("继续迭代的要求")).not.toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "保留输入，开始新任务" }));
  expect(screen.getByLabelText("原提示词")).not.toBeDisabled();
  expect(screen.getByLabelText("原提示词")).toHaveValue("原始任务");
  expect(screen.queryByLabelText("改写正文")).toBeNull();
  expect(window.location.search).toBe("");
});
