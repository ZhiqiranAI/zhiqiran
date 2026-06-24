/**
 * runtime validator 的内部状态快照。
 */
export interface TeachingCommandValidationState {
    readonly validatedAt: string;
    readonly accepted: boolean;
    readonly source: "fixture" | "runtime";
}
//# sourceMappingURL=internal-state.d.ts.map