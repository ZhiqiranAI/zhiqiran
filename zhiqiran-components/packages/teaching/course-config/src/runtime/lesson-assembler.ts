import type {
  AssembledLessonPlan,
  AssembledLessonScene,
  AssembleLessonOptions,
  CourseTemplate,
  LessonSceneComponentConfig,
  LessonSceneConfig,
} from "../types/public-types";
import { validateCourseTemplate } from "./template-validator";

function fallbackScene(template: CourseTemplate): LessonSceneConfig {
  return {
    sceneId: template.entrySceneId ?? "scene-1",
    sceneType: "lesson-scene",
    title: template.title,
    componentOrder: [...template.componentIds],
    components: template.componentIds.map((componentId) => ({
      componentId,
      componentType: "knowledge_card",
    })) as LessonSceneComponentConfig[],
  };
}

function buildSceneSequence(
  scenes: readonly LessonSceneConfig[],
  entrySceneId: string,
  preferDeclaredSceneOrder: boolean,
): readonly LessonSceneConfig[] {
  if (preferDeclaredSceneOrder) {
    return [...scenes];
  }

  const sceneMap = new Map(scenes.map((scene) => [scene.sceneId, scene]));
  const visited = new Set<string>();
  const sequence: LessonSceneConfig[] = [];
  let currentId: string | undefined = entrySceneId;

  while (currentId && !visited.has(currentId)) {
    const scene = sceneMap.get(currentId);
    if (!scene) {
      break;
    }
    sequence.push(scene);
    visited.add(currentId);
    currentId = scene.nextSceneId;
  }

  for (const scene of scenes) {
    if (!visited.has(scene.sceneId)) {
      sequence.push(scene);
    }
  }

  return sequence;
}

function assembleScene(scene: LessonSceneConfig): AssembledLessonScene {
  const componentMap = new Map((scene.components ?? []).map((component) => [component.componentId, component]));
  return {
    sceneId: scene.sceneId,
    sceneType: scene.sceneType ?? "lesson-scene",
    title: scene.title,
    nextSceneId: scene.nextSceneId,
    metadata: scene.metadata,
    componentSequence: scene.componentOrder.map((componentId) => {
      const component = componentMap.get(componentId);
      return (
        component ?? {
          componentId,
          componentType: "knowledge_card",
        }
      );
    }),
  };
}

export function assembleLessonFromTemplate(
  template: CourseTemplate,
  options: AssembleLessonOptions = {},
): AssembledLessonPlan {
  const validation = validateCourseTemplate(template);
  if (!validation.valid) {
    throw new Error(validation.issues.map((item) => item.message).join("；"));
  }

  const scenes = template.scenes && template.scenes.length > 0 ? template.scenes : [fallbackScene(template)];
  const entrySceneId = template.entrySceneId ?? scenes[0]!.sceneId;
  const orderedScenes = buildSceneSequence(
    scenes,
    entrySceneId,
    options.preferDeclaredSceneOrder ?? false,
  ).map(assembleScene);

  return {
    templateId: template.templateId,
    title: template.title,
    version: template.version ?? "1.0.0",
    scenes: orderedScenes,
    sceneSequence: orderedScenes.map((scene) => scene.sceneId),
    componentSequence: orderedScenes.flatMap((scene) => scene.componentSequence),
    entrySceneId,
  };
}
