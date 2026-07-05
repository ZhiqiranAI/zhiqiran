export type ZhiqishuAskMode = "text_plus" | "animation";

export interface ZhiqishuSessionListItem {
  id: string;
  title: string;
  mode: ZhiqishuAskMode;
  status: string;
  latestQuestion: string | null;
  createdAt: string;
  updatedAt: string;
}
