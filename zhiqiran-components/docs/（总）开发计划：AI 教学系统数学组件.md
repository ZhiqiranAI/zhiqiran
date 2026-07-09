# 组件化 AI 教学系统最终开发计划（全手写实现版）

本文档作为项目最终版开发计划，基于 `组件化AI教学系统.md` 的总体架构原则，进一步收敛为“全手写组件、全手写图形运行时、全手写公式编辑器、全手写题型引擎”的落地方案。目标不是复用现成数学组件库，而是建立一套完全服务于 AI 教学交互的自研组件体系。

本文档重点覆盖以下内容：

1. 最终技术路线与实现边界。
2. 全量组件清单，覆盖几何、函数、微积分、代数、统计与解析几何等领域。
3. 每个组件的关键配置项。
4. 每个组件支持的 AI 指令。
5. 批注体系、题目体系、评分体系。
6. 分阶段开发计划与 MVP 范围。

***

## 1. 最终技术路线

### 1.1 核心结论

本项目最终采用以下技术路线：

- 数学图形组件全部自研，不依赖 `JSXGraph`、`GeoGebra`、`Desmos` 等第三方图形库。
- 公式输入与公式渲染能力全部自研，不依赖 `MathLive`、`MathQuill` 等现成编辑器。
- 题型组件、评分引擎、批注层、AI 指令执行层全部自研。
- 仅保留通用工程基础设施，如 `React`、`TypeScript`、`Next.js`、`SVG/Canvas`、浏览器事件系统、数据库与缓存等基础工程依赖。

### 1.2 为什么选择全手写

- 本项目最核心的竞争力不在于“通用数学软件能力”，而在于“AI 连续教学指令 + 可解释交互 + 可控教学体验”。
- 项目当前高频场景集中在有限数学对象，不需要一开始支持完整通用 CAS 或极复杂几何证明系统。
- 现成数学库通常以“人手操作图形工具”为中心，而本项目以“AI 发命令、运行时执行 patch、学生连续交互”为中心，抽象方式并不一致。
- 自研更容易保证现代 UI、统一品牌风格、局部动画、教学节奏控制以及移动端适配。
- 自研更容易围绕本项目定义统一数据结构、元素 ID、可审计操作历史和权限受控的 AI 指令系统。

### 1.3 全手写的边界说明

“全手写”不表示从零开始写浏览器或写底层图形 API，而表示以下能力由项目自己实现：

- 坐标系、网格、曲线采样、图元绘制、命中检测、拖拽控制。
- 数学对象模型、公式编辑器、表达式 AST、题型交互模型、评分策略。
- 批注层、提示层、动作系统、教学状态机、AI patch 执行器。
- 各学科教学组件及其配置与指令协议。

***

## 2. 总体实现原则

### 2.1 架构原则

- 前后端协议纯数据化。
- 组件运行时、会话编排、教学业务、AI 编排、数据存储严格分层。
- 协同状态与权威状态分离。
- 所有 AI 输出先经服务端协议网关校验，再进入前端运行时。

### 2.2 运行时原则

前端运行时采用“场景树 + 图元树 + patch 指令”的模式：

- 场景树：描述页面当前有哪些教学组件。
- 图元树：描述单个图形类组件内部有哪些可被更新的元素。
- patch 指令：AI 或用户操作只改动局部节点，不做整页重建。

### 2.3 图形实现原则

- 2D 图形组件优先使用 `SVG` 实现，以获得更强的元素级控制和事件绑定能力。
- 对高频大规模点阵、粒子、向量密度图等性能敏感场景，逐步补充 `Canvas` 渲染通道。
- 所有图元必须拥有稳定的 `elementId`，便于 AI 指令定位和局部更新。

### 2.4 公式实现原则

- 公式组件采用自研表达式模型，不依赖第三方公式编辑器。
- 内部保存 AST、展示 token、光标状态、选择区、语义片段。
- AI 对公式的操作以“插入 token”“替换节点”“高亮子树”“提示等价变形”为主。

***

## 3. 组件体系总览

系统组件分为六层：

