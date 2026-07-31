import type {
  ApiFailureEnvelope,
  ApiSuccessEnvelope,
} from "@/lib/contracts/common";

import { AppError, toAppError } from "./errors";
import { getRequestId } from "./request-id";

export function jsonOk<T>(
  requestId: string,
  data: T,
  init?: ResponseInit,
): Response {
  const payload: ApiSuccessEnvelope<T> = {
    success: true,
    requestId,
    data,
    error: null,
  };

  return Response.json(payload, init);
}

export function jsonError(error: AppError, requestId: string) {
  const payload: ApiFailureEnvelope = {
    success: false,
    requestId,
    data: null,
    error: {
      code: error.code,
      message: error.message,
      details: error.details,
    },
  };

  return Response.json(payload, {
    status: error.status,
  });
}

export async function withApiHandler(
  request: Request,
  handler: (requestId: string) => Promise<Response>,
) {
  const requestId = getRequestId(request);

  try {
    return await handler(requestId);
  } catch (error) {
    return jsonError(toAppError(error), requestId);
  }
}
