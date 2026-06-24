import {
  buildEdgeOneAssetUrl,
  resolveAssetDeliveryPolicy,
  type AssetDeliveryMode,
  type EdgeOneStage,
} from "./edgeone";
import { requireCloudbaseServerConfig } from "./server-config";

export interface CloudbaseUploadTicket {
  provider: "cloudbase";
  bucket: string;
  storagePath: string;
  token: string;
  signedUrl: string;
  mimeType: string | null;
  fileExt: string | null;
  deliveryMode: AssetDeliveryMode;
  edgeoneAssetUrl: string | null;
}

export interface BuildCloudbaseUploadTicketInput {
  bucket?: string;
  storagePath: string;
  token: string;
  signedUrl: string;
  mimeType?: string | null;
  fileExt?: string | null;
  visibility?: "public" | "private";
  stage?: EdgeOneStage;
}

export function getDefaultStorageBucket() {
  return requireCloudbaseServerConfig().bucket;
}

export function buildCloudbaseUploadTicket(
  input: BuildCloudbaseUploadTicketInput,
): CloudbaseUploadTicket {
  const deliveryPolicy = resolveAssetDeliveryPolicy({
    visibility: input.visibility ?? "private",
    fileType: input.fileExt,
    prefersSignedUrl: input.visibility !== "public",
  });

  const edgeoneAssetUrl =
    deliveryPolicy.deliveryMode === "public"
      ? buildEdgeOneAssetUrl({
          storagePath: input.storagePath,
          stage: input.stage,
        })
      : null;

  return {
    provider: "cloudbase",
    bucket: input.bucket ?? getDefaultStorageBucket(),
    storagePath: input.storagePath,
    token: input.token,
    signedUrl: input.signedUrl,
    mimeType: input.mimeType ?? null,
    fileExt: input.fileExt ?? null,
    deliveryMode: deliveryPolicy.deliveryMode,
    edgeoneAssetUrl,
  };
}
