import { createComponentState } from "./definition-helpers";
import { FEEDBACK_LAB_COMPONENTS } from "./feedback-definitions";
import { MATH_LAB_COMPONENTS } from "./math-definitions";
import { QUESTION_LAB_COMPONENTS } from "./question-definitions";
import type {
  LabComponentDefinition,
  LabComponentGroup,
  LabComponentId,
  LabComponentState,
} from "./types";

export const LAB_GROUP_ORDER: readonly LabComponentGroup[] = [
  "教学辅助",
  "题目作答",
  "函数代数",
  "微积分",
  "统计数据",
  "几何实验",
] as const;

const QUESTION_FEEDBACK_COMPONENTS = QUESTION_LAB_COMPONENTS.filter(
  (component) => component.id !== "teaching-assist",
);

export const LAB_COMPONENTS: readonly LabComponentDefinition[] = [
  ...FEEDBACK_LAB_COMPONENTS,
  ...QUESTION_FEEDBACK_COMPONENTS,
  ...MATH_LAB_COMPONENTS,
];

export const LAB_PLAN_COMPONENT_TOTAL = LAB_COMPONENTS.length;

export const LAB_COMPONENT_MAP = Object.fromEntries(
  LAB_COMPONENTS.map((component) => [component.id, component]),
) as Record<LabComponentId, LabComponentDefinition>;

export const LAB_PACKAGE_COUNT = new Set(LAB_COMPONENTS.map((component) => component.packageName)).size;

export const LAB_GROUP_COUNTS = LAB_GROUP_ORDER.map((group) => ({
  group,
  count: LAB_COMPONENTS.filter((component) => component.group === group).length,
}));

export function createInitialLabState(): Record<LabComponentId, LabComponentState> {
  return Object.fromEntries(
    LAB_COMPONENTS.map((component) => [component.id, createComponentState(component)]),
  ) as Record<LabComponentId, LabComponentState>;
}