1. 基础画布层组件。
2. 教学渲染层组件。
3. 学科领域层组件。
4. 批注与教学辅助层组件。
5. 题目与作答层组件。
6. 场景编排与状态控制层组件。

### 3.1 基础画布层组件

| 组件 | 作用 |
| --- | --- |
| `math_canvas_2d` | 二维数学画布底座 |
| `math_viewport` | 视窗、缩放、平移控制层 |
| `axis_system` | 坐标轴、刻度、网格 |
| `element_layer` | 图元绘制与命中检测层 |
| `annotation_layer` | 批注、提示、描红、标记层 |
| `interaction_layer` | 拖拽、框选、悬停、聚焦层 |

### 3.2 教学渲染层组件

| 组件 | 作用 |
| --- | --- |
| `function_plotter_lite` | 二维函数图像教学组件 |
| `geometry_board_lite` | 几何图形与几何构造组件 |
| `number_line_lite` | 数轴组件 |
| `coordinate_point_board` | 点、向量、线段教学组件 |
| `table_board` | 数学表格与值表组件 |
| `formula_editor_lite` | 公式输入与变形组件 |
| `steps_panel` | 解题步骤展示组件 |
| `hint_panel` | 提示与引导组件 |
| `knowledge_card` | 结论卡片与知识点卡片 |

### 3.3 学科领域层组件

| 领域 | 组件 |
| --- | --- |
| 代数 | 一次函数、二次函数、方程、因式分解、配方、不等式、数列 |
| 几何 | 点线圆、多边形、角、三角形、四边形、圆与切线、坐标几何 |
| 微积分 | 极限、导数、切线、单调性、面积、积分近似 |
| 统计与数据 | 散点图、柱状图、折线图、直方图、箱线图、拟合线 |
| 向量与解析几何 | 向量、投影、斜率、距离、交点 |

### 3.4 题目与作答层组件

| 类型 | 组件 |
| --- | --- |
| 填空 | `numeric_input_question`、`formula_input_question` |
| 选择 | `single_choice_question`、`multiple_choice_question` |
| 排序 | `drag_order_question` |
| 结构构造 | `equation_building_question`、`fraction_building_question` |
| 图形作答 | `graph_plotting_question`、`geometry_construction_question` |
| 数轴作答 | `number_line_question` |
| 开放题 | `free_response_question` |
| 步骤题 | `stepwise_solution_question` |

### 3.5 批注与教学辅助层组件

| 组件 | 作用 |
| --- | --- |
| `inline_annotation` | 图上局部批注 |
| `focus_highlight` | 元素高亮与描红 |
| `teacher_note_overlay` | 教师批注层 |
| `ai_hint_bubble` | AI 提示气泡 |
| `comparison_overlay` | 对比层 |
| `guide_marker` | 指向、箭头、标记圈 |

***

## 4. 统一协议

### 4.1 组件结构

```typescript
interface TeachingComponent {
  id: string;
  type: string;
  schemaVersion: string;
  renderProps: Record<string, unknown>;
  capabilities?: string[];
  emittedEvents?: string[];
  guardRules?: {
    allowAiMutation?: boolean;
    allowStudentEdit?: boolean;
    maxAttempts?: number;
  };
  accessScope?: "student" | "teacher" | "admin" | "shared";
}
```

### 4.2 指令结构

```typescript
interface TeachingCommand {
  commandId: string;
  targetComponentId: string;
  targetElementId?: string;
  type: string;
  params: Record<string, unknown>;
  idempotencyKey: string;
  ttlMs?: number;
}
```

### 4.3 统一事件结构

```typescript
interface TeachingEvent {
  eventId: string;
  sessionId: string;
  componentId: string;
  elementId?: string;
  eventType: string;
  payload: Record<string, unknown>;
  occurredAt: string;
  actor: {
    actorId: string;
    actorType: "student" | "teacher" | "system";
  };
}
```

***

## 5. 基础画布层组件清单

### 5.1 `math_canvas_2d`

作用：提供统一二维数学画布，作为函数、几何、数轴、向量等组件的底座。

关键配置：

