import type {
  DragOrderQuestionDescriptor,
  DragOrderQuestionProps,
} from "../types/public-types";

export function createDragOrderQuestionDescriptor(
  props: DragOrderQuestionProps,
): DragOrderQuestionDescriptor {
  return {
    itemCount: props.items.length,
    lockedCount: props.lockedItems.length,
    verticalList: props.verticalList,
    showNumbers: props.showNumbers,
    maxAttempts: props.maxAttempts,
  };
}
