import { randomBytes, createHash } from "node:crypto";
import { config } from "./config.js";
import { query } from "./db.js";
import { HttpError } from "./http.js";
import { serializeUser } from "./users.js";

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

async function createSession(openid) {
  const result = await query(
    `INSERT INTO users (openid)
     VALUES ($1)
     ON CONFLICT (openid) DO UPDATE SET openid = EXCLUDED.openid
     RETURNING id, nickname, phone_number, phone_source, phone_confirmed_at, created_at`,
    [openid],
  );
  const user = result.rows[0];
  const token = randomBytes(32).toString("base64url");
  await query(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + ($3 || ' days')::interval)`,
    [user.id, hashToken(token), String(config.sessionDays)],
  );
  return {
    token,
    user: serializeUser(user),
  };
}

export async function loginWithWechat(code) {
  if (!config.wechatAppId || !config.wechatAppSecret) {
    throw new HttpError(503, "WECHAT_NOT_CONFIGURED", "服务端尚未配置微信登录");
  }
  if (typeof code !== "string" || !code.trim()) {
    throw new HttpError(400, "INVALID_CODE", "微信登录凭证不能为空");
  }

  const parameters = new URLSearchParams({
    appid: config.wechatAppId,
    secret: config.wechatAppSecret,
    js_code: code,
    grant_type: "authorization_code",
  });
  let result;
  try {
    const response = await fetch(
      `https://api.weixin.qq.com/sns/jscode2session?${parameters}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    result = await response.json();
  } catch {
    throw new HttpError(502, "WECHAT_UNAVAILABLE", "暂时无法连接微信登录服务");
  }
  if (!responseOk(result)) {
    throw new HttpError(401, "WECHAT_LOGIN_FAILED", "微信登录凭证无效或已过期");
  }
  return createSession(result.openid);
}

function responseOk(result) {
  return result && typeof result.openid === "string" && !result.errcode;
}

export async function loginForDevelopment(openid) {
  if (!config.allowDevAuth || config.isProduction) {
    throw new HttpError(404, "NOT_FOUND", "接口不存在");
  }
  if (typeof openid !== "string" || !/^[a-zA-Z0-9_-]{3,64}$/.test(openid)) {
    throw new HttpError(400, "INVALID_OPENID", "开发用户标识格式不正确");
  }
  return createSession(`dev:${openid}`);
}

export async function authenticate(request) {
  const authorization = request.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    throw new HttpError(401, "UNAUTHORIZED", "请先登录");
  }
  const result = await query(
    `SELECT u.id, u.nickname
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [hashToken(match[1])],
  );
  if (!result.rows[0]) {
    throw new HttpError(401, "UNAUTHORIZED", "登录状态已过期，请重新登录");
  }
  return result.rows[0];
}
