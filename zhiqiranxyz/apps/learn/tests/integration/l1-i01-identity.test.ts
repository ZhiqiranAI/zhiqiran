import { expect, it } from "vitest";
import { cloud } from "./i01-cloud";

it("L1I01-STS-01 exchanges real RRSA identities and rejects mismatched claims, role and mount", () => {
  const c = cloud();
  for (const [phase, own, other] of [
    ["read", "learn-i01-read", "learn-i01-oss-ops"],
    ["seed", "learn-i01-oss-ops", "learn-i01-read"],
  ]) {
    c.completed(phase);
    const exchange = c.request(phase, "exchange", { status: 200, role: own });
    expect(Date.parse(exchange.expiration!)).toBeGreaterThan(Date.parse(exchange.at));
    const denied = c.request(phase, "foreign-role", { target: other });
    if (denied.status === 401) {
      expect(denied.code).toBe("AuthenticationFail.NoPermission");
    } else {
      expect([400, 403]).toContain(denied.status);
      expect(denied.code).toMatch(/Role|OIDC|Unauthorized|NoPermission|Denied/i);
    }
    for (const check of ["wrong-audience", "wrong-subject", "missing-mount"])
      expect(c.event(phase, check).rejected).toBe(true);
  }
});

it("L1I01-STS-02 refreshes after actual expiry and keeps revoked rights denied", () => {
  const c = cloud();
  c.completed("refresh");
  const initial = c.request("refresh", "exchange", { status: 200, role: "learn-i01-read" });
  const beforeExpiry = c.request("refresh", "initial-read", { key: c.fixture, status: 200, own: true });
  expect(Date.parse(beforeExpiry.at)).toBeLessThan(Date.parse(initial.expiration!));
  const expired = c.request("refresh", "expired-read", { key: c.fixture, status: 403 });
  expect(["SecurityTokenExpired", "InvalidAccessKeyId"]).toContain(expired.code);
  const refreshed = c.request("refresh", "refreshed", { status: 200, role: "learn-i01-read" });
  expect(Date.parse(expired.at)).toBeGreaterThanOrEqual(Date.parse(initial.expiration!));
  expect(Date.parse(refreshed.expiration!)).toBeGreaterThan(Date.parse(initial.expiration!));
  expect(refreshed.requestId).not.toBe(initial.requestId);
  c.request("refresh", "refreshed-read", { key: c.fixture, status: 200, own: true });
  c.request("read", "revoked-read", { key: c.fixture, status: 403, code: "AccessDenied" });
  expect(c.event("read", "missing-mount").rejected).toBe(true);
});
