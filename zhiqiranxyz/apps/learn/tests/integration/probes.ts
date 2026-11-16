import { createHash } from "node:crypto";

type Origins = { learn: string; tool: string; auth: string; www: string };
type Sample = { assetId: string; bindingId: string; enrollmentId: string; size: number; sha256: string };
type Transport = typeof fetch;
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const requireCheck = (condition: unknown, code: string) => {
  if (!condition) throw new Error("I01_" + code);
};

async function request(transport: Transport, base: string, path: string, init?: RequestInit) {
  try {
    return await transport(new URL(path, base), {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new Error("I01_TARGET_REQUEST_FAILED");
  }
}
function cookie(value: string | undefined) {
  if (!value || !/^[A-Za-z0-9_~.%+/=-]{12,4096}$/.test(value))
    throw new Error("I01_TEST_SESSION_REQUIRED");
  return "zr_xyz_session=" + value;
}
async function data(response: Response) {
  const body = await response.json().catch(() => null);
  return body?.data;
}
async function bounded(response: Response, size: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("I01_MISSING_FILE_BODY");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.length;
      if (bytes > size) throw new Error("I01_FILE_SIZE_MISMATCH");
      chunks.push(chunk.value);
    }
    requireCheck(bytes === size, "FILE_SIZE_MISMATCH");
    return Buffer.concat(chunks, bytes);
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function checkHttps(origins: Origins, transport: Transport = fetch) {
  for (const [origin, service] of [[origins.learn, "learn"], [origins.tool, "tool-web"]]) {
    const health = await request(transport, origin, "/api/health");
    const state = await data(health);
    requireCheck(health.status === 200 && state?.service === service && state?.mode === "real", "WRONG_RUNTIME_MODE");
    const fixture = service === "learn"
      ? await request(transport, origin, "/auth/fixture-login")
      : await request(transport, origin, "/api/auth/fixture-login", { method: "POST" });
    requireCheck(fixture.status === 404, "FIXTURE_LOGIN_EXPOSED");
    const login = await request(transport, origin, "/auth/login");
    const location = login.headers.get("location");
    requireCheck(login.status === 303 && location && new URL(location, origin).origin === origins.auth,
      "WRONG_SSO_ORIGIN");
  }
  const www = await request(transport, origins.www, "/");
  requireCheck(www.status === 200 && www.headers.get("content-type")?.startsWith("text/html"), "PUBLIC_SSR_UNAVAILABLE");
  await www.body?.cancel();
}

export async function checkOriginal(
  origin: string, sample: Sample, ownerToken: string | undefined, otherToken: string | undefined,
  transport: Transport = fetch,
) {
  const owner = cookie(ownerToken), other = cookie(otherToken);
  const path = "/api/learner/assets/" + encodeURIComponent(sample.assetId) + "/download?" +
    new URLSearchParams({ bindingId: sample.bindingId,
      context: JSON.stringify({ kind: "self_paced", enrollmentId: sample.enrollmentId }) });
  const end = Math.min(7, sample.size - 1);
  const range = "bytes=0-" + end;
  const head = await request(transport, origin, path, { method: "HEAD", headers: { cookie: owner } });
  requireCheck(head.status === 200 && head.headers.get("content-length") === String(sample.size) && !head.body,
    "ORIGINAL_HEAD_FAILED");
  const full = await request(transport, origin, path, { headers: { cookie: owner } });
  requireCheck(full.status === 200 && full.headers.get("cache-control")?.includes("no-store"), "ORIGINAL_GET_FAILED");
  const bytes = await bounded(full, sample.size);
  requireCheck(sha256(bytes) === sample.sha256, "ORIGINAL_DIGEST_MISMATCH");
  const partial = await request(transport, origin, path, { headers: { cookie: owner, range } });
  requireCheck(partial.status === 206 && partial.headers.get("content-range") === "bytes 0-" + end + "/" + sample.size,
    "ORIGINAL_RANGE_FAILED");
  requireCheck((await bounded(partial, end + 1)).equals(bytes.subarray(0, end + 1)), "ORIGINAL_RANGE_BYTES_MISMATCH");
  const anon = await request(transport, origin, path);
  requireCheck(anon.status === 401, "ORIGINAL_ANONYMOUS_ALLOWED");
  const foreign = await request(transport, origin, path, { headers: { cookie: other, range } });
  requireCheck(foreign.status === 403, "ORIGINAL_FOREIGN_ALLOWED");
}

export async function checkSso(
  origins: Origins, approvedUser: string, logoutUser: string,
  ownerToken: string | undefined, logoutToken: string | undefined, transport: Transport = fetch,
) {
  const owner = cookie(ownerToken), logout = cookie(logoutToken);
  requireCheck(owner !== logout, "SAME_TEST_SESSION");
  async function session(origin: string, token?: string) {
    const response = await request(transport, origin, "/api/auth/session", token ? { headers: { cookie: token } } : undefined);
    const payload = await data(response);
    requireCheck(response.status === 200 && typeof payload?.authenticated === "boolean", "SESSION_CHECK_FAILED");
    return payload;
  }
  for (const origin of [origins.learn, origins.tool]) {
    const check = await session(origin, owner);
    requireCheck(check.authenticated && (check.user?.userId ?? check.userId) === approvedUser &&
      !(await session(origin)).authenticated, "SSO_USER_MISMATCH");
    const departing = await session(origin, logout);
    requireCheck(departing.authenticated && (departing.user?.userId ?? departing.userId) === logoutUser, "LOGOUT_USER_MISMATCH");
  }
  const { csrfToken } = await session(origins.learn, logout);
  requireCheck(typeof csrfToken === "string" && csrfToken.length > 0, "MISSING_LOGOUT_CSRF");
  const submit = (origin: string) => request(transport, origins.learn, "/api/auth/logout", {
    method: "POST", headers: { cookie: logout, origin },
    body: new URLSearchParams({ csrfToken }),
  });
  requireCheck((await submit(origins.www)).status === 403, "FOREIGN_ORIGIN_ACCEPTED");
  requireCheck((await session(origins.learn, logout)).authenticated, "SESSION_LOST_AFTER_ORIGIN_REJECTION");
  requireCheck((await submit(origins.learn)).status === 303, "LOGOUT_FAILED");
  for (const origin of [origins.learn, origins.tool])
    requireCheck(!(await session(origin, logout)).authenticated, "OLD_SESSION_REMAINED_VALID");
}
