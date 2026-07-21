# Debug Session: slider-plot-sync
- **Status**: [OPEN]
- **Issue**: 数学课堂中在参数滑块组件里调节参数后，同一内容区中的函数图像没有发生联动变化。
- **Route**: `/workspace/shu`
- **Suspected Areas**:
  - `zhiqiran-components/packages/math/function-algebra/src/components/ParameterSliderGroup.tsx`
  - `zhiqiran-mvp/apps/web/src/features/shared/RichStudyComponentCards.tsx`
  - `zhiqiran-mvp/apps/web/src/features/shared/ClassroomStage.tsx`
- **Debug Server**: pending
- **Log File**: `.dbg/trae-debug-log-slider-plot-sync.ndjson`

## Reproduction
1. 进入知其数课堂，打开同时包含参数滑块与函数图板的内容区
2. 在滑块组件内拖动参数 `a/h/k`
3. 观察图像是否随参数变化联动更新

## Hypotheses
- **H1**: `ParameterSliderGroup` 的滑块变更只更新了组件内部显示，没有通过回调把新参数抛给宿主。
- **H2**: 宿主层已经收到了参数变化，但 `FunctionPlotterCard` 没有把新的 `parameterValues` 传入 `FunctionPlotterLite`。
- **H3**: `FunctionPlotterLite` 收到了参数值，但表达式/滑块绑定目标没有正确使用这些参数，所以图像保持不变。
- **H4**: 课堂舞台在同一 stage 内复用了旧内容快照，滑块和值的更新没有驱动到同一张图板实例。

## Evidence Plan
- 对滑块变更、宿主参数状态更新、图板收到的参数值三处添加 debug 上报。
- 在真实课堂页复现一次，收集 `pre-fix` 日志确认断链位置。
- 基于证据做最小修复，并用 `post-fix` 日志与浏览器复测验证。
