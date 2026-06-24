/**
 * 模板包的内部健康状态。
 */
export interface ComponentPackageState {
  readonly lastVerifiedAt: string;
  readonly readyForPublish: boolean;
}
