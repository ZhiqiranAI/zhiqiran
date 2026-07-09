import type { ReactNode } from "react";

import type { TeachingComponentType } from "@zhiqiran/protocol";
import type {
  AlgebraTilesBoardProps,
  DataPlotBoardProps,
  DerivativeExplorerProps,
  DistributionBoardProps,
  EquationBalanceBoardProps,
  FunctionPlotterLiteProps,
  IntegralAreaBoardProps,
  LimitExplorerProps,
  MonotonicityBoardProps,
  NumberLineLiteProps,
  ParameterSliderGroupProps,
  SequenceVisualizerProps,
  TableBoardProps,
} from "@zhiqiran/function-algebra";
import type {
  CircleLabProps,
  GeometryBoardLiteProps,
  PointSetProps,
  PolygonLabProps,
  SegmentAndAngleBoardProps,
  TriangleLabProps,
} from "@zhiqiran/geometry-lab";
import type {
  AiHintBubbleProps,
  FocusHighlightProps,
  InlineAnnotationProps,
  KnowledgeCardProps,
  StepsPanelProps,
  TeachingAssistSurfaceState,
} from "@zhiqiran/teaching-assist";

import type { FormulaInputQuestionProps } from "@zhiqiran/formula-input-question";
import type { GraphPlottingQuestionProps } from "@zhiqiran/graph-plotting-question";

export type LabComponentId = string;

export type LabEditorMode = "json" | "ui";

export type LabActionMode = "config" | "command";

export type LabComponentGroup =
  | "题目作答"
  | "教学辅助"
  | "函数代数"
  | "微积分"
  | "统计数据"
  | "几何实验";

export type FormulaDemoConfig = Omit<FormulaInputQuestionProps, "onEvaluationChange">;
export type GraphDemoConfig = Omit<GraphPlottingQuestionProps, "onEvaluationChange">;
export type TeachingDemoConfig = TeachingAssistSurfaceState;
export type AiHintBubbleDemoConfig = AiHintBubbleProps;
export type StepsPanelDemoConfig = StepsPanelProps;
export type KnowledgeCardDemoConfig = KnowledgeCardProps;
export type InlineAnnotationDemoConfig = InlineAnnotationProps;
export type FocusHighlightDemoConfig = FocusHighlightProps;

export type NumericInputDemoConfig = {
  id: string;
  type: string;
  title: string;
  stem: string;
  blanks: Array<{
    id: string;
    type: string;
    expected: number;
    tolerance: number;
  }>;
  maxAttempts: number;
};
export type SingleChoiceDemoConfig = {
  id: string;
  type: string;
  title: string;
  question: string;
  options: Array<{ id: string; text: string }>;
  correctOptionId: string;
  maxAttempts: number;
};
export type MultipleChoiceDemoConfig = {
  id: string;
  type: string;
  title: string;
  question: string;
  options: Array<{ id: string; text: string }>;
  correctOptionIds: string[];
  maxAttempts: number;
};
export type DragOrderDemoConfig = {
  id: string;
  type: string;
  title: string;
  question: string;
  items: Array<{ id: string; content: string }>;
  expectedOrder: string[];
};
export type EquationBuildingDemoConfig = {
  id: string;
  type: string;
  title: string;
  question: string;
  template: string;
  tokens: Array<{ id: string; content: string }>;
  expected: Record<string, string>;
};
export type FractionBuildingDemoConfig = {
  id: string;
  type: string;
  title: string;
  question: string;
  targetValue: number;
  numerators: Array<{ id: string; value: number }>;
  denominators: Array<{ id: string; value: number }>;
};
export type NumberLineDemoConfig = {
  id: string;
  type: string;
  title: string;
  question: string;
  range: { min: number; max: number };
  expectedPoints: number[];
};
export type FreeResponseDemoConfig = {
  id: string;
  type: string;
  title: string;
  prompt: string;
  expectedKeywords: string[];
};
export type StepwiseSolutionDemoConfig = {
  id: string;
  type: string;
  title: string;
  steps: Array<{ id: string; content: string }>;
};
export type GeometryConstructionDemoConfig = {
  id: string;
  type: string;
  title: string;
  taskDescription: string;
  initialElements: unknown[];
  expectedConstruction: Record<string, unknown>;
};

export type FunctionPlotterDemoConfig = FunctionPlotterLiteProps & { id: string; type: string; title: string };
export type ParameterSliderDemoConfig = ParameterSliderGroupProps & {
  id: string;
  type: string;
  title: string;
};
export type EquationBalanceDemoConfig = EquationBalanceBoardProps & {
  id: string;
  type: string;
  title: string;
};
export type AlgebraTilesDemoConfig = AlgebraTilesBoardProps & { id: string; type: string; title: string };
export type NumberLineLiteDemoConfig = NumberLineLiteProps & { id: string; type: string; title: string };
export type SequenceDemoConfig = SequenceVisualizerProps & { id: string; type: string; title: string };
export type DerivativeDemoConfig = DerivativeExplorerProps & { id: string; type: string; title: string };
export type LimitDemoConfig = LimitExplorerProps & { id: string; type: string; title: string };
export type MonotonicityDemoConfig = MonotonicityBoardProps & { id: string; type: string; title: string };
export type IntegralAreaDemoConfig = IntegralAreaBoardProps & { id: string; type: string; title: string };
export type DataPlotDemoConfig = DataPlotBoardProps & { id: string; type: string; title: string };
export type DistributionDemoConfig = DistributionBoardProps & { id: string; type: string; title: string };
export type TableDemoConfig = TableBoardProps & { id: string; type: string; title: string };

