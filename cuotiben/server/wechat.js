import { config } from "./config.js";
import { HttpError } from "./http.js";

let accessToken = null;
let accessTokenExpiresAt = 0;

async function responseJson(response) {
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new HttpError(
      502,
      "WECHAT_UNAVAILABLE",
      "暂时无法连接微信手机号服务",
    );
  }
  return result;
}

async function getAccessToken(forceRefresh = false) {
  if (!config.wechatAppId || !config.wechatAppSecret) {
    throw new HttpError(
      503,
      "WECHAT_NOT_CONFIGURED",
      "服务端尚未配置微信手机号服务",
    );
  }
  if (!forceRefresh && accessToken && accessTokenExpiresAt > Date.now()) {
    return accessToken;
  }
  const parameters = new URLSearchParams({
    grant_type: "client_credential",
    appid: config.wechatAppId,
    secret: config.wechatAppSecret,
  });
  let result;
  try {
    const response = await fetch(
      `https://api.weixin.qq.com/cgi-bin/token?${parameters}`,
      {
        signal: AbortSignal.timeout(10_000),
      },
    );
    result = await responseJson(response);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(
      502,
      "WECHAT_UNAVAILABLE",
      "暂时无法连接微信手机号服务",
    );
  }
  if (!result.access_token || !result.expires_in) {
    console.error("WeChat access token request failed:", {
      errcode: result.errcode || 0,
      errmsg: result.errmsg || "missing access_token",
    });
    throw new HttpError(502, "WECHAT_TOKEN_FAILED", "微信访问凭证获取失败");
  }
  accessToken = result.access_token;
  accessTokenExpiresAt =
    Date.now() + Math.max(60, result.expires_in - 300) * 1000;
  return accessToken;
}

async function requestPhoneNumber(code, token) {
  const response = await fetch(
    `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${encodeURIComponent(token)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  return responseJson(response);
}

function normalizePhoneCode(value) {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

function phoneError(result) {
  const errcode = Number(result.errcode || 0);
  console.error("WeChat phone number request failed:", {
    errcode,
    errmsg: result.errmsg || "missing phone_info",
  });
  if (errcode === 40013) {
    return new HttpError(
      502,
      "WECHAT_APPID_MISMATCH",
      "小程序 AppID 与服务端配置不一致，请检查部署配置",
    );
  }
  if (errcode === 40029) {
    return new HttpError(
      400,
      "WECHAT_PHONE_CODE_INVALID",
      "微信手机号授权码无效，请重新授权",
    );
  }
  if (errcode === 45011) {
    return new HttpError(
      429,
      "WECHAT_PHONE_RATE_LIMIT",
      "微信手机号服务调用过于频繁，请稍后再试",
    );
  }
  if (errcode === -1) {
    return new HttpError(502, "WECHAT_BUSY", "微信服务繁忙，请稍后重试");
  }
  if ([40001, 40014, 42001].includes(errcode)) {
    return new HttpError(
      502,
      "WECHAT_TOKEN_FAILED",
      "微信访问凭证异常，请检查服务端配置",
    );
  }
  return new HttpError(
    502,
    "WECHAT_PHONE_FAILED",
    `微信手机号获取失败（错误码 ${errcode || "未知"}），请稍后重试`,
  );
}

export async function fetchWechatPhoneNumber(code) {
  const normalizedCode = normalizePhoneCode(code);
  if (!normalizedCode || normalizedCode.length > 1024) {
    throw new HttpError(400, "INVALID_PHONE_CODE", "微信手机号授权凭证无效");
  }
  let token = await getAccessToken();
  let result;
  try {
    result = await requestPhoneNumber(normalizedCode, token);
    if ([40001, 40014, 42001].includes(result.errcode)) {
      token = await getAccessToken(true);
      result = await requestPhoneNumber(normalizedCode, token);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(
      502,
      "WECHAT_UNAVAILABLE",
      "暂时无法连接微信手机号服务",
    );
  }
  const phoneNumber =
    result.phone_info?.purePhoneNumber || result.phone_info?.phoneNumber;
  if (result.errcode || !phoneNumber) throw phoneError(result);
  return phoneNumber;
}
