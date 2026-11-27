import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { DataError } from "./platform/database.server";
const run = promisify(execFile);
export const macOfficeBinary =
  "native/libreoffice-headless/libreoffice/LibreOfficeDev.app/Contents/MacOS/soffice";
export function converterSandboxProfile(dir: string, bundle: string, office = false) {
  const allowed = [
    "/System",
    "/usr",
    "/bin",
    "/sbin",
    "/Library/Fonts",
    bundle,
    dir,
  ]
    .map((p) => `(subpath ${JSON.stringify(p)})`)
    .join(" ");
  // The retail LibreOffice build binds a single-instance UNIX socket on startup.
  const officeIpc = office
    ? `(allow network-bind (local unix-socket (subpath ${JSON.stringify(dir)})))`
    : "";
  return `(version 1)(allow default)(deny network*)${officeIpc}(deny process-info*)(allow process-info* (target self))(deny signal)(allow signal (target self))(deny file-read-data (subpath "/Users") (subpath "/Volumes") (subpath "/private") (subpath "/tmp"))(allow file-read-data ${allowed} (subpath "/private/etc") (subpath "/private/var/db/dyld"))(deny file-write*)(allow file-write* (subpath ${JSON.stringify(dir)}) (literal "/dev/null"))`;
}
export function converterEnvironment(dir: string) {
  return {
    FONTCONFIG_FILE: path.join(dir, "fonts.conf"),
    PATH: "/usr/bin:/bin",
    HOME: path.join(dir, "home"),
    TMPDIR: dir,
    LANG: "en_US.UTF-8",
  };
}
export async function runIsolatedNative(
  dir: string,
  bundle: string,
  binary: string,
  args: string[],
  limits?: { seconds: number; rssMiB: number; processes: number },
) {
  if (process.platform !== "darwin")
    throw new DataError("CONVERTER_NOT_CONFIGURED");
  const profile = path.join(dir, "profile.sb");
  const office = binary === path.join(bundle, macOfficeBinary);
  await writeFile(profile, converterSandboxProfile(dir, bundle, office));
  return run(
    path.join(bundle, "python/bin/python3"),
    [
      path.resolve("scripts/preview-resource-exec.py"),
      ...(limits ? ["--limits", JSON.stringify(limits)] : []),
      "/usr/bin/sandbox-exec",
      "-f",
      profile,
      binary,
      ...(office ? ["-env:OSL_SOCKET_PATH=" + dir] : []),
      ...args,
    ],
    {
      cwd: dir,
      env: converterEnvironment(dir),
      timeout: 30000,
      maxBuffer: 1024 * 1024,
      killSignal: "SIGTERM",
    },
  );
}
