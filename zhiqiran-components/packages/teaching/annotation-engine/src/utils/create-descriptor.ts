import type { AnnotationEngine } from "../types/public-types";

export function createAnnotationEngineDescriptor(engine: AnnotationEngine): {
  readonly annotationCount: number;
  readonly temporaryCount: number;
  readonly aiAnnotationCount: number;
  readonly teacherAnnotationCount: number;
  readonly studentAnnotationCount: number;
} {
  const annotations = engine.getState().annotations;
  return {
    annotationCount: annotations.length,
    temporaryCount: annotations.filter((annotation) => annotation.temporary).length,
    aiAnnotationCount: annotations.filter((annotation) => annotation.authorType === "ai").length,
    teacherAnnotationCount: annotations.filter((annotation) => annotation.authorType === "teacher")
      .length,
    studentAnnotationCount: annotations.filter((annotation) => annotation.authorType === "student")
      .length,
  };
}
