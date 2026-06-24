import type { TeachingComponentType } from "./public-types";
/**
 * 组件访问控制规则。
 */
export interface GuardRules {
    readonly allowAiMutation?: boolean;
    readonly allowStudentEdit?: boolean;
    readonly maxAttempts?: number;
}
/**
 * 统一教学组件声明。
 */
export interface TeachingComponent<TRenderProps = Record<string, unknown>> {
    readonly id: string;
    readonly type: TeachingComponentType;
    readonly schemaVersion: string;
    readonly renderProps: TRenderProps;
    readonly capabilities?: readonly string[];
    readonly emittedEvents?: readonly string[];
    readonly guardRules?: GuardRules;
    readonly accessScope?: "student" | "teacher" | "admin" | "shared";
}
//# sourceMappingURL=teaching-component.d.ts.map