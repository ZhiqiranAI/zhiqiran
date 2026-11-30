import { groups } from "./online-stage-groups.mjs";
import { createHash } from "node:crypto";
import courseCoverage from "../acceptance/first-batch-courses.json" with { type: "json" };
export const foundationFiles = [
  "src/server/workspace.test.ts",
  "tests/auth.test.ts",
  "tests/network.test.ts",
  "tests/workspace.test.tsx",
  "tests/foundation.test.ts",
  "tests/jobs.test.ts",
  "tests/objects.test.ts",
  "tests/runtime.test.ts",
  "tests/runner.test.ts",
];
const deliveryAssertions = [
  "L20603-LEASE", "L20603-RECOVERY", "L20603-REVOKE", "L20603-EVIDENCE", "L20603-UI",
];
const deliveryFiles = ["tests/first-retests.test.ts", "tests/tool-evidence-panel.test.tsx"];
const mockReportFiles = ["tests/question-bank.test.ts", "tests/ui/mock-report.test.tsx"];
const mockReportAssertions = ["L21403-SCORE", "L21403-SCOPE", "L21403-REVIEW", "L21403-UI"];
const mockSnapshotAssertions = ["L21401-SNAPSHOT", "L21401-ACCESS"];
const mockDeliveryAssertions = ["L21402-SAVE", "L21402-SUBMIT", "L21402-ORDER", "L21402-HOLD", "L21402-UI"];

const certificationOperations = {
  files: ["tests/question-bank.test.ts", "tests/ui/certification-feedback.test.tsx",
    "tests/ui/assessment-remediation.test.tsx", "tests/ui/question-corrections.test.tsx", "tests/recovery.test.ts", ...deliveryFiles],
  assertions: ["L21503-FLOW", "L21503-METRICS", "L21503-UI", "L21501-PLAN", "L21501-CORRECT", "L21501-UI",
    "L21502-CORRECTION", "L21502-LIFECYCLE", "L21502-RECOVERY", "L21502-PRACTICE", "L21502-UI"],
  releaseScope: "L2-certification-remediation-governance-and-operations-controlled",
  publicConsumer: false,
  timeoutMs: 600000,
};

const firstBatchGoalAssertions = ["L20801-GOAL-FENCE", "L20801-HISTORICAL-GOAL"];
const firstBatchScopeAssertions = ["L20801-SELF", "L20801-CLOSED", "L20801-ROLES",
  "L20801-OLD-MOCK", ...firstBatchGoalAssertions];
const firstBatchRegression = {
  files: ["tests/tool-evidence.test.ts", "tests/first-batch.test.ts", "tests/question-bank.test.ts",
    "tests/online-retirement.test.ts", "tests/ui/downloads.test.tsx", "tests/first-retests.test.ts",
    "tests/operations.test.ts", "tests/recovery.test.ts"],
  assertions: ["L20802-JOURNEY", "L20802-RECOVERY", ...firstBatchScopeAssertions,
    "L20802-EMPTY", "L20802-RETIRE", "L20802-ROLLBACK", "L20802-FIRST-BATCH",
    "L20802-ORIGINAL", "L20802-ONLINE-PUBLISH", "L20802-DOWNLOAD-UI",
    "L20603-LEASE", "L20603-REVOKE", "L20603-EVIDENCE", "F0801-IDENTITY"],
  releaseScope: "L2-online-first-batch-cross-application-regression-controlled",
  publicConsumer: true,
  timeoutMs: 600000,
};
const learnCourseChecks = courseCoverage.tests.filter(({ application }) => application === "learn");
const firstBatchClosure = { ...firstBatchRegression,
  files: [...firstBatchRegression.files, ...new Set(learnCourseChecks.map(({ file }) => file))],
  assertions: [...firstBatchRegression.assertions, ...learnCourseChecks.map(({ id }) => id)],
  releaseScope: "L2-online-first-batch-frozen-candidate-controlled",
};
const i01Suites = [
  ["01", "target", ["L2I0101-APPROVED-TARGET"]],
  ["02", "delivery", ["L2I0102-EXACT-FLEET", "L2I0102-LEARN-PG", "L2I0102-TOOL-PG"]],
  ["03", "runtime", ["L2I0103-HTTPS", "L2I0103-ORIGINAL", "L2I0103-SSO-LOGOUT"]],
].map(([step, file, assertions]) => [
  "L2-I01-" + step,
  { files: ["tests/integration/" + file + ".test.ts"], assertions, timeoutMs: 300000 },
]);
const stageEvidenceSuite = (directory, groups) => ({
  files: groups.map(group => `tests/${directory}/${group}.test.ts`),
  assertions: groups.map(group => "L2-TARGET-" + group.toUpperCase()),
});
const adpCourseWorkflow = {
  files: ["tests/adp-fde-workflow.test.ts", "tests/adp-fde-course.test.ts",
    "tests/adp-fde-sample.test.ts", "tests/first-batch.test.ts"],
  assertions: ["L20703-ASSESS", "L20703-PRACTICE", "L20702-CONTENT",
    "L20702-BLUEPRINT", "L20702-DELIVERY", "L20702-PERSIST", "L20701-IMPORT",
    "L20801-CLOSED"],
  releaseScope: "L2-adp-fde-course-workflow-controlled",
  publicConsumer: false,
  timeoutMs: 900000,
};

