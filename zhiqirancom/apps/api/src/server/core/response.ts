import type {
  ApiFailureEnvelope,
  ApiSuccessEnvelope,
} from "#/lib/contracts/common";
import { AppError, toAppError } from "#/server/core/errors";
import { getRequestId } from "#/server/core/request-id";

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

export function jsonNotImplemented(requestId: string, message: string) {
  return jsonError(
    new AppError({
      status: 501,
      code: "API_NOT_IMPLEMENTED",
      message,
    }),
    requestId,
  );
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
