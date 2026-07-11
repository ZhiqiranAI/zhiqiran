import { z } from "zod";

const returnToSchema = z.string().trim().max(2048).optional();
const credentialTypeSchema = z.enum(["username", "phone"]).default("username");

export const loginInputSchema = z.object({
  credentialType: credentialTypeSchema.optional(),
  credential: z.string().trim().optional(),
  username: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  password: z.string().min(1, "请输入密码。"),
  returnTo: returnToSchema,
});

export const registerInputSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "用户名至少 3 位。")
    .max(32, "用户名不能超过 32 位。"),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?86)?1\d{10}$/, "请输入有效的中国大陆手机号。"),
  password: z
    .string()
    .min(8, "密码至少 8 位。")
    .max(128, "密码不能超过 128 位。"),
  smsCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "短信验证码必须为 6 位数字。"),
  displayName: z.string().trim().max(64).optional(),
  returnTo: returnToSchema,
});

export const logoutInputSchema = z.object({
  returnTo: returnToSchema,
});

export const refreshInputSchema = z.object({
  returnTo: returnToSchema,
});

export const callbackInputSchema = z.object({
  returnTo: returnToSchema,
  code: z.string().trim().optional(),
  state: z.string().trim().optional(),
});

function formDataToObject(formData: FormData) {
  return Object.fromEntries(
    Array.from(formData.entries()).map(([key, value]) => [key, String(value)]),
  );
}

async function readRequestBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return (await request.json()) as Record<string, unknown>;
  }

  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    return formDataToObject(await request.formData());
  }

  return {};
}

export async function parseLoginInput(request: Request) {
  const parsed = loginInputSchema.parse(await readRequestBody(request));
  const credentialType =
    parsed.credentialType ?? (parsed.phone ? "phone" : "username");
  const credential =
    parsed.credential ??
    (credentialType === "phone" ? parsed.phone : parsed.username);

  return {
    credentialType,
    credential: credential?.trim() ?? "",
    password: parsed.password,
    returnTo: parsed.returnTo,
  };
}

export async function parseRegisterInput(request: Request) {
  return registerInputSchema.parse(await readRequestBody(request));
}

export async function parseLogoutInput(request: Request) {
  const body = await readRequestBody(request);
  const url = new URL(request.url);

  return logoutInputSchema.parse({
    returnTo:
      (body.returnTo as string | undefined) ??
      url.searchParams.get("returnTo") ??
      undefined,
  });
}

export async function parseRefreshInput(request: Request) {
  const body = await readRequestBody(request);
  const url = new URL(request.url);

  return refreshInputSchema.parse({
    returnTo:
      (body.returnTo as string | undefined) ??
      url.searchParams.get("returnTo") ??
      undefined,
  });
}

export function parseCallbackInput(request: Request) {
  const url = new URL(request.url);

  return callbackInputSchema.parse({
    returnTo: url.searchParams.get("returnTo") ?? undefined,
    code: url.searchParams.get("code") ?? undefined,
    state: url.searchParams.get("state") ?? undefined,
  });
}
