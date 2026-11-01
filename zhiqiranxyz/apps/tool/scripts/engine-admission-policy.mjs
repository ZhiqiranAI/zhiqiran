import { createHash } from "node:crypto";
const canonical = (v) =>
  v === null || typeof v !== "object"
    ? JSON.stringify(v)
    : Array.isArray(v)
      ? "[" + v.map(canonical).join(",") + "]"
      : "{" +
        Object.keys(v)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
          .join(",") +
        "}";
export const profileDigest = (profile) =>
  createHash("sha256").update(canonical(profile)).digest("hex");
// Pure policy. A trusted I/P/RELEASE launcher supplies the independently approved
// artifact hash and source SHA. F never creates an actual real admission artifact.
export function validateEngineAdmission(
  bytes,
  trustedHash,
  profile,
  build,
  sha,
  stage,
) {
  if (
    !trustedHash ||
    createHash("sha256").update(bytes).digest("hex") !== trustedHash
  )
    throw Error("UNTRUSTED_ENGINE_ADMISSION");
  const a = JSON.parse(bytes);
  if (
    bytes.length > 16384 ||
    !["I", "P", "RELEASE"].includes(stage) ||
    a.stage !== stage ||
    !/^[a-f0-9]{40}$/.test(sha ?? "") ||
    a.sha !== sha ||
    a.engineBuild !== build.buildId ||
    a.adapterVersion !== profile.configuration.adapterVersion ||
    a.artifactSha256 !== build.artifactSha256 ||
    a.profileDigest !== profileDigest(profile) ||
    a.readContract !== "tool-history-read-v1" ||
    a.externalActionsAuthorized !== true
  )
    throw Error("STALE_OR_INCOMPLETE_ENGINE_ADMISSION");
  const required =
    stage === "I"
      ? ["L2-G-F", "L1-RELEASE"]
      : stage === "P"
        ? ["L2-G-I"]
        : ["L2-G-P", "L1-RELEASE"];
  if (
    required.some(
      (id) =>
        !a.gates?.some(
          (g) =>
            g.id === id &&
            g.result === "PASS" &&
            (id === "L1-RELEASE"
              ? /^[a-f0-9]{40}$/.test(g.sha ?? "")
              : g.sha === sha),
        ),
    )
  )
    throw Error("ENGINE_ADMISSION_GATE_NOT_PASSED");
  return {
    stage,
    sha,
    engineBuild: build.buildId,
    profileDigest: a.profileDigest,
  };
}