export const suites = {
  F: {
    "L2-F07": adpCourseWorkflow,
    "L2-F07-03": adpCourseWorkflow,
    "L2-F07-01": {
      files: ["tests/adp-fde-sample.test.ts", "tests/first-batch.test.ts"],
      assertions: ["L20701-IMPORT", "L20701-READ", "L20701-PRACTICE", "L20701-TASK", "L20801-CLOSED"],
      releaseScope: "L2-adp-fde-sample-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F07-02": {
      files: ["tests/adp-fde-course.test.ts", "tests/adp-fde-sample.test.ts", "tests/first-batch.test.ts"],
      assertions: ["L20702-CONTENT", "L20702-BLUEPRINT", "L20702-DELIVERY", "L20702-PERSIST",
        "L20701-IMPORT", "L20801-CLOSED"],
      releaseScope: "L2-adp-fde-full-content-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F08": firstBatchClosure,
    "L2-F08-03": firstBatchClosure,
    "L2-F08-02": firstBatchRegression,
    "L2-F08-01": {
      files: ["tests/first-batch.test.ts", "tests/question-bank.test.ts"],
      assertions: firstBatchScopeAssertions,
      releaseScope: "L2-first-batch-scope-and-common-workflows-controlled",
      publicConsumer: true,
      timeoutMs: 600000,
    },
    "L2-F15": certificationOperations,
    "L2-F15-03": certificationOperations,
    "L2-F15-02": {
      files: ["tests/question-bank.test.ts", "tests/ui/question-corrections.test.tsx", "tests/recovery.test.ts"],
      assertions: ["L21502-CORRECTION", "L21502-LIFECYCLE", "L21502-RECOVERY", "L21502-PRACTICE", "L21502-UI",
        "L21501-CORRECT", "L21402-ORDER", "L21403-SCOPE", "L21203-SNAPSHOT"],
      releaseScope: "L2-question-correction-impact-and-lifecycle-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F15-01": {
      files: ["tests/question-bank.test.ts", "tests/ui/assessment-remediation.test.tsx", ...deliveryFiles],
      assertions: ["L21501-PLAN", "L21501-CORRECT", "L21501-UI", "L21403-REVIEW", ...deliveryAssertions],
      releaseScope: "L2-assessment-remediation-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F14": {
      files: [...mockReportFiles, "tests/ui/mock-delivery.test.tsx"],
      assertions: [...mockSnapshotAssertions, ...mockDeliveryAssertions, ...mockReportAssertions],
      releaseScope: "L2-timed-mock-assessment-package-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F14-03": {
      files: mockReportFiles,
      assertions: mockReportAssertions,
      releaseScope: "L2-owner-mock-report-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F14-02": {
      files: ["tests/question-bank.test.ts", "tests/ui/mock-delivery.test.tsx"],
      assertions: [...mockSnapshotAssertions, ...mockDeliveryAssertions],
      releaseScope: "L2-timed-mock-delivery-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F14-01": {
      files: ["tests/question-bank.test.ts"],
      assertions: mockSnapshotAssertions,
      releaseScope: "L2-fixed-mock-snapshot-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F13": {
      files: ["tests/question-bank.test.ts", "tests/ui/practice-session.test.tsx"],
      assertions: ["L21301-RESUME", "L21301-MODES", "L21301-ACCESS", "L21301-UI", "L21302-REPORT", "L21303-REVIEW"],
      releaseScope: "L2-personal-practice-report-and-review-package-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F13-02": {
      files: ["tests/question-bank.test.ts"],
      assertions: ["L21302-REPORT"],
      releaseScope: "L2-personal-practice-performance-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F13-01": {
      files: ["tests/question-bank.test.ts", "tests/ui/practice-session.test.tsx"],
      assertions: ["L21301-RESUME", "L21301-MODES", "L21301-ACCESS", "L21301-UI"],
      releaseScope: "L2-personal-diagnostic-practice-sessions-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F12": {
      files: ["tests/certification.test.ts", "tests/prerequisites.test.ts", "tests/question-bank.test.ts", "tests/ui/question-bank.test.tsx"],
      assertions: [
        "L21201-SOURCE", "L21201-INVALID", "L21201-MAPPING", "L21201-EXTENSION", "L21201-AUTH",
        "L21202-IMPORT", "L21202-REVIEW", "L21202-VISIBILITY", "L21202-HTTP", "L21202-UI",
        "L21203-QUOTAS", "L21203-ISOLATION", "L21203-SNAPSHOT",
      ],
      releaseScope: "L2-certification-and-question-bank-package-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F12-02": {
      files: ["tests/question-bank.test.ts", "tests/ui/question-bank.test.tsx"],
      assertions: ["L21202-IMPORT", "L21202-REVIEW", "L21202-VISIBILITY", "L21202-HTTP", "L21202-UI"],
      releaseScope: "L2-question-bank-revisions-import-review-and-visibility-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F12-01": {
      files: ["tests/certification.test.ts", "tests/prerequisites.test.ts"],
      assertions: ["L21201-SOURCE", "L21201-INVALID", "L21201-MAPPING", "L21201-EXTENSION", "L21201-AUTH"],
      releaseScope: "L2-certification-specification-and-resource-mapping-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F06-03": {
      files: deliveryFiles,
      assertions: deliveryAssertions,
      releaseScope: "L2-persistent-retest-delivery-and-practice-comparison-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F06": {
      files: [...deliveryFiles, "tests/ui/reviews.test.tsx"],
      assertions: [
        "L20601-OWNER", "L20601-FINAL", "L20601-STALE", "L20601-UI",
        "L20602-TIME", "L20602-LIFECYCLE", "L20602-REPLAN", "L20602-UI",
        ...deliveryAssertions,
      ],
      releaseScope: "L2-retest-package-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F06-02": {
      files: ["tests/first-retests.test.ts", "tests/ui/reviews.test.tsx"],
      assertions: ["L20602-TIME", "L20602-LIFECYCLE", "L20602-REPLAN", "L20602-UI"],
      releaseScope: "L2-first-retest-personal-scheduling-and-revision-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F06-01": {
      files: ["tests/first-retests.test.ts", "tests/ui/reviews.test.tsx"],
      assertions: ["L20601-OWNER", "L20601-FINAL", "L20601-STALE", "L20601-UI"],
      releaseScope: "L2-first-retest-owner-confirmation-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F03-02": {
      files: ["tests/reviews.test.ts", "tests/ui/reviews.test.tsx"],
      assertions: [
        "L20302-BOOT",
        "L20302-RULE",
        "L20302-MENTOR",
        "L20302-DECISION",
        "L20302-SLA",
        "L20302-PRIVACY",
        "L20302-CORRECTION",
        "L20302-REASSIGN",
        "L20302-REVOKE",
        "L20302-REFS",
        "L20302-INITIAL",
        "L20302-POLICY",
        "L20302-FROZEN",
        "L20302-SCOPE",
        "L20302-ROLLBACK",
        "L20302-CALENDAR",
        "L20302-DST",
        "L20302-PERSONAL",
        "L20302-ACCOUNT",
        "L20302-RECOVERY",
        "L20302-REPLAY-ERASE",
        "L20302-EXPORT",
        "L20302-IDEMPOTENT-MIGRATION",
        "L20302-CLOCK",
        "L20302-RULE-CORRECTION",
        "L20302-CONTENT",
        "L20302-SQL",
        "L20302-FILES",
        "L20302-HTTP",
        "L20302-PERSONAL-SLA",
        "L20302-LATE",
        "L20302-NO-SELF",
        "L20302-OWNER-STOP",
        "L20302-GOAL-DELETE",
        "L20302-SUBMISSION",
        "L20302-REAL-BOUNDARY",
        "L20302-UI-EVIDENCE",
        "L20302-UI-HUMAN",
        "L20302-UI-UNKNOWN",
        "L20302-UI-CAS",
        "L20302-UI-REVOKED",
        "L20302-UI-OWNER",
        "L20302-UI-PERSONAL",
        "L20302-UI-ADMIN",
      ],
      releaseScope:
        "L2-immutable-evidence-decisions-assigned-mentor-private-queue-calendar-sla-and-append-only-corrections-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F03-01": {
      files: [
        "tests/attempts.test.ts",
        "tests/attempt-files.test.ts",
        "tests/ui/attempts.test.tsx",
      ],
      assertions: [
        "L20301-SNAPSHOT",
        "L20301-OWNERSHIP",
        "L20301-DRAFT",
        "L20301-CAS",
        "L20301-SUBMIT",
        "L20301-DECISION",
        "L20301-INCOMPLETE",
        "L20301-FILE",
        "L20301-UPLOAD",
        "L20301-LEASE",
        "L20301-STORAGE",
        "L20301-BUDGET",
        "L20301-CONTENT",
        "L20301-PRIVACY",
        "L20301-SQL",
        "L20301-HTTP",
        "L20301-RESTART",
        "L20301-TYPES",
        "L20301-TYPE-DENY",
        "L20301-BYTES",
        "L20301-BINARY",
        "L20301-STREAM",
        "L20301-LINKS",
        "L20301-UI-SNAPSHOT",
        "L20301-UI-SAVE",
        "L20301-UI-CONFLICT",
        "L20301-UI-IMMUTABLE",
        "L20301-UI-RESTRICT",
        "L20301-UI-AUTH",
        "L20301-ROLLBACK",
        "L20301-FORWARD",
        "L20301-COLLECTOR",
        "L20301-RUNNER",
        "L20301-UNKNOWN",
        "L20301-UI-KNOWN",
        "L20301-PERSONAL",
        "L20301-PERSONAL-SNAPSHOT",
        "L20301-PERSONAL-PRIVACY",
        "L20301-UI-PERSONAL",
        "L20301-UPGRADE",
      ],
      releaseScope:
        "L2-personal-attempt-frozen-conditions-original-drafts-bounded-private-files-and-immutable-submission-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },

    "L2-F02-03": {
      files: [
        "tests/continuation-recovery.test.ts",
        "tests/continuation-recovery-storage.test.ts",
        "tests/ui/continuation-recovery.test.tsx",
      ],
      assertions: [
        "L20203-INITIAL",
        "L20203-PAUSE",
        "L20203-PAUSED",
        "L20203-RESUME",
        "L20203-OLD-DEVICE",
        "L20203-MULTI-SAVE",
        "L20203-MULTI-PAUSE",
        "L20203-REPLAY",
        "L20203-PAUSE-REPLAY",
        "L20203-QUERY",
        "L20203-UNKNOWN-CONTENT",
        "L20203-IDENTITY",
        "L20203-ROLLBACK",
        "L20203-VALIDATION",
        "L20203-RIGHTS",
        "L20203-RESULT",
        "L20203-EXPORT",
        "L20203-ERASE",
        "L20203-FORWARD",
        "L20203-SQL",
        "L20203-HTTP",
        "L20203-RESTART",
        "L20203-TRANSACTION",
        "L20203-PRIVACY-REPLAY",
        "L20203-LEGACY",
        "L20203-RUNNER",
        "L20203-RECOVERY-SCOPE",
        "L20203-RECOVERY-BOUNDS",
        "L20203-RECOVERY-REQUEST",
        "L20203-RECOVERY-LOGOUT",
        "L20203-UI-PAUSE",
        "L20203-UI-CONFLICT",
        "L20203-UI-ACK",
        "L20203-UI-NOTFOUND",
        "L20203-UI-RESTORE",
        "L20203-UI-PENDING-RESTORE",
        "L20203-UI-AUTH",
      ],
      releaseScope:
        "L2-account-pause-resume-stale-client-conflict-and-interrupted-save-recovery-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F02-02": {
      files: ["tests/continuation.test.ts", "tests/ui/continuation.test.tsx"],
      assertions: [
        "L20202-STABLE",
        "L20202-OWNER",
        "L20202-CORRECTION",
        "L20202-COMPLETION",
        "L20202-RETEST",
        "L20202-ADDED",
        "L20202-SEMANTICS",
        "L20202-HUMAN",
        "L20202-REVOKED",
        "L20202-VALIDATION",
        "L20202-CAS",
        "L20202-RIGHTS",
        "L20202-EXPORT",
        "L20202-ERASURE",
        "L20202-FORWARD",
        "L20202-SQL",
        "L20202-HTTP",
        "L20202-RESTART",
        "L20202-CORRECT-RESULT",
        "L20202-NEGATIVE",
        "L20202-PRIVACY-REPLAY",
        "L20202-RUNNER",
        "L20202-LOCKED",
        "L20202-UI-ACCOUNT",
        "L20202-UI-CONFLICT",
        "L20202-UI-UNKNOWN",
        "L20202-UI-MASK",
        "L20202-UI-COMPLETE",
        "L20202-UI-POLICY",
      ],
      releaseScope:
        "L2-stable-account-lesson-continuation-required-tasks-and-separate-retests-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F02-01": {
      files: [
        "tests/personal-goals.test.ts",
        "tests/ui/personal-goals.test.tsx",
      ],
      assertions: [
        "L20201-MINIMAL",
        "L20201-PROGRESSIVE",
        "L20201-ORIGINAL",
        "L20201-UNABLE",
        "L20201-MANUAL",
        "L20201-BOUNDS",
        "L20201-OWNER",
        "L20201-ASSOCIATION",
        "L20201-CAS",
        "L20201-IDEMPOTENCY",
        "L20201-LEGACY",
        "L20201-PAGES",
        "L20201-EXPORT",
        "L20201-PRIVACY",
        "L20201-ERASURE",
        "L20201-RECOVERY",
        "L20201-SQL",
        "L20201-HTTP",
        "L20201-PERSIST",
        "L20201-FORWARD",
        "L20201-RUNNER",
        "L20201-UI-MINIMAL",
        "L20201-UI-ORIGINAL",
        "L20201-UI-UNKNOWN",
        "L20201-UI-CONFLICT",
        "L20201-UI-OWNER",
      ],
      releaseScope:
        "L2-manual-personal-goals-time-and-original-baseline-only-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F01-03": {
      files: ["tests/prerequisites.test.ts", "tests/ui/prerequisites.test.tsx"],
      assertions: [
        "L20103-GRAPH",
        "L20103-REFERENCES",
        "L20103-CYCLES",
        "L20103-HIDDEN",
        "L20103-TYPED",
        "L20103-AI",
        "L20103-OWNER",
        "L20103-WITHDRAW",
        "L20103-SOURCE",
        "L20103-CAS",
        "L20103-READERS",
        "L20103-FORWARD",
        "L20103-BOUNDED",
        "L20103-REPLAY",
        "L20103-MENTOR-ABA",
        "L20103-JOBS",
        "L20103-SQL",
        "L20103-HTTP",
        "L20103-RUNNER",
        "L20103-UI-PATH",
        "L20103-UI-CONTRACT",
        "L20103-UI-HELD",
        "L20103-UI-EDITOR",
      ],
      releaseScope:
        "L2-personal-prerequisite-graph-and-result-contracts-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L2-F01-01": {
      files: [
        "tests/self-entitlements.test.ts",
        "tests/ui/self-entitlements.test.tsx",
      ],
      assertions: [
        "L20101-CLAIM",
        "L20101-SEVEN-DAYS",
        "L20101-MANUAL",
        "L20101-REVOKE",
        "L20101-EXPIRY",
        "L20101-ROLE",
        "L20101-IDEMPOTENCY",
        "L20101-POLICY",
        "L20101-PUBLICATION",
        "L20101-PRIVATE",
        "L20101-VALIDATION",
        "L20101-RECOVERY",
        "L20101-FORWARD",
        "L20101-HTTP",
        "L20101-JOB",
        "L20101-SQL",
        "L20101-UI-CLAIM",
        "L20101-UI-UNKNOWN",
        "L20101-UI-EXPIRED",
        "L20101-UI-DENY",
        "L20101-RUNNER",
      ],
      releaseScope: "L2-self-entitlement-only-controlled",
      publicConsumer: false,
      timeoutMs: 600000,
    },
    "L1-F08-03": {
      files: [
        "tests/l1-closure.test.ts",
        "tests/runner.test.ts",
        "tests/atomic-acceptance.test.ts",
        "tests/measurement-preparation.test.ts",
      ],
      assertions: [
        "F0803-ATOMIC",
        "F0803-MEASURE",
        "F0803-LOAD",
        "F0803-SEARCH",
        "F0803-RV",
        "F0803-PENDING",
        "F0803-RUN",
        "F0803-FRESH",
        "F0803-COMMIT",
        "F0803-SCOPE",
        "F0803-FREEZE",
      ],
      releaseScope: "L1-offline-candidate-controlled",
      publicConsumer: true,
      timeoutMs: 600000,
    },
    "L1-F08-02": {
      files: ["tests/delivery.test.ts", "tests/runner.test.ts"],
      assertions: [
        "F0802-SCOPE",
        "F0802-MULTI",
        "F0802-FALLBACK",
        "F0802-MANIFEST",
        "F0802-GATES",
        "F0802-STALE",
        "F0802-CAS",
        "F0802-ROLLBACK",
        "F0802-PROBES",
        "F0802-CLI",
      ],
      releaseScope:
        "L1-offline-delivery-scope-manifest-gates-stale-fencing-compatible-rollback",
      publicConsumer: true,
      timeoutMs: 600000,
    },
    "L1-F08-01": {
      files: [
        "tests/operations.test.ts",
        "tests/production-operations.test.ts",
        "tests/recovery.test.ts",
        "tests/security-archive.test.ts",
        "tests/ui/operations.test.tsx",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0801-R2-INJECT",
        "F0801-R2-CONFIG",
        "F0801-R2-ARCHIVE",
        "F0801-R2-PG",
        "F0801-R2-RESTORE",
        "F0801-R2-MAINTENANCE",
        "F0801-R2-ENTRY",
        "F0801-OPS",
        "F0801-SUPPORT",
        "F0801-EXPORT",
        "F0801-DELETE",
        "F0801-ACCOUNT",
        "F0801-IDENTITY",
        "F0801-ERASE",
        "F0801-RETENTION",
        "F0801-PERMISSIONS",
        "F0801-ORPHAN",
        "F0801-RECOVERY",
        "F0801-DAILY",
        "F0801-IDENTITY-REPLAY",
        "F0801-RESTORE-RESTORED",
        "F0801-FENCE",
        "F0801-BACKUPS",
        "F0801-JOURNAL",
        "F0801-UNKNOWN",
        "F0801-REAL-ARCHIVE",
        "F0801-MAINTENANCE",
        "F0801-UI",
        "F0801-HTTP",
        "F0801-BROWSER",
      ],
      releaseScope:
        "L1-operations-audit-identity-personal-lifecycle-controlled-recovery",
      publicConsumer: true,
      timeoutMs: 600000,
    },
    "L1-F07-03": {
      files: [
        "tests/teaching-publication.test.ts",
        "tests/ui/teaching-package.test.tsx",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0703-PAGES",
        "F0703-FILES",
        "F0703-REHEARSE",
        "F0703-PRIVATE",
        "F0703-FREEZE",
        "F0703-DEPENDENCY",
        "F0703-SELECT",
        "F0703-HTTP",
        "F0703-BROWSER",
      ],
      releaseScope:
        "L1-complete-three-sample-local-publication-and-teaching-rehearsal",
      publicConsumer: true,
    },
    "L1-F07-02": {
      files: [
        "tests/sample-edition.test.ts",
        "tests/ui/sample-checkpoint.test.tsx",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0702-EDITION",
        "F0702-D02",
        "F0702-BRANCH",
        "F0702-D16",
        "F0702-REVOKE",
        "F0702-AUTH",
        "F0702-HOLD",
        "F0702-POLICY",
        "F0702-ROLES",
        "F0702-UI",
        "F0702-HTTP",
        "F0702-BROWSER",
      ],
      releaseScope:
        "L1-independent-learner-edition-and-controlled-input-orchestration",
      publicConsumer: true,
    },
    "L1-F07-01": {
      files: [
        "tests/source-import.test.ts",
        "tests/file-review.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0701-SOURCES",
        "F0701-CLASSIFY",
        "F0701-INTEGRITY",
        "F0701-RIGHTS",
        "F0701-IMPORT",
        "F0701-CAS",
        "F0701-AUTH",
        "F0701-HOLD",
        "F0701-PERSIST",
        "F0701-HTTP",
        "F0701-ORIGINALS",
        "F0701-PAGEFIELD",
      ],
      releaseScope:
        "L1-three-sample-source-inventory-private-import-rights-gaps-original-attachments",
      publicConsumer: true,
    },

    "L1-F06-03": {
      files: [
        "tests/teaching-paths.test.ts",
        "tests/ui/teaching-permissions.test.tsx",
        "tests/ui/protected-route-cache.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0603-DIRECT",
        "F0603-SERIALIZE",
        "F0603-PREFETCH",
        "F0603-REVOKE",
        "F0603-RACE",
        "F0603-PAGEHIDE",
        "F0603-BROWSER",
        "F0603-THUMBNAIL",
        "F0603-COPY",
        "F0603-CACHE",
        "F0603-OFFLINE",
      ],
      releaseScope:
        "L1-complete-teaching-permission-paths-and-actual-offline-package-acceptance",
      publicConsumer: false,
    },
    "L1-F06-02": {
      files: ["tests/documents.test.ts", "tests/runner.test.ts"],
      assertions: [
        "F0602-GENERATE",
        "F0602-APPROVAL",
        "F0602-ROLE",
        "F0602-CURRENT",
        "F0602-FAIL",
        "F0602-SQL",
        "F0602-PERSIST",
        "F0602-EDIT",
        "F0602-STATIC",
        "F0602-HTTP",
      ],
      releaseScope:
        "L1-generated-PDF-Word-provenance-independent-review-role-packages",
      publicConsumer: false,
    },
    "L1-F06-01": {
      files: [
        "tests/reading.test.ts",
        "tests/ui/reading.test.tsx",
        "tests/courses.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0601-LECTURE",
        "F0601-PROJECTION",
        "F0601-RELEASE",
        "F0601-PRACTICE",
        "F0601-CURRENT",
        "F0601-REQUIRED",
        "F0601-REVOKE",
        "F0601-CONFIG",
        "F0601-API",
        "F0601-KEYBOARD",
        "F0601-WINDOW",
        "F0601-POSITION",
        "F0601-CLOCK",
        "F0601-SELF",
        "F0601-FOCUS",
        "F0601-READER",
        "F0601-HTTP",
        "F0601-BROWSER",
      ],
      releaseScope:
        "L1-teacher-reading-dual-window-projection-practice-continuation",
      publicConsumer: true,
    },
    "L1-F05-03": {
      files: [
        "tests/file-lifecycle.test.ts",
        "tests/converter-isolation.test.ts",
        "tests/ui/file-review.test.tsx",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0503-FLOW",
        "F0503-CROSS",
        "F0503-CLASS",
        "F0503-SHARED",
        "F0503-GC",
        "F0503-ORPHAN",
        "F0503-PREVIEW",
        "F0503-FAIL",
        "F0503-SQL",
        "F0503-ISOLATION",
        "F0503-LIMIT",
        "F0503-CONTAINER",
        "F0503-UI",
        "F0503-HTTP",
        "F0503-PERSIST",
        "F0503-FENCE",
      ],
      releaseScope:
        "L1-file-lifecycle-sharing-collection-and-isolated-conversion",
      publicConsumer: false,
    },
    "L1-F05-02": {
      files: [
        "tests/downloads.test.ts",
        "tests/ui/downloads.test.tsx",
        "tests/objects.test.ts",
        "tests/jobs.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0502-HEAD",
        "F0502-RANGE",
        "F0502-AUTH",
        "F0502-TEACHER",
        "F0502-CANCEL-STREAM",
        "F0502-ZIP",
        "F0502-LEASE",
        "F0502-DELEGATE",
        "F0502-INPUT",
        "F0502-REVOKE",
        "F0502-OUTPUT",
        "F0502-PERSIST",
        "F0502-SQL",
        "F0502-UI",
        "F0502-HTTP",
      ],
      releaseScope: "L1-single-file-gateway-and-delegated-ZIP-jobs",
      publicConsumer: false,
    },
    "L1-F05-01": {
      files: [
        "tests/file-review.test.ts",
        "tests/file-review-docx.test.ts",
        "tests/ui/file-review.test.tsx",
        "tests/foundation.test.ts",
        "tests/objects.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0501-CONVERT",
        "F0501-APPROVE",
        "F0501-SCOPE",
        "F0501-NONCE",
        "F0501-ABA",
        "F0501-ROLE-ABA",
        "F0501-FAIL",
        "F0501-SANDBOX",
        "F0501-SQL",
        "F0501-PARSER",
        "F0501-DOCX",
        "F0501-DOCX-CONVERT",
        "F0501-API",
        "F0501-PERSIST",
        "F0501-UI",
        "F0501-HTTP",
      ],
      releaseScope: "L1-current-file-approval-real-local-document-review",
      publicConsumer: false,
    },
    "L1-F04-03": {
      files: [
        "tests/classroom-flow.test.ts",
        "tests/ui/classroom-flow.test.tsx",
        "tests/people.test.ts",
        "tests/classroom.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0403-FLOW",
        "F0403-TWO-CLASSES",
        "F0403-INSTANCE",
        "F0403-REPLAY",
        "F0403-FACT",
        "F0403-SCOPE",
        "F0403-CURRENT",
        "F0403-PERSIST",
        "F0403-UI",
        "F0403-HTTP",
      ],
      releaseScope: "L1-classroom-flow-offline-facts-controlled",
      publicConsumer: true,
    },
    "L1-F04-02": {
      files: [
        "tests/classroom.test.ts",
        "tests/ui/classroom.test.tsx",
        "tests/foundation.test.ts",
        "tests/arrangement.test.ts",
        "tests/publishing.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0402-SESSION",
        "F0402-STAGE",
        "F0402-BINDING",
        "F0402-APPROVAL",
        "F0402-ABA",
        "F0402-FILE",
        "F0402-HIDE",
        "F0402-CURRENT",
        "F0402-CAS",
        "F0402-ISOLATION",
        "F0402-SQL",
        "F0402-PUBLISH",
        "F0402-TOMBSTONE",
        "F0402-REQUIRED",
        "F0402-API",
        "F0402-DURABLE",
        "F0402-PURPOSE",
        "F0402-TRANSITION",
        "F0402-FIXTURE",
        "F0402-UI",
        "F0402-HTTP",
      ],
      releaseScope: "L1-classroom-session-staged-materials-controlled",
      publicConsumer: true,
    },
    "L1-F04-01": {
      files: [
        "tests/people.test.ts",
        "tests/ui/people.test.tsx",
        "tests/auth.test.ts",
        "tests/runner.test.ts",
        "tests/foundation.test.ts",
      ],
      assertions: [
        "F0401-INVITE",
        "F0401-AUTH",
        "F0401-PROJECTION",
        "F0401-REVOKE",
        "F0401-CLASS",
        "F0401-ALUMNI",
        "F0401-TEACHER",
        "F0401-DUTIES",
        "F0401-ROLE-INVITE",
        "F0401-POLICY",
        "F0401-SQL",
        "F0401-API",
        "F0401-UI",
        "F0401-HTTP",
      ],
      releaseScope: "L1-course-duties-class-invitations-controlled",
      publicConsumer: false,
    },
    "L1-F03-03": {
      files: [
        "tests/arrangement.test.ts",
        "tests/ui/arrangement.test.tsx",
        "tests/publishing.test.ts",
        "tests/courses.test.ts",
        "tests/network.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0303-EDIT",
        "F0303-SQL",
        "F0303-INPUT",
        "F0303-SHARED",
        "F0303-CURRENT",
        "F0303-DERIVED",
        "F0303-COMPOSITE",
        "F0303-REFERENCE",
        "F0303-HISTORY",
        "F0303-AUTH",
        "F0303-REGENERATE",
        "F0303-PROVENANCE",
        "F0303-TRIAL",
        "F0303-UI",
        "F0303-READER",
        "F0303-HIDDEN",
      ],
      releaseScope: "L1-course-arrangement-current-dependency-controlled",
      publicConsumer: true,
    },

    "L1-F03-02": {
      files: [
        "tests/publishing.test.ts",
        "tests/ui/publishing.test.tsx",
        "tests/courses.test.ts",
        "tests/foundation.test.ts",
        "tests/network.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0302-ATOMIC",
        "F0302-AUDIENCE",
        "F0302-PREVIEW",
        "F0302-REVIEW",
        "F0302-FINGERPRINT",
        "F0302-CONFLICT",
        "F0302-NONCE",
        "F0302-POLICY",
        "F0302-REUSE",
        "F0302-ROLLBACK",
        "F0302-FORMAL",
        "F0302-AUTH",
        "F0302-PREPARE",
        "F0302-PERSIST",
        "F0302-API",
        "F0302-UI",
        "F0302-OUTPUT",
        "F0302-REVOKE",
        "F0302-MEDIA",
      ],
      releaseScope: "L1-course-review-atomic-publish-controlled",
      publicConsumer: true,
    },
    "L1-F03-01": {
      files: [
        "tests/courses.test.ts",
        "tests/ui/courses.test.tsx",
        "tests/network.test.ts",
        "tests/runner.test.ts",
      ],
      assertions: [
        "F0301-CONFIG",
        "F0301-ID",
        "F0301-CLEAN",
        "F0301-DRAFT",
        "F0301-AUTH",
        "F0301-SQL",
        "F0301-DTO",
        "F0301-CURRENT",
        "F0301-API",
        "F0301-UI",
        "F0301-PUBLIC",
      ],
      releaseScope: "L1-course-configuration-draft-public-synthetic",
      publicConsumer: true,
    },
    "L1-F02": {
      files: foundationFiles,
      assertions: [
        "F0201-SSR",
        "F0201-AUTH",
        "F0201-API",
        "F0201-BOUNDARY",
        "F0201-CLIENT",
        "F0201-LOCK",
        "F0202-SQL",
        "F0202-TX",
        "F0202-ACCESS",
        "F0202-RDS-ERROR",
        "F0202-STS",
        "F0202-OBJECT",
        "F0202-JOB",
        "F0202-BOUNDARY",
        "F0203-RUNNER",
        "F0203-MODE",
        "F0203-COLLECTION",
        "F0203-DEPLOY",
        "F0203-PERSISTENCE",
      ],
    },
  },
  I: Object.fromEntries([
    ...i01Suites,
    ...["L2-I02", "L2-I02-01", "L2-I02-02", "L2-I02-03"].map(task =>
      [task, stageEvidenceSuite("integration", groups[task])]),
    ["L2-I01", {
      files: i01Suites.flatMap(([, suite]) => suite.files),
      assertions: i01Suites.flatMap(([, suite]) => suite.assertions),
      timeoutMs: 420000,
    }],
  ]),
  P: Object.fromEntries(["L2-P01", "L2-P02"].map(task =>
    [task, stageEvidenceSuite("performance", groups[task])])),
  RELEASE: { "L2-RELEASE": stageEvidenceSuite("release", groups["L2-RELEASE"]) },
};
// Package receipt includes every registered F03 assertion, not just 03's checks.
suites.F["L1-F03"] = {
  files: [
    ...new Set(
      ["L1-F03-01", "L1-F03-02", "L1-F03-03"].flatMap(
        (id) => suites.F[id].files,
      ),
    ),
  ],
  assertions: [
    ...new Set(
      ["L1-F03-01", "L1-F03-02", "L1-F03-03"].flatMap(
        (id) => suites.F[id].assertions,
      ),
    ),
  ],
  releaseScope: "L1-course-configuration-review-arrangement-current",
  publicConsumer: true,
};
// Package review is the union of all registered F04 slices.
suites.F["L1-F04"] = {
  files: [
    ...new Set(
      ["L1-F04-01", "L1-F04-02", "L1-F04-03"].flatMap(
        (id) => suites.F[id].files,
      ),
    ),
  ],
  assertions: [
    ...new Set(
      ["L1-F04-01", "L1-F04-02", "L1-F04-03"].flatMap(
        (id) => suites.F[id].assertions,
      ),
    ),
  ],
  releaseScope: "L1-classroom-invitations-delivery-offline-facts-controlled",
  publicConsumer: true,
};
suites.F["L1-F05"] = {
  files: [
    ...new Set(
      ["L1-F05-01", "L1-F05-02", "L1-F05-03"].flatMap(
        (id) => suites.F[id].files,
      ),
    ),
  ],
  assertions: [
    ...new Set(
      ["L1-F05-01", "L1-F05-02", "L1-F05-03"].flatMap(
        (id) => suites.F[id].assertions,
      ),
    ),
  ],
  releaseScope:
    "L1-file-review-download-ZIP-sharing-collection-isolation-controlled",
  publicConsumer: false,
};
suites.F["L1-F06"] = {
  files: [
    ...new Set(
      ["L1-F06-01", "L1-F06-02", "L1-F06-03"].flatMap(
        (id) => suites.F[id].files,
      ),
    ),
  ],
  assertions: [
    ...new Set(
      ["L1-F06-01", "L1-F06-02", "L1-F06-03"].flatMap(
        (id) => suites.F[id].assertions,
      ),
    ),
  ],
  releaseScope:
    "L1-classroom-reading-generated-role-documents-and-complete-offline-permission-acceptance",
  publicConsumer: true,
};
suites.F["L1-F07"] = {
  files: [
    ...new Set(
      ["L1-F07-01", "L1-F07-02", "L1-F07-03"].flatMap(
        (id) => suites.F[id].files,
      ),
    ),
  ],
  assertions: [
    ...new Set(
      ["L1-F07-01", "L1-F07-02", "L1-F07-03"].flatMap(
        (id) => suites.F[id].assertions,
      ),
    ),
  ],
  releaseScope:
    "L1-complete-three-sample-source-learner-publication-and-controlled-rehearsal",
  publicConsumer: true,
};
suites.F["L1-F08"] = {
  files: [
    ...new Set(
      ["L1-F08-01", "L1-F08-02", "L1-F08-03"].flatMap(
        (id) => suites.F[id].files,
      ),
    ),
  ],
  assertions: [
    ...new Set(
      ["L1-F08-01", "L1-F08-02", "L1-F08-03"].flatMap(
        (id) => suites.F[id].assertions,
      ),
    ),
  ],
  releaseScope: "L1-offline-candidate-controlled",
  publicConsumer: true,
  timeoutMs: 600000,
};
export function requireMode(stage, env, task) {
  if (groups[task] && (env.LEARN_FIXTURE_DIRECTORY || env.LEARN_TEST_CHECKOUT || env.NODE_OPTIONS))
    throw Error("REAL_STAGE_REFUSES_FIXTURE_OR_OVERRIDES");
  if (stage === "F") {
    if (env.NODE_ENV === "production")
      throw new Error("F_REQUIRES_NONPRODUCTION_LAUNCHER");
    if (env.LEARN_ADAPTER_MODE && env.LEARN_ADAPTER_MODE !== "fixture")
      throw new Error("F_REQUIRES_FIXTURE");
  } else if (env.LEARN_ADAPTER_MODE !== "real" || env.LEARN_LOCAL_FIXTURE)
    throw new Error("STAGE_REQUIRES_EXPLICIT_REAL");
}
export function requiredReceipts(stage, task) {
  const phase = task.slice(0, 2);
  const list = [];
  if (stage === "I") {
    list.push(`${phase}-G-F`);
    if (/^L[123]-I02(?:-0[123])?$/.test(task)) list.push(`${phase}-I01`);
  }
  if (stage === "P") {
    list.push(`${phase}-G-I`);
    if (task.endsWith("P02")) list.push(`${phase}-P01`);
  }
  if (stage === "RELEASE") {
    if (task === "L2-RELEASE") list.push("L2-G-F", "L2-G-I");
    list.push(`${phase}-G-P`);
  }
  if (phase === "L3" && stage !== "F") list.push("L2-RELEASE");
  return list;
}
export function validateAdmission(stage, task, receipt, context) {
  if (
    !receipt ||
    receipt.version !== 1 ||
    receipt.task !== task ||
    receipt.stage !== stage ||
    receipt.candidateSha !== context.sha ||
    context.dirty
  )
    throw new Error("CANDIDATE_NOT_ADMITTED");
  for (const field of ["environmentDigest", "configDigest", "releaseScope"])
    if (typeof receipt[field] !== "string" || !receipt[field])
      throw new Error("MISSING_CANDIDATE_FIELD");
  const prebuild =
    context.prebuild === true && stage === "I" && /-I01(?:-0[123])?$/.test(task);
  if (!prebuild && !/^sha256:[a-f0-9]{64}$/.test(receipt.imageDigest ?? ""))
    throw new Error("MISSING_IMAGE_DIGEST");
  for (const id of requiredReceipts(stage, task)) {
    const gate = receipt.receipts?.[id];
    if (
      !gate ||
      gate.result !== (id.includes("-G-") ? "PASS" : "DONE") ||
      typeof gate.evidence !== "string" ||
      !gate.evidence
    )
      throw new Error("MISSING_ADMISSION_RECEIPT:" + id);
    if (context.checkEvidence && !context.checkEvidence(id, gate))
      throw new Error("INVALID_ADMISSION_EVIDENCE:" + id);
    if (id.endsWith("RELEASE") && id.slice(0, 2) !== task.slice(0, 2)) {
      if (!context.isAncestor(gate.sha, context.sha))
        throw new Error("BASE_RELEASE_NOT_INCLUDED");
    } else if (id.endsWith("-G-F")) {
      // F freezes code; it cannot certify an image or real cloud environment
      // which is prepared for the first time only after this gate.
      if (gate.sha !== context.sha)
        throw new Error("STALE_ADMISSION_RECEIPT:" + id);
    } else if (task === "L2-RELEASE") {
      // Production has its own approved target binding. I and P must agree
      // on the rehearsal binding and the identical promoted artifact set.
      const integration = receipt.receipts["L2-G-I"];
      if (gate.sha !== context.sha || gate.imageDigest !== receipt.imageDigest ||
          !/^[a-f0-9]{64}$/.test(gate.environmentDigest ?? "") ||
          !/^[a-f0-9]{64}$/.test(gate.configDigest ?? "") ||
          gate.environmentDigest === receipt.environmentDigest ||
          gate.environmentDigest !== integration.environmentDigest ||
          gate.configDigest !== integration.configDigest)
        throw new Error("STALE_ADMISSION_RECEIPT:" + id);
    } else if (
      gate.sha !== context.sha ||
      gate.environmentDigest !== receipt.environmentDigest ||
      gate.imageDigest !== receipt.imageDigest ||
      gate.configDigest !== receipt.configDigest
    )
      throw new Error("STALE_ADMISSION_RECEIPT:" + id);
  }
  return receipt;
}
suites.F["L2-F01"] = {
  files: [
    ...new Set(
      ["01", "03"].flatMap((s) => suites.F["L2-F01-" + s].files),
    ),
  ],
  assertions: ["01", "03"].flatMap(
    (s) => suites.F["L2-F01-" + s].assertions,
  ),
  releaseScope:
    "L2-personal-entitlements-prerequisite-contracts-controlled",
  publicConsumer: false,
  timeoutMs: 600000,
};
suites.F["L2-F02"] = {
  files: [
    ...new Set(
      ["01", "02", "03"].flatMap((n) => suites.F["L2-F02-" + n].files),
    ),
  ],
  assertions: ["01", "02", "03"].flatMap(
    (n) => suites.F["L2-F02-" + n].assertions,
  ),
  releaseScope:
    "L2-manual-goals-original-baselines-account-continuation-pause-recovery-controlled",
  publicConsumer: false,
  timeoutMs: 600000,
};
const attemptTransitionsSuite = {
  files: ["tests/attempt-transitions.test.ts"],
  assertions: [
    "L20303-ORDINARY",
    "L20303-MIGRATE",
    "L20303-STALE",
    "L20303-LATE",
    "L20303-OFFLINE",
    "L20303-REFERENCE",
    "L20303-FORWARD",
    "L20303-HISTORY",
  ],
  releaseScope:
    "L2-attempt-transitions-historical-feedback-offline-evidence-controlled",
  publicConsumer: false,
  timeoutMs: 600000,
};
suites.F["L2-F03-03"] = attemptTransitionsSuite;
const attemptSuites = [
  suites.F["L2-F03-01"],
  suites.F["L2-F03-02"],
  attemptTransitionsSuite,
];
suites.F["L2-F03"] = {
  ...attemptTransitionsSuite,
  files: [...new Set(attemptSuites.flatMap((suite) => suite.files))],
  assertions: attemptSuites.flatMap((suite) => suite.assertions),
  releaseScope:
    "L2-full-immutable-attempts-reviews-transitions-offline-evidence-controlled",
};
export function isRealStageTestFile(file) {
  return /(?:integration|performance)(?:\/|\.test)|(?:^|\/)tests\/release\//.test(file);
}

export function selectSuite(stage, task, registry = suites) {
  if (!["F", "I", "P", "RELEASE"].includes(stage))
    throw new Error("UNKNOWN_STAGE");
  const valid =
    stage === "RELEASE"
      ? /^L[123]-RELEASE$/
      : new RegExp(`^L[123]-${stage}\\d{2}(?:-0[123])?$`);
  if (!valid.test(task ?? "")) throw new Error("UNKNOWN_TASK");
  if (task === "L2-F01-02") throw new Error("MEDIA_ACCEPTANCE_DEFERRED:" + task);
  const canonical =
    stage === "F" ? task.replace(/^(L[123]-F\d{2})-0[123]$/, "$1") : task;
  const suite = registry[stage]?.[task] ?? registry[stage]?.[canonical];
  if (!suite?.files?.length || !suite.assertions?.length)
    throw new Error("MISSING_STAGE_ASSERTIONS:" + task);
  const prefix =
    stage === "I"
      ? "tests/integration/"
      : stage === "P"
        ? "tests/performance/"
        : stage === "RELEASE"
          ? "tests/release/"
          : null;
  if (
    suite.files.some((file) =>
      prefix
        ? !file.startsWith(prefix)
        : isRealStageTestFile(file),
    )
  )
    throw new Error("CROSS_STAGE_SUITE");
  return suite;
}
export function validateTestReport(report, files, assertions = []) {
  if (
    !report ||
    !report.success ||
    !report.numTotalTests ||
    report.numPassedTests !== report.numTotalTests ||
    report.numFailedTests ||
    report.numPendingTests ||
    report.numTodoTests
  )
    throw new Error("EMPTY_FAILED_OR_SKIPPED_TESTS");
  for (const file of files) {
    const result = report.testResults?.find((test) =>
      test.name.replaceAll("\\", "/").endsWith("/" + file),
    );
    if (
      !result ||
      !result.assertionResults?.length ||
      result.assertionResults.some((test) => test.status !== "passed")
    )
      throw new Error("MISSING_OR_SKIPPED_TEST_FILE:" + file);
  }
  const titles = (report.testResults ?? []).flatMap((file) =>
    (file.assertionResults ?? []).map((test) => test.title?.split(" ", 1)[0]));
  if (assertions.some(id => id.startsWith("L2-TARGET-")) &&
      (report.testResults.length !== files.length || titles.length !== assertions.length ||
       report.numTotalTests !== titles.length)) throw Error("UNEXPECTED_STAGE_OBSERVATIONS");
  for (const assertion of assertions) {
    if (titles.filter((title) => title === assertion).length !== 1)
      throw new Error("MISSING_OR_DUPLICATE_STAGE_ASSERTION:" + assertion);
  }
  return report.numTotalTests;
}
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
