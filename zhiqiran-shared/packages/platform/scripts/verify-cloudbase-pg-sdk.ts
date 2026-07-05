/// <reference types="node" />

import {
  runPlatformCloudbasePgSdkCrudVerification,
  requirePlatformRelationalServerConfig,
} from "../node-entry";

async function main() {
  const config = requirePlatformRelationalServerConfig();
  const report = await runPlatformCloudbasePgSdkCrudVerification();

  console.log(
    JSON.stringify(
      {
        provider: config.provider,
        envId: config.envId,
        region: config.region,
        table: report.connection.table,
        report,
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error("[cloudbase-pg-sdk] verification failed");
  console.error(error);
  process.exitCode = 1;
});
