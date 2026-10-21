import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  argument,
  listSqlFiles,
  runInitializationCli,
} from "@zhiqiran/db-schema/scripts/initialize";

const root = new URL("../../initialization/apps/", import.meta.url);
const scope = argument("--scope") ?? "all";
if (!["all", "zhiqishu", "zhiqiwen"].includes(scope))
  throw new Error("Invalid --scope");
const scopes = scope === "all" ? ["zhiqishu", "zhiqiwen"] : [scope];
const extra: string[] = [];
for (const name of scopes) {
  const directory = fileURLToPath(new URL(name + "/", root));
  for (const file of await listSqlFiles(directory))
    extra.push(path.join(directory, file));
}
runInitializationCli(extra).catch(() => {
  console.error("RDS 初始化失败，请检查配置、权限和 SQL（凭据不输出）。");
  process.exitCode = 1;
});
