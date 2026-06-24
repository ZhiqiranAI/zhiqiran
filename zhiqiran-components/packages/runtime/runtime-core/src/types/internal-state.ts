/**
 * 最近一次事务执行的状态。
 */
export interface RuntimeTransactionState {
  readonly lastMessage?: string;
  readonly lastExecutedAt?: string;
  readonly lastCommandCount: number;
}

/**
 * runtime-core 内部元信息。
 */
export interface RuntimeCoreInternalState {
  readonly sceneType: string;
  readonly transaction: RuntimeTransactionState;
}
