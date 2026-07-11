export interface CallbackFailureMeta {
  title: string;
  description: string;
}

const CALLBACK_FAILURE_META_MAP: Record<string, CallbackFailureMeta> = {
  API_AUTH_CALLBACK_INVALID: {
    title: "回调参数无效",
    description: "统一认证回调缺少必要参数，或登录事务已失效，请重新发起登录。",
  },
  API_AUTH_CALLBACK_STATE_MISMATCH: {
    title: "状态校验失败",
    description:
      "回调请求与当前登录事务不匹配，可能是重复打开旧页面或事务 Cookie 已变更。",
  },
  API_AUTH_UPSTREAM_ACCESS_DENIED: {
    title: "认证被取消",
    description:
      "统一认证中心未完成授权，可能是用户主动取消登录或当前账号无权访问。",
  },
  API_AUTH_UPSTREAM_TEMPORARILY_UNAVAILABLE: {
    title: "认证服务暂不可用",
    description:
      "统一认证中心当前不可用，请稍后重试或联系管理员排查上游服务状态。",
  },
  API_AUTH_UPSTREAM_AUTHORIZATION_FAILED: {
    title: "上游授权失败",
    description:
      "统一认证中心返回了授权错误，请检查客户端配置、回调地址或授权范围。",
  },
  API_AUTH_TOKEN_EXCHANGE_FAILED: {
    title: "授权码换票失败",
    description:
      "AI 域网关未能用授权码交换令牌，请检查 OAuth 客户端密钥、回调地址和授权码有效期。",
  },
  API_AUTH_TOKEN_MISSING: {
    title: "令牌返回不完整",
    description:
      "统一认证中心未返回有效 access token，请检查 SSO 端点实现与客户端注册信息。",
  },
  API_AUTH_USERINFO_FAILED: {
    title: "用户信息获取失败",
    description:
      "AI 域网关未能从统一认证中心获取用户信息，请检查 userinfo 端点与 access token 权限。",
  },
  API_AUTH_SUBJECT_INVALID: {
    title: "用户标识不合法",
    description:
      "统一认证中心返回的用户主键格式不符合 AI 域网关要求，请核对 `sub` 与资料表主键语义。",
  },
  API_AUTH_SESSION_EXPIRED: {
    title: "登录态已失效",
    description: "当前会话已过期或刷新令牌失效，请重新登录。",
  },
  API_INTERNAL_ERROR: {
    title: "回调处理失败",
    description:
      "AI 域网关处理回调时出现未预期错误，请查看 requestId 并结合服务端日志排查。",
  },
};

export function getCallbackFailureMeta(
  errorCode: string | null | undefined,
): CallbackFailureMeta {
  if (
    errorCode &&
    Object.prototype.hasOwnProperty.call(CALLBACK_FAILURE_META_MAP, errorCode)
  ) {
    return CALLBACK_FAILURE_META_MAP[errorCode];
  }

  return {
    title: "统一认证失败",
    description: "统一认证回调未成功完成，请重新发起登录并检查回调链路。",
  };
}

export function buildCallbackFailedPath(input: {
  errorCode?: string | null;
  requestId?: string | null;
  returnTo?: string | null;
}) {
  const search = new URLSearchParams();
  search.set("status", "failed");

  if (input.errorCode) {
    search.set("errorCode", input.errorCode);
  }

  if (input.requestId) {
    search.set("requestId", input.requestId);
  }

  if (input.returnTo) {
    search.set("returnTo", input.returnTo);
  }

  return `/callback?${search.toString()}`;
}
