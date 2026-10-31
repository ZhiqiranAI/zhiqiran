// Offline reuse of the repository's exact installed framework. A clean install
// uses this app's pnpm-lock.yaml with --ignore-workspace --frozen-lockfile.
import {
  readFileSync,
  mkdirSync,
  symlinkSync,
  lstatSync,
  readlinkSync,
  realpathSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const app = fileURLToPath(new URL("../", import.meta.url)),
  source = fileURLToPath(new URL("../../learn/node_modules", import.meta.url)),
  manifest = JSON.parse(readFileSync(path.join(app, "package.json")));
for (const [name, version] of Object.entries({
  ...manifest.dependencies,
  ...manifest.devDependencies,
})) {
  let target;
  if (name === "@zhiqiranxyz/tool-contracts")
    target = fileURLToPath(
      new URL("../../../packages/tool-contracts", import.meta.url),
    );
  else {
    const file = path.join(
        realpathSync(path.join(source, name)),
        "package.json",
      ),
      p = JSON.parse(readFileSync(file));
    const expected = version.startsWith("npm:")
      ? version.slice(version.lastIndexOf("@") + 1)
      : version;
    if (p.version !== expected)
      throw Error("TOOLCHAIN_VERSION_MISMATCH:" + name);
    target = path.dirname(file);
  }
  const link = path.join(app, "node_modules", name);
  mkdirSync(path.dirname(link), { recursive: true });
  try {
    const st = lstatSync(link);
    if (
      !st.isSymbolicLink() ||
      path.resolve(path.dirname(link), readlinkSync(link)) !== target
    )
      throw Error("EXISTING_DEPENDENCY_DIFFERS:" + name);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    symlinkSync(path.relative(path.dirname(link), target), link);
  }
}
console.log(
  JSON.stringify({
    result: "PASS_PINNED_LOCAL_DEPENDENCY_LINKS",
    networkCalls: 0,
    cleanInstall: "NOT_RUN",
  }),
);
