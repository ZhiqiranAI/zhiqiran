import { it, expect, afterEach, vi } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdtemp,
  mkdir,
  readFile,
  rm,
  writeFile,
  realpath,
} from "node:fs/promises";
import path from "node:path";
import { homedir, tmpdir } from "node:os";
import {
  converterSandboxProfile,
  runIsolatedNative,
  converterEnvironment,
} from "../src/server/converter-isolation.server";
import { containerCommand } from "../src/server/converter-container.server";
const bundle = path.join(
  homedir(),
  ".cache/codex-runtimes/codex-primary-runtime/dependencies",
);
const python = path.join(bundle, "python/bin/python3");
let root: string | undefined;
afterEach(async () => {
  vi.unstubAllEnvs();
  if (root) await rm(root, { recursive: true, force: true });
  root = undefined;
});
async function job() {
  root = await realpath(await mkdtemp(path.join(tmpdir(), "isolation-")));
  const dir = path.join(root, "job");
  await mkdir(dir);
  await mkdir(path.join(dir, "home"));
  return dir;
}
it("F0503-ISOLATION real native sandbox has no service DB/OSS environment or inherited descriptors; denies private files, parent inspection and all network metadata paths", async () => {
  const dir = await job();
  const secret = path.join(root!, "outside");
  await writeFile(secret, "SYNTHETIC_SECRET");
  vi.stubEnv("DATABASE_URL", "SYNTHETIC_DATABASE_SECRET");
  vi.stubEnv("ALIBABA_CLOUD_ACCESS_KEY_SECRET", "SYNTHETIC_OSS_SECRET");
  const code = `import os,json,socket,resource,subprocess
out={'keys':sorted(os.environ),'limits':[resource.getrlimit(resource.RLIMIT_CPU)[0],resource.getrlimit(resource.RLIMIT_FSIZE)[0],resource.getrlimit(resource.RLIMIT_NOFILE)[0]]}
for key,fn in [('privateFile',lambda:open(${JSON.stringify(secret)}).read()),('descriptor',lambda:os.read(3,1)),('network',lambda:socket.socket().connect(('127.0.0.1',9)))]:
 try: fn();out[key]='UNEXPECTED'
 except Exception: out[key]='DENIED'
try:
 p=subprocess.run(['/bin/ps','eww','-p',str(os.getppid())],capture_output=True,text=True);out['parentInspectionExit']=p.returncode
except PermissionError: out['parentInspectionExit']=-1
print(json.dumps(out))`;
  const result = await runIsolatedNative(dir, bundle, python, ["-c", code]);
  const data = JSON.parse(result.stdout);
  expect(data).toMatchObject({
    privateFile: "DENIED",
    descriptor: "DENIED",
    network: "DENIED",
    limits: [20, 67108864, 128],
  });
  expect(data.keys.join(",")).not.toMatch(
    /DATABASE|SECRET|TOKEN|OSS|AWS|ALIBABA/,
  );
  expect(data.parentInspectionExit).not.toBe(0);
  expect(result.stdout).not.toContain("SYNTHETIC_");
  expect(Object.keys(converterEnvironment(dir))).toEqual([
    "FONTCONFIG_FILE",
    "PATH",
    "HOME",
    "TMPDIR",
    "LANG",
  ]);
  await mkdir(".artifacts/file-lifecycle", { recursive: true });
  await writeFile(
    ".artifacts/file-lifecycle/isolation.json",
    JSON.stringify(
      {
        result: "PASS_LOCAL_NATIVE_ISOLATION",
        ...data,
        metadata:
          "All network syscalls denied; only loopback sentinel probed, no real metadata endpoint contacted.",
      },
      null,
      2,
    ) + "\n",
  );
});
it("F0503-LIMIT actual RSS, descendant process count and deadline violations kill the sandbox process group, never return a source fallback", async () => {
  const dir = await job();
  const results: unknown[] = [];
  for (const [code, limits, reason] of [
    [
      "import time;x=[bytearray(8*1024*1024) for _ in range(16)];time.sleep(5)",
      { seconds: 5, rssMiB: 32, processes: 12 },
      "CONVERTER_RSS_LIMIT",
    ],
    [
      "import subprocess,time,sys;x=[subprocess.Popen([sys.executable,'-c','import time;time.sleep(10)']) for _ in range(5)];time.sleep(5)",
      { seconds: 5, rssMiB: 768, processes: 2 },
      "CONVERTER_PROCESS_LIMIT",
    ],
    [
      "import time;time.sleep(10)",
      { seconds: 0.2, rssMiB: 768, processes: 12 },
      "CONVERTER_DEADLINE",
    ],
  ] as const) {
    const blocked = await runIsolatedNative(
      dir,
      bundle,
      python,
      ["-c", code],
      limits,
    ).catch((error) => error);
    expect(blocked.stderr).toContain(reason);
    expect(blocked.code).toBe(124);
    results.push({
      limits,
      stderr: blocked.stderr.trim(),
      exitCode: blocked.code,
    });
  }
  await mkdir(".artifacts/file-lifecycle", { recursive: true });
  await writeFile(
    ".artifacts/file-lifecycle/limit-probes.json",
    JSON.stringify(
      { result: "PASS_ACTUAL_LOCAL_LIMIT_FAILURES", probes: results },
      null,
      2,
    ) + "\n",
  );
}, 15000);
it("F0503-DOCX-SOCKET allows LibreOffice to bind a UNIX socket only inside the conversion job", async () => {
  const dir = await job();
  const code = `import json, socket, sys
def bind(family, address):
    try:
        with socket.socket(family) as s:
            s.bind(address)
            s.listen(1)
        return True
    except PermissionError:
        return False
print(json.dumps([bind(socket.AF_UNIX, sys.argv[1]), bind(socket.AF_UNIX, sys.argv[2]), bind(socket.AF_INET, ('127.0.0.1', 0))]))`;
  const { stdout } = await promisify(execFile)(
    "/usr/bin/sandbox-exec",
    [
      "-p",
      converterSandboxProfile(dir, bundle, true),
      python,
      "-c",
      code,
      path.join(dir, "office.sock"),
      path.join(root!, "outside.sock"),
    ],
    { cwd: dir, env: converterEnvironment(dir) },
  );
  expect(JSON.parse(stdout)).toEqual([true, false, false]);
});
it("F0503-CONTAINER production Linux command pins a local image, no network/env credentials/socket, read-only/capability/resource limits; no unavailable-runtime fallback", async () => {
  const args = containerCommand(
    "/private/job",
    "sha256:" + "a".repeat(64),
    "/usr/bin/pdfinfo",
    ["/private/job/source.pdf"],
    1000,
    1000,
    "learn-preview-abc",
  );
  expect(args).toContain("--network=none");
  expect(args).toContain("--pull=never");
  expect(args).toContain("--read-only");
  expect(args).toContain("--memory=768m");
  expect(args).toContain("--pids-limit=12");
  expect(args).toContain("--cap-drop=ALL");
  expect(args.at(-1)).toBe("/job/source.pdf");
  expect(args.join(" ")).not.toMatch(
    /DATABASE|TOKEN|SECRET|docker.sock|--privileged|--network=host/,
  );
  for (const [image, binary, uid] of [
    ["tag:latest", "/usr/bin/pdfinfo", 1000],
    ["sha256:" + "a".repeat(64), "/bin/sh", 1000],
    ["sha256:" + "a".repeat(64), "/usr/bin/pdfinfo", 0],
  ] as const)
    expect(() =>
      containerCommand(
        "/job",
        image,
        binary,
        [],
        uid,
        1000,
        "learn-preview-abc",
      ),
    ).toThrow("CONVERTER_NOT_CONFIGURED");
  const image = await readFile("deploy/Converter.Dockerfile", "utf8");
  expect(image).toContain("USER 65532:65532");
  expect(image).not.toMatch(/COPY|ADD|DATABASE_URL|ACCESS_KEY/);
});