- `width`
- `height`
- `background`
- `padding`
- `pixelRatio`
- `theme`
- `preserveAspectRatio`
- `animationEnabled`

支持指令：

- `resize_canvas`
- `set_background`
- `freeze_interaction`
- `resume_interaction`
- `export_snapshot`

### 5.2 `math_viewport`

作用：管理视窗范围、缩放级别、平移偏移与视图恢复。

关键配置：

- `xRange`
- `yRange`
- `zoomable`
- `panable`
- `minZoom`
- `maxZoom`
- `snapViewport`

支持指令：

- `fit_viewport`
- `pan_to`
- `zoom_to`
- `reset_viewport`
- `follow_element`

### 5.3 `axis_system`

作用：渲染坐标轴、刻度、网格、轴标签。

关键配置：

- `showXAxis`
- `showYAxis`
- `showGrid`
- `gridStepX`
- `gridStepY`
- `showTicks`
- `showTickLabels`
- `axisLabels`
- `originStyle`
- `highlightAxes`

支持指令：

- `toggle_grid`
- `set_axis_labels`
- `highlight_axis`
- `set_tick_density`

### 5.4 `annotation_layer`

作用：在任何图形组件之上叠加批注、箭头、气泡、圈选、描红。

关键配置：

- `allowAiAnnotations`
- `allowTeacherAnnotations`
- `defaultStyle`
- `stackingOrder`
- `collisionAvoidance`

支持指令：

- `add_annotation`
- `update_annotation`
- `remove_annotation`
- `highlight_element`
- `circle_element`
- `draw_arrow`
- `show_hint_bubble`
- `clear_temporary_annotations`

***

## 6. 函数与代数组件清单

### 6.1 `function_plotter_lite`

作用：展示一元函数图像，是整个系统最核心的教学图形组件。

覆盖内容：

- 一次函数
- 二次函数
- 绝对值函数
- 分段函数
- 简单指数函数
- 简单对数函数
- 简单双曲线或反比例函数

关键配置：

- `functions`
- `expr`
- `color`
- `lineWidth`
- `lineStyle`
- `visible`
- `label`
- `xRange`
- `yRange`
- `showGrid`
- `showLegend`
- `showIntercepts`
- `showVertex`
- `showVertexCoordinates`
- `showAxisOfSymmetry`
- `showRoots`
- `showSamplePoints`
- `sampleDensity`
- `showDomainMask`
- `showRangeHint`
- `interactivePoints`
- `linkedSliders`

支持指令：

- `set_function`
- `add_function`
- `remove_function`
- `update_function_expr`
- `set_function_style`
- `highlight_function`
- `trace_function`
- `show_vertex`
- `hide_vertex`
- `move_vertex`
- `show_intercepts`
- `show_axis_of_symmetry`
- `add_tangent`
- `add_normal_line`
- `add_secant_line`
- `shade_region`
- `compare_functions`
- `animate_parameter`
- `reset_plot`

### 6.2 `parameter_slider_group`

作用：控制函数参数、几何参数、积分区间、近似项数等。

关键配置：

- `sliders`
- `min`
- `max`
- `step`
- `defaultValue`
- `showValue`
- `formatValue`
- `layout`
- `bindTargets`

支持指令：

- `set_slider_value`
- `animate_slider_value`
- `lock_slider`
- `unlock_slider`
- `show_slider_hint`
- `reset_sliders`

### 6.3 `equation_balance_board`

作用：用于方程变形、等式两边同步变化、配方、移项等教学。

关键配置：

- `leftExpression`
- `rightExpression`
- `showEqualsSign`
- `showTransformationHistory`
- `allowTermDrag`
- `allowStepValidation`
- `showSimplificationHints`

支持指令：

- `replace_left_expression`
- `replace_right_expression`
- `append_transformation_step`
- `highlight_term`
- `move_term`
- `split_term`
- `factorize_expression`
- `complete_the_square`
- `reset_equation_board`

### 6.4 `algebra_tiles_board`

作用：用面积块表示多项式、因式分解、配方。

关键配置：

- `terms`
- `tileTheme`
- `showLabels`
- `allowDrag`
- `snapToGrid`
- `showAreaValues`

