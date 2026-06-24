/**
 * 统一评分结果。
 */
export interface ScoreBreakdownItem {
    readonly criterionId: string;
    readonly label: string;
    readonly awardedScore: number;
    readonly maxScore: number;
    readonly matched: boolean;
    readonly feedback?: string;
    readonly meta?: Record<string, unknown>;
}
export interface GraphComparisonSummary {
    readonly matchedCount: number;
    readonly expectedCount: number;
    readonly actualCount: number;
    readonly missingCount: number;
    readonly extraCount: number;
}
export interface ScoreResult {
    readonly isCorrect: boolean;
    readonly score: number;
    readonly errorType?: string;
    readonly hintLevel?: string;
    readonly recommendedNextAction?: string;
    readonly shouldAskFollowUp?: boolean;
    readonly awardedPoints?: number;
    readonly maxPoints?: number;
    readonly breakdown?: readonly ScoreBreakdownItem[];
    readonly matchedKeywords?: readonly string[];
    readonly missingKeywords?: readonly string[];
    readonly graphComparison?: GraphComparisonSummary;
}
/**
 * 评分反馈展示配置。
 */
export interface ScoreFeedbackRenderProps {
    readonly title: string;
    readonly result: ScoreResult;
    readonly showHint: boolean;
    readonly showNextAction: boolean;
}
//# sourceMappingURL=scoring-types.d.ts.map