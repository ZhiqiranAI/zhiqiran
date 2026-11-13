export const rv04Scope: "L1-I02-02/RV04";
export const rv07ClosedScope: "L1-I02-02/RV07-CLOSED";
export type RV04Actor = "editor" | "reviewer" | "publisher" | "teacher" | "active-1" | "active-2" | "alumni";
export type RV04Job = {
  version: "A" | "B";
  cohort: string;
  jobId: string;
  requestId: string;
  generation: number;
  key: string;
};
export type RV04Input = {
  version: "A" | "B" | "teacher";
  pdf: Buffer;
  source: string;
  fileSha256: string;
  sourceSha256: string;
  key: string;
  permitSha256: string;
};
export type RV04Admission = {
  result: "ADMISSION_VALIDATED_NOT_RUN";
  candidateSha: string;
  releaseScope: typeof rv04Scope | typeof rv07ClosedScope;
  profile: "SYNTHETIC_OFFLINE" | "FORMAL";
  formalResult: "NOT_RUN";
  scope: { inputPrefix: string; assertions: string[]; formalRunner: { testFile: string; timeoutMs: number } };
  resources: {
    courseId: string;
    offeringId: string;
    runId: string;
    rdsHost: string;
    database: string;
    bucket: string;
    dbLogins: Record<"owner" | "web" | "zipWorker", string>;
    cohorts: { slot: string; classId: string }[];
    pdfKeys: string[];
    packageJobs: RV04Job[];
  };
  inputs: RV04Input[];
  startsAt: string;
  runnerStopsAt: string;
  cleanupEndsAt: string;
};
export type RV04LocalAdmission = RV04Admission & { profile: "SYNTHETIC_OFFLINE" };
export type RV04FormalAdmission = RV04Admission & {
  profile: "FORMAL";
  config: {
    origin: string;
    authOrigin: string;
    authCaSha256?: string;
    actors: Record<RV04Actor, string>;
    previewDisabled: true;
    historicalPageSha256: string;
    resourceMarker: string;
    ossRegion: string;
    ossEndpoint: string;
  };
  allKeys: string[];
  ossIdentities: Record<"intake" | "web" | "zipWorker" | "cleanup", string>;
  teacher: RV04Input;
  ca: string;
  approvalSha256: string;
  environmentDigest: string;
};
type Call = {
  admission: string;
  receipt: unknown;
  sha: string;
  dirty: boolean;
  env: NodeJS.ProcessEnv;
  validateOnly: false;
  verifyFrozen: (bundle: string) => unknown;
};
export function readRV04Admission(input: Call & { localRun: true }): RV04LocalAdmission;
export function readRV04Admission(input: Call & { localRun?: false }): RV04FormalAdmission;