export type GeometryBoardDemoConfig = GeometryBoardLiteProps & { id: string; type: string; title: string };
export type PointSetDemoConfig = PointSetProps & { id: string; type: string; title: string };
export type SegmentAngleDemoConfig = SegmentAndAngleBoardProps & {
  id: string;
  type: string;
  title: string;
};
export type TriangleLabDemoConfig = TriangleLabProps & { id: string; type: string; title: string };
export type CircleLabDemoConfig = CircleLabProps & { id: string; type: string; title: string };
export type PolygonLabDemoConfig = PolygonLabProps & { id: string; type: string; title: string };

export type LabDemoConfig =
  | FormulaDemoConfig
  | GraphDemoConfig
  | TeachingDemoConfig
  | AiHintBubbleDemoConfig
  | StepsPanelDemoConfig
  | KnowledgeCardDemoConfig
  | InlineAnnotationDemoConfig
  | FocusHighlightDemoConfig
  | NumericInputDemoConfig
  | SingleChoiceDemoConfig
  | MultipleChoiceDemoConfig
  | DragOrderDemoConfig
  | EquationBuildingDemoConfig
  | FractionBuildingDemoConfig
  | NumberLineDemoConfig
  | FreeResponseDemoConfig
  | StepwiseSolutionDemoConfig
  | GeometryConstructionDemoConfig
  | FunctionPlotterDemoConfig
  | ParameterSliderDemoConfig
  | EquationBalanceDemoConfig
  | AlgebraTilesDemoConfig
  | NumberLineLiteDemoConfig
  | SequenceDemoConfig
  | DerivativeDemoConfig
  | LimitDemoConfig
  | MonotonicityDemoConfig
  | IntegralAreaDemoConfig
  | DataPlotDemoConfig
  | DistributionDemoConfig
  | TableDemoConfig
  | GeometryBoardDemoConfig
  | PointSetDemoConfig
  | SegmentAngleDemoConfig
  | TriangleLabDemoConfig
  | CircleLabDemoConfig
  | PolygonLabDemoConfig;

export interface LabSummaryItem {
  readonly label: string;
  readonly value: string;
}

export interface LabSelectOption {
  readonly label: string;
  readonly value: string;
}

export interface LabFieldDefinition {
  readonly path: string;
  readonly label: string;
  readonly description: string;
  readonly kind: "text" | "textarea" | "number" | "switch" | "select" | "list";
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly options?: readonly LabSelectOption[];
}

export interface LabCommandTemplate {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly payload: LabCommandEnvelope;
}

export interface LabCommandResult<TConfig extends LabDemoConfig = LabDemoConfig> {
  readonly nextConfig: TConfig;
  readonly title: string;
  readonly message: string;
  readonly status: "success" | "error";
  readonly bumpPreview?: boolean;
}

export interface LabComponentDefinition<TConfig extends LabDemoConfig = LabDemoConfig> {
  readonly id: LabComponentId;
  readonly title: string;
  readonly group: LabComponentGroup;
  readonly packageName: string;
  readonly componentType: TeachingComponentType;
  readonly description: string;
  readonly focus: string;
  readonly coverage: readonly string[];
  readonly planReference: string;
  readonly tags: readonly string[];
  readonly defaultConfig: TConfig;
  readonly defaultCommand: LabCommandEnvelope;
  readonly configFields: readonly LabFieldDefinition[];
  readonly commandFields: readonly LabFieldDefinition[];
  readonly commandTemplates: readonly LabCommandTemplate[];
  renderPreview(config: TConfig, previewSeed: number): ReactNode;
  createDescriptor(config: TConfig): unknown;
  createSummary(config: TConfig): readonly LabSummaryItem[];
  executeCommand(command: LabCommandEnvelope, config: TConfig): LabCommandResult<TConfig>;
}

export interface LabLogEntry {
  readonly id: string;
  readonly title: string;
  readonly message: string;
  readonly status: "success" | "error" | "info";
  readonly timestamp: string;
}

export interface LabComponentState {
  readonly config: LabDemoConfig;
  readonly configDraft: string;
  readonly configError: string | null;
  readonly command: LabCommandEnvelope;
  readonly commandDraft: string;
  readonly commandError: string | null;
  readonly previewSeed: number;
  readonly logs: readonly LabLogEntry[];
  readonly commandHistory: readonly LabCommandEnvelope[];
}

export interface LabCommandEnvelope {
  readonly commandId: string;
  readonly targetComponentId: string;
  readonly componentType: TeachingComponentType;
  readonly type: string;
  readonly params: Record<string, unknown>;
  readonly idempotencyKey: string;
  readonly schemaVersion: string;
  readonly ttlMs: number;
}
