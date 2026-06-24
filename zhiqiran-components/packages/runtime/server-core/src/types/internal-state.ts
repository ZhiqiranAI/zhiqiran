/**
 * server-core 内存态统计。
 */
export interface ServerCoreInternalState {
  readonly sessionCount: number;
  readonly eventCount: number;
  readonly subscriberCount: number;
  readonly auditCount: number;
}
