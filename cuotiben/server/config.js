import { readFileSync } from "node:fs";

const integer = (value, fallback) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const boolean = (value) => value === "true";

export const config = {
  host: process.env.HOST || "0.0.0.0",
  port: integer(process.env.PORT, 3000),
  databaseUrl: process.env.DATABASE_URL || "",
  databaseSsl: boolean(process.env.DATABASE_SSL)
    ? {
        ca: process.env.DATABASE_SSL_CA_FILE
          ? readFileSync(process.env.DATABASE_SSL_CA_FILE, "utf8")
          : undefined,
        rejectUnauthorized:
          process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
      }
    : undefined,
  poolMax: integer(process.env.PG_POOL_MAX, 10),
  wechatAppId: process.env.WECHAT_APP_ID || "",
  wechatAppSecret: process.env.WECHAT_APP_SECRET || "",
  dashscopeApiKey: process.env.DASHSCOPE_API_KEY || "",
  dashscopeBaseUrl:
    process.env.BAILIAN_BASE_URL ||
    "https://dashscope.aliyuncs.com/compatible-mode/v1",
  qwenModel: process.env.BAILIAN_MODEL_ID || "qwen4-max",
  aiDailyLimit: integer(process.env.AI_DAILY_LIMIT, 100),
  aiTimeoutMs: integer(process.env.AI_TIMEOUT_MS, 120000),
  sessionDays: integer(process.env.SESSION_DAYS, 30),
  bodyLimitBytes: integer(process.env.BODY_LIMIT_BYTES, 12 * 1024 * 1024),
  allowDevAuth: boolean(process.env.ALLOW_DEV_AUTH),
  isProduction: process.env.NODE_ENV === "production",
};