支持指令：

- `add_tile`
- `remove_tile`
- `move_tile`
- `group_tiles`
- `highlight_group`
- `show_area_relation`
- `reset_tiles`

### 6.5 `number_line_lite`

作用：用于整数、有理数、区间、不等式、数轴迁移和绝对值教学。

关键配置：

- `range`
- `tickStep`
- `showTickLabels`
- `showArrows`
- `showZero`
- `elements`
- `draggablePoints`
- `snapToInteger`
- `showIntervals`
- `showDirectionHint`

支持指令：

- `add_point`
- `move_point`
- `highlight_interval`
- `show_open_endpoint`
- `show_closed_endpoint`
- `set_interval`
- `animate_jump`
- `reset_number_line`

### 6.6 `sequence_visualizer`

作用：展示数列项、递推关系、前 n 项和与收敛趋势。

关键配置：

- `sequenceType`
- `formula`
- `initialTerms`
- `showBars`
- `showPoints`
- `showPartialSum`
- `showLimitHint`
- `maxTerms`

支持指令：

- `set_sequence_formula`
- `reveal_next_term`
- `highlight_term`
- `show_partial_sum`
- `animate_term_growth`
- `reset_sequence`

***

## 7. 几何组件清单

### 7.1 `geometry_board_lite`

作用：几何总画板，用于承载点、线、圆、多边形、角和辅助构造。

关键配置：

- `elements`
- `showGrid`
- `showCoordinates`
- `showMeasurements`
- `snapToGrid`
- `snapToAngle`
- `allowConstruction`
- `allowDrag`
- `theme`

支持指令：

- `add_point`
- `move_point`
- `add_segment`
- `add_line`
- `add_ray`
- `add_circle`
- `add_polygon`
- `highlight_shape`
- `show_measurement`
- `show_auxiliary_line`
- `lock_element`
- `unlock_element`
- `reset_geometry_board`

### 7.2 `point_set`

作用：管理点集、点标签、坐标与拖拽限制。

关键配置：

- `points`
- `labelMode`
- `showCoordinates`
- `draggable`
- `constraint`
- `style`

支持指令：

- `set_point_position`
- `rename_point`
- `highlight_point`
- `show_point_coordinates`
- `hide_point_coordinates`

### 7.3 `segment_and_angle_board`

作用：讲解线段长度、角度、角平分线、垂线、平行线。

关键配置：

- `segments`
- `angles`
- `showLengths`
- `showAngleValues`
- `showBisector`
- `showPerpendicularMarker`
- `showParallelMarker`

支持指令：

- `measure_segment`
- `measure_angle`
- `draw_bisector`
- `draw_perpendicular`
- `draw_parallel`
- `highlight_angle`

### 7.4 `triangle_lab`

作用：三角形教学专用组件。

关键配置：

- `vertices`
- `showSideLengths`
- `showAngles`
- `showArea`
- `showPerimeter`
- `showAltitude`
- `showMedian`
- `showAngleBisector`
- `showCircumcenter`
- `showIncenter`
- `showCentroid`
- `showOrthocenter`

支持指令：

- `move_vertex`
- `show_triangle_center`
- `highlight_side`
- `highlight_angle`
- `draw_altitude`
- `draw_median`
- `show_congruence_hint`
- `show_similarity_hint`

### 7.5 `circle_lab`

作用：圆、弦、切线、扇形、圆周角、弧长教学。

关键配置：

- `center`
- `radius`
- `showRadius`
- `showDiameter`
- `showChord`
- `showArc`
- `showSector`
- `showTangent`
- `showCentralAngle`
- `showInscribedAngle`

支持指令：

- `set_radius`
- `draw_tangent`
- `highlight_arc`
- `show_chord_length`
- `show_sector_area`
- `compare_angles`

### 7.6 `polygon_lab`

作用：多边形内角和、外角和、正多边形、面积拆分教学。

关键配置：

- `polygonType`
- `vertices`
- `showInteriorAngles`
- `showExteriorAngles`
- `showDiagonals`
- `showArea`
- `allowVertexDrag`

