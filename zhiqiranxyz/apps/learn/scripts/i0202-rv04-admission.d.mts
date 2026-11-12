export const rv04Scope: "L1-I02-02/RV04";
export type RV04Job = {
  version: "A" | "B";
  cohort: string;
  jobId: string;
  requestId: string;
  generation: number;
  key: string;
};
export type RV04LocalAdmission = {
  result: "ADMISSION_VALIDATED_NOT_RUN";
  candidateSha: string;
  profile: "SYNTHETIC_OFFLINE";
  formalResult: "NOT_RUN";
  scope: { assertions: string[] };
  resources: {
    courseId: string;
    offeringId: string;
    cohorts: { slot: string; classId: string }[];
    pdfKeys: string[];
    packageJobs: RV04Job[];
  };
  inputs: {
    version: "A" | "B";
    pdf: Buffer;
    source: string;
    fileSha256: string;
    sourceSha256: string;
  }[];
  runnerStopsAt: string;
};
export function readRV04Admission(input: {
  admission: string;
  receipt: unknown;
  sha: string;
  dirty: boolean;
  env: NodeJS.ProcessEnv;
  validateOnly: false;
  localRun: true;
  verifyFrozen: (bundle: string) => never;
}): RV04LocalAdmission;
