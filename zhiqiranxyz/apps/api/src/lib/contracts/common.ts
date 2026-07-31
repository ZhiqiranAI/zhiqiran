export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  requestId: string;
  data: T;
  error: null;
}

export interface ApiFailureEnvelope {
  success: false;
  requestId: string;
  data: null;
  error: ApiErrorBody;
}

export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiFailureEnvelope;

export interface ApiHealthPayload {
  service: string;
  status: "ok";
  timestamp: string;
  capabilities: {
    auth: true;
    database: boolean;
    serverRoutes: true;
    sms: boolean;
  };
}