支持指令：

- `add_diagonals`
- `highlight_interior_angles`
- `show_area_decomposition`
- `regularize_polygon`
- `move_vertex`

***

## 8. 微积分组件清单

### 8.1 `limit_explorer`

作用：展示极限逼近过程。

关键配置：

- `expr`
- `approachVariable`
- `approachValue`
- `direction`
- `showTable`
- `showCurve`
- `showApproachAnimation`
- `showLimitLabel`

支持指令：

- `set_approach_value`
- `animate_limit_approach`
- `highlight_neighborhood`
- `show_left_limit`
- `show_right_limit`
- `reset_limit_explorer`

### 8.2 `derivative_explorer`

作用：导数、切线、割线、变化率教学。

关键配置：

- `expr`
- `pointX`
- `showSecant`
- `showTangent`
- `showSlopeValue`
- `showDeltaX`
- `showDeltaY`
- `showDerivativeGraph`
- `draggableProbe`

支持指令：

- `move_probe_point`
- `show_tangent`
- `show_secant`
- `animate_secant_to_tangent`
- `highlight_slope`
- `plot_derivative`

### 8.3 `monotonicity_board`

作用：单调区间、极值点、凹凸性教学。

关键配置：

- `expr`
- `showCriticalPoints`
- `showIncreasingIntervals`
- `showDecreasingIntervals`
- `showConcavity`
- `showInflectionPoints`

支持指令：

- `highlight_increasing_interval`
- `highlight_decreasing_interval`
- `show_extrema`
- `show_inflection_point`
- `compare_slopes`

### 8.4 `integral_area_board`

作用：定积分、黎曼和、面积近似教学。

关键配置：

- `expr`
- `interval`
- `subdivisionCount`
- `sumType`
- `showRectangles`
- `showAreaFill`
- `showApproxValue`
- `showExactValue`

支持指令：

- `set_interval`
- `set_subdivision_count`
- `show_left_riemann_sum`
- `show_right_riemann_sum`
- `show_midpoint_sum`
- `animate_partition_refine`
- `shade_integral_region`

***

## 9. 统计与数据组件清单

### 9.1 `data_plot_board`

作用：散点图、折线图、柱状图、直方图等教学。

关键配置：

- `chartType`
- `series`
- `xAxis`
- `yAxis`
- `title`
- `showLegend`
- `showTooltip`
- `showMean`
- `showMedian`
- `showTrendLine`

支持指令：

- `set_series`
- `highlight_point`
- `highlight_bar`
- `show_mean_line`
- `show_median_line`
- `show_trend_line`
- `filter_range`
- `reset_chart`

### 9.2 `distribution_board`

作用：展示频数分布、箱线图、离群值与区间分布。

关键配置：

- `data`
- `binCount`
- `showQuartiles`
- `showOutliers`
- `showRange`
- `showFrequencyLabels`

支持指令：

- `set_bin_count`
- `highlight_bin`
- `show_outliers`
- `compare_distributions`

### 9.3 `table_board`

作用：值表、统计表、函数表与数据录入。

关键配置：

- `columns`
- `rows`
- `editable`
- `showRowNumbers`
- `allowAddRow`
- `allowDeleteRow`
- `formulaColumns`
- `highlightRules`

支持指令：

- `update_cell`
- `add_row`
- `delete_row`
- `highlight_cell`
- `fill_formula_column`
- `reset_table`

***

## 10. 公式与符号组件清单

### 10.1 `formula_editor_lite`

作用：自研公式输入与编辑组件。

关键配置：

- `initialExpression`
- `mode`
- `showVirtualKeyboard`
- `allowFractions`
- `allowRoots`
- `allowPowers`
- `allowGreek`
- `allowFunctions`
- `allowedSymbols`
- `maxLength`
- `readonly`
- `showPreview`
- `showStructureHints`

支持指令：

- `insert_token`
- `replace_subexpression`
- `delete_selection`
- `set_cursor`
- `highlight_subexpression`
- `show_equivalent_form`
- `lock_editor`
- `unlock_editor`
- `reset_formula`

