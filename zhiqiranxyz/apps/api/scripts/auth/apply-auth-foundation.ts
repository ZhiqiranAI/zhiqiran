import { fileURLToPath } from "node:url";
import { runInitializationCli } from "@zhiqiran/db-schema/scripts/initialize";

runInitializationCli([
  fileURLToPath(new URL("sql/001_auth_audit_events.sql", import.meta.url)),
]).catch(() => {
  console.error(
    "RDS 认证结构初始化失败，请检查配置、权限和 SQL（凭据不输出）。",
  );
  process.exitCode = 1;
});
