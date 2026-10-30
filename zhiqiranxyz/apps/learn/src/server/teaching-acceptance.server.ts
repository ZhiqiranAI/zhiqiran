import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { teachingAcceptanceSchema } from "@zhiqiranxyz/core/courses/teaching-publication";
export { teachingAcceptanceSchema } from "@zhiqiranxyz/core/courses/teaching-publication";
import { DataError } from "./platform/database.server";
import { readSamplePublication } from "./sample-publication.server";
import { readSourceBundle } from "./source-import.server";
export async function freezeTeachingAcceptance() {
  const source = await readSourceBundle(),
    publication = await readSamplePublication(),
    raw = await readFile("content/private/fde-publication/p-acceptance.json"),
    parsed = teachingAcceptanceSchema.safeParse(JSON.parse(raw.toString()));
  if (
    !parsed.success ||
    parsed.data.sourceManifestDigest !== source.manifestDigest ||
    parsed.data.cases.some((c) =>
      c.sourceIds.some((id) => !source.data.has(id)),
    )
  )
    throw new DataError("INVALID_TEACHING_ACCEPTANCE");
  return {
    version: 1,
    result: "FROZEN_DEFINITION_ONLY",
    execution: "NOT_RUN",
    siteGate: "NOT_RUN",
    courseGates: {
      G0: "NOT_RUN",
      G1: "NOT_RUN",
      G2: "NOT_RUN",
      G3: "NOT_RUN",
      G4: "NOT_RUN",
    },
    realToolCalls: 0,
    sourceManifestDigest: source.manifestDigest,
    publicationRecipeDigest: publication.editionDigest,
    planDigest: createHash("sha256").update(raw).digest("hex"),
    sourcePageCount: publication.sourcePages,
    minutesByDay: { D02: 420, D06: 420, D16: 420 },
    files: publication.resources.map((r) => ({
      assetId: r.assetId,
      fileName: r.fileName,
      sha256: r.sha256,
      size: r.size,
      classification: r.classification ?? "learner",
    })),
    plan: parsed.data,
    admission: {
      candidateSha: null,
      imageDigest: null,
      environmentDigest: null,
      realBudgetApproval: null,
      rightsConfirmation: null,
      namedContentOwner: null,
      requiredBeforeExecution: [
        "L1-G-I actual pass and L1-P02 explicit admission",
        "named independent operators/reviewers and authorized tools/budget",
        "current candidate, inputs, tools, bundles and question-set digests",
        "per-file rights and scope approval; no inherited external release authority",
      ],
    },
  };
}