### 10.2 `formula_transform_view`

作用：展示公式变形前后对比、配方、通分、约分、展开、因式分解。

关键配置：

- `sourceExpression`
- `targetExpression`
- `showStepDiff`
- `showHighlight`
- `showReasonLabels`

支持指令：

- `show_transformation_step`
- `highlight_changed_terms`
- `annotate_transformation`
- `replay_transformation`

### 10.3 `symbol_palette`

作用：符号面板、模板公式、常用函数与变量面板。

关键配置：

- `groups`
- `showSearch`
- `showRecent`
- `showTemplates`

支持指令：

- `open_palette_group`
- `insert_template`
- `pin_symbol`

***

## 11. 批注、提示与教学辅助组件清单

### 11.1 `inline_annotation`

作用：图上或公式上的局部文字批注。

关键配置：

- `text`
- `position`
- `targetElementId`
- `style`
- `temporary`
- `dismissible`
- `arrow`

支持指令：

- `add_annotation`
- `move_annotation`
- `update_annotation_text`
- `remove_annotation`

### 11.2 `focus_highlight`

作用：对函数、点、角、区域、公式片段进行描红或高亮。

关键配置：

- `targetElementId`
- `highlightStyle`
- `pulse`
- `duration`
- `overlayMode`

支持指令：

- `highlight_element`
- `trace_element`
- `flash_element`
- `clear_highlight`

### 11.3 `ai_hint_bubble`

作用：以气泡形式给学生提示，不直接给答案。

关键配置：

- `content`
- `position`
- `targetElementId`
- `tone`
- `dismissible`
- `timeout`

支持指令：

- `show_hint_bubble`
- `update_hint_bubble`
- `dismiss_hint_bubble`

### 11.4 `steps_panel`

作用：展示解题步骤、公式变形步骤和推理链。

关键配置：

- `steps`
- `showNumbers`
- `collapsible`
- `highlightCurrentStep`
- `allowReplay`

支持指令：

- `append_step`
- `highlight_step`
- `collapse_step`
- `replay_steps`
- `clear_steps`

### 11.5 `knowledge_card`

作用：展示定义、定理、公式、注意事项。

关键配置：

- `title`
- `content`
- `type`
- `severity`
- `example`
- `showIcon`

支持指令：

- `show_card`
- `update_card`
- `dismiss_card`
- `pin_card`

***

## 12. 题目组件清单

### 12.1 `numeric_input_question`

作用：数字填空题。

关键配置：

- `stem`
- `blanks`
- `correctAnswers`
- `tolerance`
- `acceptEquivalent`
- `maxAttempts`
- `feedbackMode`
- `showUnits`

支持指令：

- `validate_answer`
- `show_incorrect_hint`
- `reveal_answer`
- `reset_question`

### 12.2 `formula_input_question`

作用：公式、表达式、方程输入题。

关键配置：

- `stem`
- `expectedExpression`
- `equivalenceRules`
- `showStructureHint`
- `maxAttempts`
- `allowSymbolPalette`

支持指令：

- `validate_formula`
- `highlight_formula_error`
- `show_equivalence_hint`
- `reset_question`

### 12.3 `single_choice_question`

作用：单选题。

关键配置：

- `question`
- `options`
- `shuffleOptions`
- `displayMode`
- `feedback`

支持指令：

- `lock_option`
- `highlight_option`
- `show_choice_hint`
- `reveal_correct_option`

### 12.4 `multiple_choice_question`

作用：多选题。

关键配置：

- `question`
- `options`
- `maxSelections`
- `shuffleOptions`
- `feedback`

支持指令：

- `highlight_options`
- `show_elimination_hint`
- `reveal_correct_set`

### 12.5 `drag_order_question`

作用：拖拽排序题。

关键配置：

- `items`
- `correctOrder`
- `verticalList`
- `showNumbers`
- `lockedItems`

支持指令：

- `shuffle_items`
- `highlight_position`
- `show_order_hint`
- `reveal_next_position`

### 12.6 `equation_building_question`

作用：用数字、变量和操作符构建等式或表达式。

