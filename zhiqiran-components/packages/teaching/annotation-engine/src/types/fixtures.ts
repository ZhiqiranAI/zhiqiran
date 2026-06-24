import type { AnnotationRecord } from "./public-types";

export interface AnnotationEngineFixtureRecord {
  readonly title: string;
  readonly annotations: readonly AnnotationRecord[];
}
