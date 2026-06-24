import type { CourseTemplate, CourseTemplateRepository } from "../types/public-types";

function cloneTemplate(template: CourseTemplate): CourseTemplate {
  return JSON.parse(JSON.stringify(template)) as CourseTemplate;
}

export function createInMemoryCourseTemplateRepository(
  templates: readonly CourseTemplate[] = [],
): CourseTemplateRepository {
  const records = new Map(templates.map((template) => [template.templateId, cloneTemplate(template)]));

  return {
    list() {
      return Array.from(records.values(), cloneTemplate);
    },
    get(templateId) {
      const template = records.get(templateId);
      return template ? cloneTemplate(template) : null;
    },
  };
}