关键配置：

- `template`
- `availableTokens`
- `targetSlots`
- `correctConstruction`
- `randomizeOrder`
- `showHints`

支持指令：

- `insert_token_hint`
- `highlight_slot`
- `show_structure_hint`
- `reveal_token`

### 12.7 `fraction_building_question`

作用：分子分母构造题。

关键配置：

- `targetValue`
- `numerators`
- `denominators`
- `acceptEquivalent`
- `simplifyRequired`
- `showVisual`

支持指令：

- `highlight_numerator`
- `highlight_denominator`
- `show_equivalence_hint`
- `reveal_fraction`

### 12.8 `graph_plotting_question`

作用：要求学生在图上画点、画线、画曲线。

关键配置：

- `taskDescription`
- `graphConfig`
- `expectedShapes`
- `allowFreehand`
- `snapRules`
- `tolerance`
- `maxAttempts`

支持指令：

- `show_plotting_hint`
- `highlight_target_region`
- `show_reference_point`
- `validate_graph_answer`

### 12.9 `geometry_construction_question`

作用：要求学生完成几何构造。

关键配置：

- `taskDescription`
- `initialElements`
- `allowedTools`
- `expectedConstruction`
- `showConstructionSteps`
- `maxAttempts`

支持指令：

- `highlight_tool`
- `show_construction_hint`
- `show_auxiliary_line`
- `validate_construction`

### 12.10 `number_line_question`

作用：数轴作答题。

关键配置：

- `numberLineConfig`
- `expectedAnswer`
- `showAnswerAfter`
- `maxAttempts`

支持指令：

- `highlight_interval`
- `show_endpoint_hint`
- `validate_number_line_answer`

### 12.11 `free_response_question`

作用：开放式文本或半结构化数学文本作答。

关键配置：

- `prompt`
- `placeholder`
- `maxLength`
- `useMathTokens`
- `expectedKeywords`
- `rubric`
- `autosave`

支持指令：

- `show_response_hint`
- `show_keyword_hint`
- `show_rubric_tip`
- `lock_submission`

### 12.12 `stepwise_solution_question`

作用：分步解题题型。

关键配置：

- `steps`
- `validationPerStep`
- `allowBacktrack`
- `showStepHints`
- `showStepScore`

支持指令：

- `unlock_next_step`
- `highlight_current_step`
- `show_step_hint`
- `validate_current_step`

***

## 13. 统一指令集

### 13.1 可视化指令

- `highlight_element`
- `trace_element`
- `circle_element`
- `shade_region`
- `show_label`
- `hide_label`
- `show_measurement`
- `show_coordinates`
- `hide_coordinates`
- `set_style`

### 13.2 结构修改指令

- `add_element`
- `update_element`
- `remove_element`
- `move_element`
- `replace_expression`
- `set_visibility`
- `lock_element`
- `unlock_element`

### 13.3 动画指令

- `animate_position`
- `animate_parameter`
- `animate_trace`
- `animate_transition`
- `flash_element`
- `pulse_element`

### 13.4 教学辅助指令

- `add_annotation`
- `show_hint_bubble`
- `append_step`
- `show_knowledge_card`
- `compare_views`
- `focus_on_element`

### 13.5 题目控制指令

- `validate_answer`
- `show_incorrect_hint`
- `show_partial_feedback`
- `reveal_next_hint`
- `reveal_answer`
- `reset_question`

### 13.6 运行时控制指令

- `fit_viewport`
- `reset_component`
- `freeze_interaction`
- `resume_interaction`
- `export_snapshot`

***

## 14. 批注体系设计

批注体系分为三类：

- AI 批注：由 AI 自动添加，用于引导、提醒、纠错、聚焦。
- 教师批注：用于课堂控制、直播讲解、作业点评。
- 学生批注：用于自主标记、记笔记、画重点。

### 14.1 批注对象类型

- 点批注
- 线批注
- 区域批注
- 公式片段批注
- 题干批注
- 步骤批注

### 14.2 批注配置

- `annotationId`
- `authorType`
- `targetComponentId`
- `targetElementId`
- `text`
- `position`
- `style`
- `temporary`
- `expiresAt`
- `threadId`

