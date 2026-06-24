export interface ComponentKitInternalState {
  readonly mounted: boolean;
  readonly interactive: boolean;
  readonly componentCount: number;
  readonly eventCount: number;
  readonly auditCount: number;
}
