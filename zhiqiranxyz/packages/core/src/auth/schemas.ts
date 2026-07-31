import { z } from "zod";

import { AUTH_SMS_SCENES } from "./constants";

const mainlandChinaPhoneRegex = /^(\+?86)?1\d{10}$/;
const verificationCodeRegex = /^\d{6}$/;

export const returnToSchema = z.string().trim().max(2048).optional();

export const phoneSchema = z
  .string()
  .trim()
  .regex(mainlandChinaPhoneRegex, "请输入有效的中国大陆手机号。");

export function countPasswordCharacterCategories(password: string) {
  return [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
}

export function hasStrongPasswordComplexity(password: string) {
  return (
    password.length >= 8 &&
    password.length <= 32 &&
    countPasswordCharacterCategories(password) >= 3
  );
}

export const passwordSchema = z
  .string()
  .min(1, "请输入密码。")
  .superRefine((password, context) => {
    if (!hasStrongPasswordComplexity(password)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "密码需为 8 到 32 位，并至少包含大小写字母、数字、特殊字符中的 3 类。",
      });
    }
  });

export const verificationCodeSchema = z
  .string()
  .trim()
  .regex(verificationCodeRegex, "短信验证码必须为 6 位数字。");

export const loginInputSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1, "请输入密码。"),
  returnTo: returnToSchema,
});

export const registerInputSchema = z.object({
  phone: phoneSchema,
  password: passwordSchema,
  smsCode: verificationCodeSchema,
  displayName: z.string().trim().max(64).optional(),
  returnTo: returnToSchema,
});

export const resetPasswordInputSchema = z.object({
  phone: phoneSchema,
  smsCode: verificationCodeSchema,
  newPassword: passwordSchema,
  returnTo: returnToSchema,
});

export const smsSendCodeInputSchema = z.object({
  phone: phoneSchema,
  scene: z.enum(AUTH_SMS_SCENES).default("register"),
});

export const logoutInputSchema = z.object({
  returnTo: returnToSchema,
});

export const frontchannelLogoutInputSchema = z.object({
  source: z.literal("auth-center").default("auth-center"),
  clearedAt: z.string().trim().min(1, "请提供清理时间。"),
  signalKey: z.string().trim().min(1, "请提供登出同步信号键。"),
});
