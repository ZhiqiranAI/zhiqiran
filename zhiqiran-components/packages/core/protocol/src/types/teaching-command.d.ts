import type { TeachingCommandType, TeachingComponentType } from "./public-types";
/**
 * 统一教学指令结构。
 */
export interface TeachingCommand<TParams = Record<string, unknown>> {
    readonly commandId: string;
    readonly targetComponentId: string;
    readonly targetElementId?: string;
    readonly componentType: TeachingComponentType;
    readonly type: TeachingCommandType;
    readonly params: TParams;
    readonly idempotencyKey: string;
    readonly ttlMs?: number;
    readonly schemaVersion?: string;
}
//# sourceMappingURL=teaching-command.d.ts.map