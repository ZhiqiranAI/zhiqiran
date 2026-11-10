import { readFileSync } from "node:fs";
import { expect } from "vitest";
import { context } from "./i01-context";

type Trace = {
  phase: string; check: string; at: string; runId: string; candidateSha: string; probeDigest: string;
  key?: string; requestId?: string; code?: string; status?: number | string; expiration?: string;
  role?: string; target?: string; rejected?: boolean; bytes?: number; sha256?: string;
  location?: boolean; contentLength?: string; contentRange?: string; own?: boolean; versioned?: boolean;
};

export function cloud() {
  const { manifest, file } = context();
  let raw: string;
  try { raw = readFileSync(file(manifest.trace), "utf8"); }
  catch { throw Error("I01_SAE_TRACE_UNAVAILABLE"); }
  const events: Trace[] = raw.trim().split(/\r?\n/).map((line) => JSON.parse(line));
  expect(events.length).toBeGreaterThan(0);
  for (const event of events) {
    expect(event).toMatchObject({ runId: manifest.runId, candidateSha: manifest.candidateSha,
      probeDigest: manifest.probeDigest });
    expect(Date.parse(event.at)).toBeGreaterThanOrEqual(Date.parse(manifest.startsAt));
    expect(Date.parse(event.at)).toBeLessThan(Date.parse(manifest.endsAt));
  }
  function event(phase: string, check: string, key?: string) {
    const matching = events.filter((e) => e.phase === phase && e.check === check && (key === undefined || e.key === key));
    expect(matching, `${phase}/${check}`).toHaveLength(1);
    return matching[0];
  }
  function request(phase: string, check: string, expected: Partial<Trace>) {
    const result = event(phase, check, expected.key);
    expect(result).toMatchObject(expected);
    expect(result.requestId).toMatch(/^[A-Za-z0-9-]{8,80}$/);
    return result;
  }
  const prefix = manifest.cloud.prefix;
  return {
    events, event, request,
    completed: (phase: string) => expect(event(phase, "complete").status).toBe("PASS"),
    fixture: prefix + "owned/fixture.txt", canary: prefix + "deny/known.txt",
    cancel: prefix + "owned/cancel.bin", multipart: prefix + "owned/multipart.bin",
  };
}
