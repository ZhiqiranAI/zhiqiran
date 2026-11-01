import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { PromptLibrary, PromptSaveForm } from "../../src/prompt-library";
import { PromptWorkshop } from "../../src/prompt-workshop";
const ref = {
  kind: "prompt-version" as const,
  assetId: "asset-one",
  versionId: "version-one",
  resourceRevision: 1,
  contentDigest: "a".repeat(64),
};
const asset = {
  id: "asset-one",
  name: "已存资产",
  tags: [],
  revision: 1,
  resourceRevision: 1,
  currentVersionId: "version-one",
  versions: [{ id: "version-one", ordinal: 1, accessible: true }],
  selected: {
    id: "version-one",
    parentId: null,
    ordinal: 1,
    mode: "system" as const,
    text: "私有{{x}}",
    variables: { x: "literal" },
    reference: ref,
    origin: { type: "manual" as const },
  },
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});
it("F1103-UI-SAVE save before optimization or AB uses only the private asset API and links confirmed immutable version", async () => {
  const fetch = vi.fn(async (_url: string, _opts: RequestInit) =>
    Response.json({ data: { id: "asset-one", versionId: "version-one" } }),
  );
  vi.stubGlobal("fetch", fetch);
  render(
    <PromptWorkshop
      capability={{ ready: false, assetsReady: true }}
      csrf="csrf"
      onAccessChanged={() => {}}
    />,
  );
  fireEvent.change(screen.getByLabelText("原提示词"), {
    target: { value: "私有正文" },
  });
  fireEvent.change(screen.getByLabelText("提示词名称"), {
    target: { value: "我的资产" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存为私有提示词" }));
  await screen.findByText("打开已保存版本");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe(
    "/api/prompts?expectedToolId=prompt-optimizer",
  );
  expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toMatchObject({
    text: "私有正文",
    name: "我的资产",
  });
});
it("F1103-UI-CONFIRM ambiguous save confirmation reuses the identical payload and idempotency key", async () => {
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(
      Response.json({ data: { id: "asset-one", versionId: "version-one" } }),
    );
  vi.stubGlobal("fetch", fetch);
  render(
    <PromptSaveForm
      value={{ mode: "user", text: "body", variables: {} }}
      csrf="csrf"
      onAccessChanged={() => {}}
    />,
  );
  fireEvent.change(screen.getByLabelText("提示词名称"), {
    target: { value: "asset" },
  });
  fireEvent.click(screen.getByRole("button", { name: "保存为私有提示词" }));
  await screen.findByRole("status");
  fireEvent.click(screen.getByRole("button", { name: "确认保存" }));
  await screen.findByText("打开已保存版本");
  expect(fetch.mock.calls[0][1].body).toBe(fetch.mock.calls[1][1].body);
});
it("F1103-UI-CONFLICT revision conflict preserves private draft; refresh keeps it and explicit retry branches from selected version", async () => {
  let post = 0;
  const fetch = vi.fn(async (_url, opts) => {
    if (opts.method === "POST") {
      post++;
      return post === 1
        ? Response.json(
            { error: { code: "ASSET_REVISION_CONFLICT" } },
            { status: 409 },
          )
        : Response.json({ data: { versionId: "version-two" } });
    }
    return Response.json({ data: { ...asset, revision: post ? 2 : 1 } });
  });
  vi.stubGlobal("fetch", fetch);
  render(
    <PromptLibrary id="asset-one" csrf="csrf" onAccessChanged={() => {}} />,
  );
  await screen.findByDisplayValue(asset.selected.text);
  fireEvent.change(screen.getByLabelText("版本草稿"), {
    target: { value: "保留的冲突草稿" },
  });
  fireEvent.click(screen.getByRole("button", { name: "从所选版本创建新版本" }));
  await screen.findByText(/版本冲突/);
  expect(screen.getByLabelText("版本草稿")).toHaveValue("保留的冲突草稿");
  fireEvent.click(screen.getByText("刷新版本，保留草稿"));
  await waitFor(() =>
    expect(screen.getByText(/内容修订 2/)).toBeInTheDocument(),
  );
  expect(screen.getByLabelText("版本草稿")).toHaveValue("保留的冲突草稿");
  fireEvent.click(screen.getByRole("button", { name: "从所选版本创建新版本" }));
  await waitFor(() => expect(post).toBe(2));
  const posts = fetch.mock.calls.filter((x) => x[1].method === "POST");
  expect(JSON.parse(posts[1][1].body)).toMatchObject({
    baseRevision: 2,
    baseVersionId: "version-one",
    text: "保留的冲突草稿",
  });
});
it("F1103-UI-REVOKE a current permission denial clears private asset content and calls the outer mask", async () => {
  const deny = vi.fn(),
    fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: asset }))
      .mockResolvedValueOnce(
        Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 }),
      );
  vi.stubGlobal("fetch", fetch);
  render(<PromptLibrary id="asset-one" csrf="csrf" onAccessChanged={deny} />);
  await screen.findByDisplayValue(asset.selected.text);
  fireEvent.click(screen.getByText("刷新版本，保留草稿"));
  await waitFor(() => expect(deny).toHaveBeenCalledOnce());
  expect(screen.queryByLabelText("版本草稿")).toBeNull();
});
