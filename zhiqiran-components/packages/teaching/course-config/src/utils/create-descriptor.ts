import type { CourseConfigDescriptor, CourseTemplate } from "../types/public-types";

export function createCourseConfigDescriptor(
  templates: readonly CourseTemplate[],
): CourseConfigDescriptor {
  return {
    templateCount: templates.length,
    sceneCount: templates.reduce((total, template) => total + (template.scenes?.length ?? 0), 0),
    componentCount: templates.reduce((total, template) => total + template.componentIds.length, 0),
  };
}