### 14.3 批注支持的动作

- 创建批注
- 编辑批注
- 删除批注
- 折叠批注
- 固定批注
- 隐藏全部临时批注
- 只显示教师批注
- 只显示 AI 批注

***

## 15. 评分与校验体系

评分体系分三层：

1. 规则校验层：数字、区间、选项、坐标位置、表达式结构。
2. 图形比对层：点位误差、曲线误差、构造结果匹配。
3. 教学解释层：基于规则结果生成反馈，不直接把模型输出当成最终评分。

### 15.1 支持的校验方式

- 精确匹配
- 容差匹配
- 等价表达式匹配
- 图形近似匹配
- 分步校验
- Rubric 校验

### 15.2 输出结果

- 是否正确
- 得分
- 错误类型
- 提示级别
- 推荐下一步动作
- 是否建议 AI 继续追问

***

## 16. 开发阶段计划

### 阶段一：渲染底座与协议基线（4 周）

目标：建立全手写运行时底座。

交付：

- `math_canvas_2d`
- `math_viewport`
- `axis_system`
- `annotation_layer`
- 统一组件协议、事件协议、指令协议
- scene graph 与 patch 执行器

### 阶段二：核心函数与代数组件（5 周）

目标：优先支撑最常见数学场景。

交付：

- `function_plotter_lite`
- `parameter_slider_group`
- `number_line_lite`
- `formula_editor_lite`
- `equation_balance_board`
- `numeric_input_question`
- `single_choice_question`
- `formula_input_question`

### 阶段三：几何组件与批注层增强（5 周）

目标：建立几何构造与图形批注能力。

交付：

- `geometry_board_lite`
- `triangle_lab`
- `circle_lab`
- `polygon_lab`
- `geometry_construction_question`
- 教师批注层、AI 批注层、学生批注层

### 阶段四：微积分与统计组件（4 周）

目标：补齐高年级课程能力。

交付：

- `limit_explorer`
- `derivative_explorer`
- `monotonicity_board`
- `integral_area_board`
- `data_plot_board`
- `distribution_board`
- `graph_plotting_question`

### 阶段五：题型体系与评分引擎完善（4 周）

目标：形成完整练习系统。

交付：

- `drag_order_question`
- `equation_building_question`
- `fraction_building_question`
- `stepwise_solution_question`
- 规则校验层、图形比对层、反馈生成层

### 阶段六：AI 教学闭环与生产化（4 周）

目标：打通完整教学链路。

交付：

- 教学状态机
- AI 指令审核与幂等执行
- 学情记录与日志回放
- 高可用降级模式
- 课程配置后台与模板管理

***

## 17. MVP 范围建议

为了降低风险，首个 MVP 不覆盖所有组件，而是优先以下能力：

- `function_plotter_lite`
- `parameter_slider_group`
- `number_line_lite`
- `formula_editor_lite`
- `geometry_board_lite` 的点线圆基础能力
- `numeric_input_question`
- `single_choice_question`
- `graph_plotting_question`
- `inline_annotation`
- `ai_hint_bubble`
- `steps_panel`

MVP 优先支撑的教学内容：

- 一次函数
- 二次函数
- 顶点与截距
- 对称轴
- 方程与代数变形
- 数轴与不等式
- 基础点线圆几何

***

## 18. 最终结论

本项目最终不采用第三方数学组件库作为核心运行时，而是建设一套完全围绕 AI 教学场景的自研系统。该系统具备以下特征：

- 组件和指令天然对齐，适合 AI patch 驱动。
- 图形、公式、题目、批注统一建模，便于扩展。
- 所有组件支持局部修改，而不是依赖整页重渲染。
- 视觉风格、交互节奏、教学引导和移动端体验全部可控。
- 可以从有限函数与几何场景起步，逐步扩展到微积分、统计与更复杂的课程内容。

一句话总结：

> 这套系统的最终实现方向，是“全手写数学教学组件运行时 + 全手写题型与批注系统 + AI 指令驱动的组件化教学平台”。
