export interface FileAssetRecord {
  id: string;
  sha256: string;
  storagePath: string;
  originalFilename: string;
  mimeType: string | null;
  fileExt: string | null;
  fileSize: number;
  storageProvider: string;
  parseStatus: string;
  metadata: Record<string, unknown>;
  createdByUserId: string | null;
  createdAt: string;
}

export interface ResourceAttachmentRecord {
  id: string;
  bizModule: string;
  ownerType: string;
  ownerId: string;
  fileAssetId: string;
  role: string;
  sortIndex: number;
  metadata: Record<string, unknown>;
  createdByUserId: string | null;
  createdAt: string;
}
