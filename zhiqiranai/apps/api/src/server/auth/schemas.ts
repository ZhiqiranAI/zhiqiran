import { z } from "zod";

const returnToSchema = z.string().trim().max(2048).optional();

export const loginInputSchema = z.object({
  username: z.string().trim().optional(),
  password: z.string().optional(),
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
  error: z.string().trim().optional(),
  errorDescription: z.string().trim().optional(),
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
  const body = await readRequestBody(request);
  const url = new URL(request.url);

  return loginInputSchema.parse({
    username:
      (body.username as string | undefined) ??
      url.searchParams.get("username") ??
      undefined,
    password:
      (body.password as string | undefined) ??
      url.searchParams.get("password") ??
      undefined,
    returnTo:
      (body.returnTo as string | undefined) ??
      url.searchParams.get("returnTo") ??
      undefined,
  });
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

export async function parseCallbackInput(request: Request) {
  const body = await readRequestBody(request);
  const url = new URL(request.url);

  return callbackInputSchema.parse({
    returnTo:
      (body.returnTo as string | undefined) ??
      url.searchParams.get("returnTo") ??
      undefined,
    code:
      (body.code as string | undefined) ??
      url.searchParams.get("code") ??
      undefined,
    state:
      (body.state as string | undefined) ??
      url.searchParams.get("state") ??
      undefined,
    error:
      (body.error as string | undefined) ??
      url.searchParams.get("error") ??
      undefined,
    errorDescription:
      (body.errorDescription as string | undefined) ??
      (body.error_description as string | undefined) ??
      url.searchParams.get("errorDescription") ??
      url.searchParams.get("error_description") ??
      undefined,
  });
}
