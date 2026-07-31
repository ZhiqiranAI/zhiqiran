import {
  loginInputSchema,
  logoutInputSchema,
  registerInputSchema,
  resetPasswordInputSchema,
  smsSendCodeInputSchema,
} from "@zhiqiranxyz/core";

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
  return loginInputSchema.parse(await readRequestBody(request));
}

export async function parseRegisterInput(request: Request) {
  return registerInputSchema.parse(await readRequestBody(request));
}

export async function parseResetPasswordInput(request: Request) {
  return resetPasswordInputSchema.parse(await readRequestBody(request));
}

export async function parseSmsSendCodeInput(request: Request) {
  return smsSendCodeInputSchema.parse(await readRequestBody(request));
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
