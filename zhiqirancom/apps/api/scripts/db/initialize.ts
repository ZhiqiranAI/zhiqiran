import { runInitializationCli } from "@zhiqiran/db-schema/scripts/initialize";

runInitializationCli().catch(() => {
  console.error("RDS 初始化失败，请检查配置、权限和 SQL（凭据不输出）。");
  process.exitCode = 1;
});
