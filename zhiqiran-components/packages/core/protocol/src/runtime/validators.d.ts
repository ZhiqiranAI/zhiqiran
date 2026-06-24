import { z } from "zod";
import type { TeachingCommandEnvelope } from "../types/public-types";
/**
 * 教学命令 runtime validator。
 */
export declare const teachingCommandEnvelopeSchema: z.ZodObject<{
    commandId: z.ZodString;
    targetComponentId: z.ZodString;
    targetElementId: z.ZodOptional<z.ZodString>;
    componentType: z.ZodEnum<[string, ...string[]]>;
    type: z.ZodEnum<[string, ...string[]]>;
    params: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    idempotencyKey: z.ZodString;
    ttlMs: z.ZodOptional<z.ZodNumber>;
    schemaVersion: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    commandId: string;
    targetComponentId: string;
    componentType: string;
    type: string;
    params: Record<string, unknown>;
    idempotencyKey: string;
    targetElementId?: string | undefined;
    ttlMs?: number | undefined;
    schemaVersion?: string | undefined;
}, {
    commandId: string;
    targetComponentId: string;
    componentType: string;
    type: string;
    params: Record<string, unknown>;
    idempotencyKey: string;
    targetElementId?: string | undefined;
    ttlMs?: number | undefined;
    schemaVersion?: string | undefined;
}>;
/**
 * 解析并校验远端教学命令。
 */
export declare function parseTeachingCommandEnvelope(input: unknown): TeachingCommandEnvelope;
/**
 * 判断输入是否为合法的教学命令。
 */
export declare function isTeachingCommandEnvelope(input: unknown): input is TeachingCommandEnvelope;
//# sourceMappingURL=validators.d.ts.map