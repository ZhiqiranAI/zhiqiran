export declare const BASIC_CANVAS_COMPONENT_TYPES: {
    readonly mathCanvas2D: "math_canvas_2d";
    readonly mathViewport: "math_viewport";
    readonly axisSystem: "axis_system";
    readonly elementLayer: "element_layer";
    readonly annotationLayer: "annotation_layer";
    readonly interactionLayer: "interaction_layer";
};
export type BasicCanvasComponentType = (typeof BASIC_CANVAS_COMPONENT_TYPES)[keyof typeof BASIC_CANVAS_COMPONENT_TYPES];
export declare const FUNCTION_ALGEBRA_COMPONENT_TYPES: {
    readonly functionPlotterLite: "function_plotter_lite";
    readonly parameterSliderGroup: "parameter_slider_group";
    readonly equationBalanceBoard: "equation_balance_board";
    readonly algebraTilesBoard: "algebra_tiles_board";
    readonly numberLineLite: "number_line_lite";
    readonly sequenceVisualizer: "sequence_visualizer";
};
export type FunctionAlgebraComponentType = (typeof FUNCTION_ALGEBRA_COMPONENT_TYPES)[keyof typeof FUNCTION_ALGEBRA_COMPONENT_TYPES];
export declare const GEOMETRY_COMPONENT_TYPES: {
    readonly geometryBoardLite: "geometry_board_lite";
    readonly pointSet: "point_set";
    readonly segmentAndAngleBoard: "segment_and_angle_board";
    readonly triangleLab: "triangle_lab";
    readonly circleLab: "circle_lab";
    readonly polygonLab: "polygon_lab";
};
export type GeometryComponentType = (typeof GEOMETRY_COMPONENT_TYPES)[keyof typeof GEOMETRY_COMPONENT_TYPES];
export declare const FORMULA_COMPONENT_TYPES: {
    readonly formulaEditorLite: "formula_editor_lite";
    readonly formulaTransformView: "formula_transform_view";
    readonly symbolPalette: "symbol_palette";
};
export type FormulaComponentType = (typeof FORMULA_COMPONENT_TYPES)[keyof typeof FORMULA_COMPONENT_TYPES];
export declare const TEACHING_ASSIST_COMPONENT_TYPES: {
    readonly inlineAnnotation: "inline_annotation";
    readonly focusHighlight: "focus_highlight";
    readonly aiHintBubble: "ai_hint_bubble";
    readonly stepsPanel: "steps_panel";
    readonly knowledgeCard: "knowledge_card";
};
export type TeachingAssistComponentType = (typeof TEACHING_ASSIST_COMPONENT_TYPES)[keyof typeof TEACHING_ASSIST_COMPONENT_TYPES];
export declare const QUESTION_COMPONENT_TYPES: {
    readonly numericInputQuestion: "numeric_input_question";
    readonly formulaInputQuestion: "formula_input_question";
    readonly singleChoiceQuestion: "single_choice_question";
    readonly multipleChoiceQuestion: "multiple_choice_question";
    readonly dragOrderQuestion: "drag_order_question";
    readonly equationBuildingQuestion: "equation_building_question";
    readonly fractionBuildingQuestion: "fraction_building_question";
    readonly graphPlottingQuestion: "graph_plotting_question";
    readonly geometryConstructionQuestion: "geometry_construction_question";
    readonly numberLineQuestion: "number_line_question";
    readonly freeResponseQuestion: "free_response_question";
    readonly stepwiseSolutionQuestion: "stepwise_solution_question";
};
export type QuestionComponentType = (typeof QUESTION_COMPONENT_TYPES)[keyof typeof QUESTION_COMPONENT_TYPES];
//# sourceMappingURL=component-types.d.ts.map