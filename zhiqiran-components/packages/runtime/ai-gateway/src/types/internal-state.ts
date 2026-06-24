/**
 * ai-gateway 内存态统计。
 */
export interface AiGatewayInternalState {
  readonly acceptedCount: number;
  readonly rejectedCount: number;
  readonly duplicateCount: number;
}
