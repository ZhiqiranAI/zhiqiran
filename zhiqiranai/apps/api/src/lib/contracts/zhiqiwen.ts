export type ZhiqiwenTaskType =
  | "modern_reading"
  | "classical_chinese"
  | "essay_coaching"
  | "language_training";

export interface ZhiqiwenSessionListItem {
  id: string;
  title: string;
  taskType: ZhiqiwenTaskType;
  status: string;
  latestQuestion: string | null;
  createdAt: string;
  updatedAt: string;
}
