import {
  buildAssetUrl,
  resolveAssetDeliveryPolicy,
  type AssetDeliveryMode,
  type DeliveryStage,
} from "./delivery";
import { requirePlatformServerConfig } from "./server-config";

export interface StorageUploadTicket {
  provider: "platform";
  bucket: string;
  storagePath: string;
  token: string;
  signedUrl: string;
  mimeType: string | null;
  fileExt: string | null;
  deliveryMode: AssetDeliveryMode;
  assetUrl: string | null;
}

export interface BuildStorageUploadTicketInput {
  bucket?: string;
  storagePath: string;
  token: string;
  signedUrl: string;
  mimeType?: string | null;
  fileExt?: string | null;
  visibility?: "public" | "private";
  stage?: DeliveryStage;
}

export function getDefaultStorageBucket() {
  return requirePlatformServerConfig().storageBucket;
}

export function buildStorageUploadTicket(
  input: BuildStorageUploadTicketInput,
): StorageUploadTicket {
  const deliveryPolicy = resolveAssetDeliveryPolicy({
    visibility: input.visibility ?? "private",
    fileType: input.fileExt,
    prefersSignedUrl: input.visibility !== "public",
  });

  const assetUrl =
    deliveryPolicy.deliveryMode === "public"
      ? buildAssetUrl({
          storagePath: input.storagePath,
          stage: input.stage,
        })
      : null;

  return {
    provider: "platform",
    bucket: input.bucket ?? getDefaultStorageBucket(),
    storagePath: input.storagePath,
    token: input.token,
    signedUrl: input.signedUrl,
    mimeType: input.mimeType ?? null,
    fileExt: input.fileExt ?? null,
    deliveryMode: deliveryPolicy.deliveryMode,
    assetUrl,
  };
}
