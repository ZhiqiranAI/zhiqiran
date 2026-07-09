export const BASIC_CANVAS_COMPONENT_TYPES = {
  mathCanvas2D: "math_canvas_2d",
  mathViewport: "math_viewport",
  axisSystem: "axis_system",
  elementLayer: "element_layer",
  annotationLayer: "annotation_layer",
  interactionLayer: "interaction_layer",
} as const;

export type BasicCanvasComponentType =
  (typeof BASIC_CANVAS_COMPONENT_TYPES)[keyof typeof BASIC_CANVAS_COMPONENT_TYPES];

export const FUNCTION_ALGEBRA_COMPONENT_TYPES = {
  functionPlotterLite: "function_plotter_lite",
  parameterSliderGroup: "parameter_slider_group",
  equationBalanceBoard: "equation_balance_board",
  algebraTilesBoard: "algebra_tiles_board",
  numberLineLite: "number_line_lite",
  sequenceVisualizer: "sequence_visualizer",
  derivativeExplorer: "derivative_explorer",
  limitExplorer: "limit_explorer",
  monotonicityBoard: "monotonicity_board",
  integralAreaBoard: "integral_area_board",
  dataPlotBoard: "data_plot_board",
  distributionBoard: "distribution_board",
  tableBoard: "table_board",
} as const;

export type FunctionAlgebraComponentType =
  (typeof FUNCTION_ALGEBRA_COMPONENT_TYPES)[keyof typeof FUNCTION_ALGEBRA_COMPONENT_TYPES];

export const GEOMETRY_COMPONENT_TYPES = {
  geometryBoardLite: "geometry_board_lite",
  pointSet: "point_set",
  segmentAndAngleBoard: "segment_and_angle_board",
  triangleLab: "triangle_lab",
  circleLab: "circle_lab",
  polygonLab: "polygon_lab",
} as const;

export type GeometryComponentType =
  (typeof GEOMETRY_COMPONENT_TYPES)[keyof typeof GEOMETRY_COMPONENT_TYPES];

export const FORMULA_COMPONENT_TYPES = {
  formulaEditorLite: "formula_editor_lite",
  formulaTransformView: "formula_transform_view",
  symbolPalette: "symbol_palette",
} as const;

export type FormulaComponentType =
  (typeof FORMULA_COMPONENT_TYPES)[keyof typeof FORMULA_COMPONENT_TYPES];

export const TEACHING_ASSIST_COMPONENT_TYPES = {
  inlineAnnotation: "inline_annotation",
  focusHighlight: "focus_highlight",
  aiHintBubble: "ai_hint_bubble",
  stepsPanel: "steps_panel",
  knowledgeCard: "knowledge_card",
} as const;

export type TeachingAssistComponentType =
  (typeof TEACHING_ASSIST_COMPONENT_TYPES)[keyof typeof TEACHING_ASSIST_COMPONENT_TYPES];

export const QUESTION_COMPONENT_TYPES = {
  numericInputQuestion: "numeric_input_question",
  formulaInputQuestion: "formula_input_question",
  singleChoiceQuestion: "single_choice_question",
  multipleChoiceQuestion: "multiple_choice_question",
  dragOrderQuestion: "drag_order_question",
  equationBuildingQuestion: "equation_building_question",
  fractionBuildingQuestion: "fraction_building_question",
  graphPlottingQuestion: "graph_plotting_question",
  geometryConstructionQuestion: "geometry_construction_question",
  numberLineQuestion: "number_line_question",
  freeResponseQuestion: "free_response_question",
  stepwiseSolutionQuestion: "stepwise_solution_question",
} as const;

export type QuestionComponentType =
  (typeof QUESTION_COMPONENT_TYPES)[keyof typeof QUESTION_COMPONENT_TYPES];
