import type { BasicCanvasCommandType, FormulaCommandType, FunctionAlgebraCommandType, GeometryCommandType, QuestionCommandType, TeachingAssistCommandType } from "../constants/command-types";
import type { BasicCanvasComponentType, FormulaComponentType, FunctionAlgebraComponentType, GeometryComponentType, QuestionComponentType, TeachingAssistComponentType } from "../constants/component-types";
/**
 * 协议层统一使用的组件类型。
 */
export type TeachingComponentType = BasicCanvasComponentType | FunctionAlgebraComponentType | GeometryComponentType | FormulaComponentType | TeachingAssistComponentType | QuestionComponentType;
/**
 * 协议层统一使用的命令类型。
 */
export type TeachingCommandType = BasicCanvasCommandType | FunctionAlgebraCommandType | GeometryCommandType | FormulaCommandType | TeachingAssistCommandType | QuestionCommandType;
/**
 * 协议命令参数的基础形状。
 */
export type TeachingCommandParams = Record<string, unknown>;
/**
 * 对外暴露的教学命令包络结构。
 */
export interface TeachingCommandEnvelope<TParams = TeachingCommandParams> {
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
//# sourceMappingURL=public-types.d.ts.map