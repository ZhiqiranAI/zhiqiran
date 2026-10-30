import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { DataError } from "./platform/database.server";
const run = promisify(execFile);
const binaries = new Set([
  "/usr/bin/python3",
  "/usr/bin/soffice",
  "/usr/bin/pdfinfo",
  "/usr/bin/pdftoppm",
]);
export function containerCommand(
  dir: string,
  image: string,
  binary: string,
  args: string[],
  uid: number,
  gid: number,
  name: string,
) {
  if (
    !/^sha256:[a-f0-9]{64}$/.test(image) ||
    !dir.startsWith("/") ||
    dir.includes(",") ||
    !binaries.has(binary) ||
    !Number.isInteger(uid) ||
    uid <= 0 ||
    !Number.isInteger(gid) ||
    gid < 0 ||
    !/^learn-preview-[a-f0-9-]+$/.test(name)
  )
    throw new DataError("CONVERTER_NOT_CONFIGURED");
  return [
    "run",
    "--rm",
    "--pull=never",
    "--name",
    name,
    "--network=none",
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
    "--memory=768m",
    "--memory-swap=768m",
    "--pids-limit=12",
    "--cpus=1",
    "--ulimit",
    "cpu=20:20",
    "--ulimit",
    "fsize=67108864:67108864",
    "--ulimit",
    "nofile=128:128",
    "--user",
    `${uid}:${gid}`,
    "--tmpfs",
    "/tmp:rw,noexec,nosuid,size=134217728",
    "--mount",
    `type=bind,src=${dir},dst=/job`,
    "--workdir",
    "/job",
    "--env",
    "HOME=/job/home",
    "--env",
    "TMPDIR=/tmp",
    "--env",
    "LANG=C.UTF-8",
    image,
    binary,
    ...args.map((arg) => arg.replaceAll(dir, "/job")),
  ];
}
export async function runContainerNative(
  dir: string,
  binary: string,
  args: string[],
) {
  const name = "learn-preview-" + randomUUID(),
    image = process.env.LEARN_CONVERTER_IMAGE_DIGEST ?? "";
  const command = containerCommand(
    dir,
    image,
    binary,
    args,
    process.getuid?.() ?? 0,
    process.getgid?.() ?? 0,
    name,
  );
  const env = { PATH: "/usr/bin:/bin", HOME: dir, LANG: "C.UTF-8" };
  try {
    return await run("/usr/bin/docker", command, {
      env,
      cwd: dir,
      timeout: 25000,
      maxBuffer: 1024 * 1024,
      killSignal: "SIGTERM",
    });
  } finally {
    await run("/usr/bin/docker", ["rm", "--force", name], {
      env,
      timeout: 5000,
    }).catch(() => {});
  }
}
