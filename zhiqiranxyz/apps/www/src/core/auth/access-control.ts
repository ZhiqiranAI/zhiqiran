import type { RequestIdentity } from "@zhiqiran/auth/types";
import {
  buildForgotPasswordRedirectUrl as buildSharedForgotPasswordRedirectUrl,
  buildLoginRedirectUrl as buildSharedLoginRedirectUrl,
  buildRegisterRedirectUrl as buildSharedRegisterRedirectUrl,
} from "@zhiqiranxyz/core";

import { runtimeEnv } from "@/core/config/runtime-env";

import { canAccessLevelForPolicy, type SkillAccessLevel } from "./permissions";

export function buildLoginRedirectUrl(
  returnTo: string,
  authLoginUrl = runtimeEnv.authLoginUrl,
) {
  return buildSharedLoginRedirectUrl(returnTo, authLoginUrl);
}

export function buildRegisterRedirectUrl(
  returnTo: string,
  authRegisterUrl = runtimeEnv.authRegisterUrl,
) {
  return buildSharedRegisterRedirectUrl(returnTo, authRegisterUrl);
}

export function buildForgotPasswordRedirectUrl(
  returnTo: string,
  authForgotPasswordUrl = runtimeEnv.authForgotPasswordUrl,
) {
  return buildSharedForgotPasswordRedirectUrl(returnTo, authForgotPasswordUrl);
}

export function resolveProtectedRouteRedirect(
  identity: RequestIdentity,
  returnTo: string,
  requiredAccessLevel: SkillAccessLevel = "authenticated",
  loginAccessControlEnabled = runtimeEnv.loginAccessControlEnabled,
  authLoginUrl = runtimeEnv.authLoginUrl,
) {
  if (!loginAccessControlEnabled) {
    return null;
  }

  if (canAccessLevelForPolicy(identity, requiredAccessLevel, loginAccessControlEnabled)) {
    return null;
  }

  return buildLoginRedirectUrl(returnTo, authLoginUrl);
}
