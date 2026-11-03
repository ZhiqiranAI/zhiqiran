import matrix from "../acceptance/l21201-certification.json";
import { expect, it } from "vitest";
import {
  adpCertification, certificationMapping, certificationRevision, registeredCertification,
} from "../src/server/certification.server";
import type { CertificationInventory } from "../src/server/certification.server";

function inventory(): CertificationInventory {
  const refs = [...new Map(adpCertification.spec.points.flatMap((p) => p.resources)
    .map((r) => [r.lessonId, r])).values()];
  return {
    subjectId: "adp-fde", sourceDigest: "a".repeat(64),
    lessons: refs.map((r) => ({ id: r.lessonId, title: r.lessonId, blocks: [r.blockId] })),
    steps: refs.map(({ lessonId,stepId,blockId }) => ({ lessonId,stepId,blockId })),
    offerings: [{ id: "fde-online", revision: 1, state: "validated", graph: {
      schema: "personal-prerequisites-v1", offeringId: "fde-online", lessonGates: [],
      tasks: refs.map((r) => ({
        id: r.taskId, title: r.taskId, kind: "submission", entryLessonId: r.lessonId,
        requiredBlockIds: [r.blockId], requires: [], criterion: "合成实践条件",
      })),
    } }],
  };
}

it("L21201-SOURCE freezes the verified official facts and independent stable point IDs", () => {
  const { spec, digest } = adpCertification;
  expect(digest).toBe(matrix.specDigest);
  expect(spec.source).toEqual({
    url: "https://cloud.tencent.com/document/product/658/137832",
    pageUpdatedOn: "2026-09-10", reviewedOn: "2026-11-03",
  });
  expect(spec.domains.map((d) => d.weight)).toEqual([10, 7, 22, 25, 15, 11, 10]);
  expect(spec.exam).toMatchObject({
    minutes: 90, singleChoice: 40, multipleChoice: 20, passScore: 70, maxScore: 100,
    officialPerItemScores: null,
  });
  const renamed = structuredClone(spec);
  renamed.points[0].resources[0].lessonId = "different.lesson";
  expect(certificationRevision(renamed).digest).not.toBe(digest);
  expect(renamed.points[0].id).toBe(spec.points[0].id);
  expect(certificationRevision(structuredClone(spec)).digest).toBe(digest);
});

it("L21201-INVALID rejects bad weights, duplicate/free-text IDs, missing prerequisites and cycles", () => {
  for (const mutate of [
    (s: typeof adpCertification.spec) => { s.domains[0].weight--; },
    (s: typeof adpCertification.spec) => { s.points[0].id = "01-01"; },
    (s: typeof adpCertification.spec) => { s.points[1].id = s.points[0].id; },
    (s: typeof adpCertification.spec) => { s.points[0].requires = ["kp.unknown"]; },
    (s: typeof adpCertification.spec) => { s.points[0].requires = [s.points[1].id]; },
    (s: typeof adpCertification.spec) => { s.source.reviewedOn = "2026-01-01"; },
  ]) {
    const bad = structuredClone(adpCertification.spec);
    mutate(bad);
    expect(() => certificationRevision(bad)).toThrow();
  }
});

it("L21201-MAPPING checks lesson, learner step, task membership, source staleness and course scope", () => {
  expect(registeredCertification(inventory())).toMatchObject({ ready: true, gaps: [] });
  const first = inventory();
  first.lessons[0].blocks = [];
  expect(registeredCertification(first)).toMatchObject({ ready: false });
  const noStep = inventory();
  noStep.steps.shift();
  expect(registeredCertification(noStep).ready).toBe(false);
  const second = inventory();
  second.offerings[0].graph!.tasks.shift();
  expect(registeredCertification(second).gaps).not.toHaveLength(0);
  const third = inventory();
  third.offerings[0].state = "stale";
  expect(registeredCertification(third).ready).toBe(false);
  const fourth = inventory();
  const task = fourth.offerings[0].graph!.tasks[0];
  task.requires = [task.id];
  expect(registeredCertification(fourth).ready).toBe(false);
  expect(() => certificationMapping(adpCertification.spec, { ...inventory(), subjectId: "other" }))
    .toThrow("ACCESS_DENIED");
});

it("L21201-EXTENSION supports a separately scoped synthetic certification without registry publication", () => {
  const other = structuredClone(adpCertification.spec);
  other.certificationId = "synthetic";
  other.subjectId = "synthetic";
  other.domains = [{ id: "one", label: "合成域", weight: 100 }];
  other.points = [{ ...other.points[0], domain: "one" }];
  const scoped = inventory();
  const ref = { lessonId: "synthetic.lesson", stepId: "synthetic.step", blockId: "synthetic.block", taskId: "synthetic.task" };
  other.points[0].resources = [ref];
  scoped.subjectId = "synthetic";
  scoped.lessons = [{ id: ref.lessonId, title: "合成", blocks: [ref.blockId] }];
  scoped.steps = [ref];
  scoped.offerings[0].graph!.tasks = [{
    id: ref.taskId, title: "合成任务", kind: "submission", entryLessonId: ref.lessonId,
    requiredBlockIds: [ref.blockId], requires: [], criterion: "合成",
  }];
  expect(certificationMapping(other, scoped).ready).toBe(true);
  expect(() => certificationMapping(other, inventory())).toThrow("ACCESS_DENIED");
  expect(() => registeredCertification({ ...inventory(), subjectId: "synthetic" })).toThrow("COURSE_NOT_FOUND");
});
