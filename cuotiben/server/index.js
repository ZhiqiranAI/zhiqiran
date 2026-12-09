import http from "node:http";
import { handleRequest } from "./app.js";
import { config } from "./config.js";
import { pool } from "./db.js";

if (!config.databaseUrl) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}
if (config.isProduction && config.allowDevAuth) {
  console.error("ALLOW_DEV_AUTH must be false in production");
  process.exit(1);
}

const server = http.createServer(handleRequest);
server.requestTimeout = Math.max(config.aiTimeoutMs + 10_000, 130_000);
server.headersTimeout = 15_000;
server.listen(config.port, config.host, () => {
  console.log(`Cuotiben API listening on http://${config.host}:${config.port}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
