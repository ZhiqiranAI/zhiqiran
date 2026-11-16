import { it, expect } from "vitest";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { loadPromptCore, engineBuild } from "../src/server/engine-build.server";
import {
  assertEngineNode,
  verifyArtifact,
} from "../../../packages/prompt-optimizer-adapter/src/core.server.mjs";
const adapter = path.resolve("../../packages/prompt-optimizer-adapter");
const vendor = path.resolve("../../vendor/prompt-optimizer");
const read = (p: string) => readFileSync(p, "utf8");
const hash = (b: Uint8Array | string) =>
  createHash("sha256").update(b).digest("hex");
const lock = JSON.parse(read(path.join(vendor, "source-lock.json")));
const policy = await import(
  new URL("../scripts/stage-policy.mjs", import.meta.url).href
);

it("F1001-HISTORY complete offline bundle restores the pinned upstream history and core tree", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "xyz-core-history-"));
  try {
    const git = (args: string[]) => {
      const r = spawnSync("git", args, {
        cwd: dir,
        encoding: "utf8",
        env: {
          PATH: process.env.PATH,
          GIT_CONFIG_NOSYSTEM: "1",
          GIT_CONFIG_GLOBAL: "/dev/null",
        },
      });
      expect(r.status, r.stderr).toBe(0);
      return r.stdout.trim();
    };
    expect(hash(readFileSync(path.join(vendor, "upstream.bundle")))).toBe(
      lock.bundleSha256,
    );
    git([
      "clone",
      "--mirror",
      path.join(vendor, "upstream.bundle"),
      "mirror.git",
    ]);
    git(["--git-dir=mirror.git", "fsck", "--full"]);
    expect(
      git(["--git-dir=mirror.git", "rev-list", "--count", lock.upstreamSha]),
    ).toBe("1022");
    expect(
      git([
        "--git-dir=mirror.git",
        "rev-parse",
        lock.upstreamSha + ":packages/core",
      ]),
    ).toBe(lock.coreTree);
    expect(
      git([
        "--git-dir=mirror.git",
        "show",
        lock.upstreamSha + ":pnpm-lock.yaml",
      ]) + "\n",
    ).toBe(read(path.join(vendor, "upstream-pnpm-lock.yaml")));
    expect(
      git([
        "--git-dir=mirror.git",
        "show",
        lock.upstreamSha + ":package.json",
      ]) + "\n",
    ).toBe(read(path.join(vendor, "upstream-package.json")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);

it("F1001-PATCHES exact ordered patches restore the server entry without changing upstream core implementation or lock", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "xyz-core-patches-"));
  const git = (args: string[]) => {
    const r = spawnSync("git", args, {
      cwd: dir,
      encoding: "utf8",
      env: { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: "/dev/null" },
    });
    expect(r.status, r.stderr).toBe(0);
    return r.stdout.trim();
  };
  try {
    git(["clone", "--no-checkout", path.join(vendor, "upstream.bundle"), "."]);
    git(["checkout", "--detach", lock.upstreamSha]);
    for (const patch of lock.patches) {
      expect(hash(readFileSync(path.join(vendor, patch.file)))).toBe(
        patch.sha256,
      );
      git(["apply", path.join(vendor, patch.file)]);
    }
    expect(git(["diff", "--name-only"])).toBe("pnpm-workspace.yaml");
    expect(git(["ls-files", "--others", "--exclude-standard"])).toBe(
      "packages/core/src/server.ts",
    );
    expect(
      hash(readFileSync(path.join(dir, "packages/core/src/server.ts"))),
    ).toBe(lock.serverEntrySha256);
    expect(hash(readFileSync(path.join(dir, "pnpm-lock.yaml")))).toBe(
      lock.lockSha256,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);

it("F1001-NODE tool build and runtime pin 24.22.1 while learn and shared package inputs retain their prior declarations", async () => {
  const runtime = await import(
    new URL("../scripts/runtime-policy.mjs", import.meta.url).href
  );
  for (const version of ["22.12.0", "24.12.0", "24.22.0", "25.0.0"]) {
    expect(() => runtime.assertToolNode(version)).toThrow(
      "TOOL_NODE_VERSION_MISMATCH",
    );
    expect(() => assertEngineNode(version)).toThrow(
      "ENGINE_NODE_VERSION_MISMATCH",
    );
  }
  expect(() => runtime.assertToolNode("24.22.1")).not.toThrow();
  expect(lock.upstreamNode).toBe("^24.22.1");
  expect(JSON.parse(read("package.json")).engines.node).toBe("24.22.1");
  expect(JSON.parse(read("../learn/package.json")).engines.node).toBe(
    ">=22.12.0",
  );
  expect(
    read("deploy/Dockerfile").match(/^FROM \$\{TOOL_NODE_BASE\}/gm),
  ).toHaveLength(2);
  expect(read("deploy/Dockerfile")).toContain('process.versions.node !== "24.22.1"');
  const baseline = JSON.parse(
    read(path.join(vendor, "compatibility-baseline.json")),
  );
  // The compatibility baseline belongs to the frozen F10-01 source.
  // Later learning tasks may add scripts without changing the Node declaration.
  const f1001Source = "bf1041a26845c181bb536f1cdcb49264d90494e0";
  for (const item of baseline.unchangedInputs) {
    const original = spawnSync("git", ["show", f1001Source + ":zhiqiranxyz/" + item.file]);
    expect(original.status, item.file).toBe(0);
    expect(hash(original.stdout), item.file).toBe(item.sha256);
  }
});

it("F1001-INTEGRITY compressed artifact, expanded code and third-party notices reject tampering", () => {
  const bytes = readFileSync(path.join(adapter, "releases/core.cjs.gz"));
  expect(verifyArtifact(bytes).length).toBeGreaterThan(1000);
  const bad = Buffer.from(bytes);
  bad[bad.length - 1] ^= 1;
  expect(() => verifyArtifact(bad)).toThrow("ENGINE_ARTIFACT_DIGEST_MISMATCH");
  expect(() =>
    verifyArtifact(bytes, { ...engineBuild, contentSha256: "0".repeat(64) }),
  ).toThrow("ENGINE_CONTENT_DIGEST_MISMATCH");
  expect(
    hash(readFileSync(path.join(adapter, "releases/THIRD_PARTY_NOTICES.json"))),
  ).toBe(engineBuild.noticesSha256);
  const notices = JSON.parse(
    read(path.join(adapter, "releases/THIRD_PARTY_NOTICES.json")),
  );
  expect(notices.map((n: { name: string }) => n.name)).toEqual([
    "@prompt-optimizer/core",
    "mustache",
    "zod",
  ]);
  for (const notice of notices) expect(notice.text.length).toBeGreaterThan(500);
  expect(lock.authorization.status).toBe(
    "USER_CONFIRMED_CURRENT_AND_FUTURE_CLOSED_SOURCE_REUSE",
  );
});

it("F1001-LOAD frozen server core loads real PromptService and templates with independent storage and no provider invocation", async () => {
  const core = loadPromptCore();
  expect(Object.keys(core).sort()).toEqual(engineBuild.exports);
  const a = new core.MemoryStorageProvider(),
    b = new core.MemoryStorageProvider();
  await a.setItem("same", "A");
  await b.setItem("same", "B");
  expect(await a.getItem("same")).toBe("A");
  expect(await b.getItem("same")).toBe("B");
  expect(
    core.TemplateProcessor.processTemplate(
      { id: "fixed", content: "system" } as Parameters<
        typeof core.TemplateProcessor.processTemplate
      >[0],
      { originalPrompt: "literal {{x}}" },
    ),
  ).toEqual([
    { role: "system", content: "system" },
    { role: "user", content: "literal {{x}}" },
  ]);
  expect(Object.keys(core.ALL_TEMPLATES).length).toBeGreaterThan(5);
  expect(
    () =>
      new core.PromptService(
        undefined as never,
        undefined as never,
        undefined as never,
        undefined as never,
      ),
  ).toThrow("Model manager not initialized");
});

it("F1001-ENV server entry avoids model env discovery and rejects browser access before returning a loaded module", () => {
  const script = `
    import assert from 'node:assert/strict';
    import {loadCore} from ${JSON.stringify(new URL("../../../packages/prompt-optimizer-adapter/src/core.server.mjs", import.meta.url).href)};
    const old=process.env;
    process.env=new Proxy(old,{ownKeys(){throw Error('ENV_ENUMERATED')},get(t,k){if(/(?:API_KEY|SECRET|DATABASE|AWS_|VITE_)/.test(String(k)))throw Error('CREDENTIAL_READ');return Reflect.get(t,k)}});
    let core;try{core=loadCore()}finally{process.env=old}
    assert.equal(typeof core.PromptService,'function');
    globalThis.window={};assert.throws(()=>loadCore(),/ENGINE_SERVER_ONLY/);delete globalThis.window;
    console.log('PASS_NO_ENV_DISCOVERY');`;
  const r = spawnSync(
    process.execPath,
    [
      "--import",
      path.resolve("scripts/fixture-guard.mjs"),
      "--input-type=module",
      "--eval",
      script,
    ],
    { env: { PATH: process.env.PATH }, encoding: "utf8" },
  );
  expect(r.status, r.stderr).toBe(0);
  expect(r.stdout.trim()).toBe("PASS_NO_ENV_DISCOVERY");
});

it("F1001-INPUTS changed source bytes are refused and build children inherit no credentials or external transport", async () => {
  const common = await import(
    new URL(
      "../../../packages/prompt-optimizer-adapter/scripts/common.mjs",
      import.meta.url,
    ).href
  );
  const dir = mkdtempSync(path.join(tmpdir(), "xyz-core-digest-"));
  try {
    const f = path.join(dir, "input");
    writeFileSync(f, "one");
    common.verifyFile(f, hash("one"));
    writeFileSync(f, "two");
    expect(() => common.verifyFile(f, hash("one"))).toThrow(
      "ENGINE_INPUT_DIGEST_MISMATCH",
    );
    const env = common.cleanEnv(true);
    expect(Object.keys(env).join()).not.toMatch(
      /API_KEY|SECRET|DATABASE|AWS_|HOME/,
    );
    const r = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "--eval",
        `import net from 'node:net';try{net.connect({host:'198.51.100.1',port:443});process.exit(1)}catch(e){console.log(e.message)}`,
      ],
      { env, encoding: "utf8" },
    );
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("TOOL_FIXTURE_NETWORK_DENIED");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("F1001-ADMISSION implemented F10 slices require source-bound F09 evidence while incomplete package IDs stay closed", () => {
  expect(policy.parseArguments(["F", "--task", "L2-F10-01"]).mode).toBe(
    "fixture",
  );
  expect(policy.selectedSubtasks("L2-F09")).toHaveLength(3);
  for (const task of ["L2-F11-04", "L2-F10-04"])
    expect(() => policy.parseArguments(["F", "--task", task])).toThrow();
  const registry = JSON.parse(read("acceptance/prerequisites.json"));
  const predecessor = (f: string) => readFileSync(path.resolve("../..", f));
  expect(
    policy.assertPrerequisites(registry, predecessor, () => true, "L2-F10-01"),
  ).toEqual(["L1-G-F", "L2-F09"]);
  expect(() =>
    policy.assertPrerequisites(
      {
        items: registry.items.filter(
          (x: { task: string }) => x.task !== "L2-F09",
        ),
      },
      predecessor,
      () => true,
      "L2-F10-01",
    ),
  ).toThrow("MISSING_PREDECESSOR");
  const copy = structuredClone(registry),
    p = copy.items.find((x: { task: string }) => x.task === "L2-F09");
  const broken = JSON.parse(predecessor(p.file).toString());
  broken.packageComplete = false;
  const bytes = Buffer.from(JSON.stringify(broken));
  p.sha256 = hash(bytes);
  expect(() =>
    policy.assertPrerequisites(
      copy,
      (f: string) => (f === p.file ? bytes : predecessor(f)),
      () => true,
      "L2-F10-01",
    ),
  ).toThrow("PREDECESSOR_NOT_ACCEPTED");
});
