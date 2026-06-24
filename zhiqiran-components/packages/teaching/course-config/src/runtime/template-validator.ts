import type {
  CourseTemplate,
  CourseTemplateValidationIssue,
  CourseTemplateValidationResult,
  LessonSceneConfig,
} from "../types/public-types";

function validateScene(
  scene: LessonSceneConfig,
  knownSceneIds: ReadonlySet<string>,
  issues: CourseTemplateValidationIssue[],
): void {
  if (scene.componentOrder.length === 0) {
    issues.push({
      path: `scenes.${scene.sceneId}.componentOrder`,
      message: "场景至少需要一个组件。",
    });
  }

  const sceneComponents = new Set((scene.components ?? []).map((item) => item.componentId));
  for (const componentId of scene.componentOrder) {
    if (scene.components && !sceneComponents.has(componentId)) {
      issues.push({
        path: `scenes.${scene.sceneId}.componentOrder`,
        message: `组件 ${componentId} 未在场景配置中声明。`,
      });
    }
  }

  if (scene.nextSceneId && !knownSceneIds.has(scene.nextSceneId)) {
    issues.push({
      path: `scenes.${scene.sceneId}.nextSceneId`,
      message: `下一场景 ${scene.nextSceneId} 不存在。`,
    });
  }
}

export function validateCourseTemplate(
  template: CourseTemplate,
): CourseTemplateValidationResult {
  const issues: CourseTemplateValidationIssue[] = [];

  if (!template.templateId.trim()) {
    issues.push({
      path: "templateId",
      message: "templateId 不能为空。",
    });
  }

  if (!template.title.trim()) {
    issues.push({
      path: "title",
      message: "title 不能为空。",
    });
  }

  if (template.componentIds.length === 0) {
    issues.push({
      path: "componentIds",
      message: "课程模板至少需要一个组件。",
    });
  }

  const scenes = template.scenes ?? [];
  const sceneIds = new Set<string>();
  for (const scene of scenes) {
    if (sceneIds.has(scene.sceneId)) {
      issues.push({
        path: `scenes.${scene.sceneId}`,
        message: `场景 ${scene.sceneId} 重复定义。`,
      });
    }
    sceneIds.add(scene.sceneId);
  }

  if (scenes.length > 0) {
    const entrySceneId = template.entrySceneId ?? scenes[0]?.sceneId;
    if (!entrySceneId || !sceneIds.has(entrySceneId)) {
      issues.push({
        path: "entrySceneId",
        message: "entrySceneId 必须指向已声明场景。",
      });
    }

    for (const scene of scenes) {
      validateScene(scene, sceneIds, issues);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
