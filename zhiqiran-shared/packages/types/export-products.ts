export interface ExportProductRecord {
  id: string;
  bizModule: string;
  ownerType: string;
  ownerId: string | null;
  ownerUserId: string | null;
  projectId: string | null;
  type: string;
  subtype: string | null;
  title: string;
  content: string | null;
  options: Record<string, unknown>;
  metadata: Record<string, unknown>;
  format: string | null;
  fileUrl: string | null;
  createdAt: string;
}
