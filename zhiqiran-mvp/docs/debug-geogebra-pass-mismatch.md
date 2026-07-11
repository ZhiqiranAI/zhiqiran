[OPEN] GeoGebra Pass Mismatch

# Debug Session

- Session ID: `geogebra-pass-mismatch`
- Started At: `2026-07-08`
- Symptom:
  - 页面状态显示“脚本已经自动修复并通过验证”
  - 但二次函数题可见图形仍显示错误结果，如 `V = (0, 0)`、`x = 0`、`最小值 y = 0`
  - 与题目期望的 `V = (2, -1)`、`x = 2`、`最小值 -1` 不一致
- Expected:
  - 真实校验通过后的 GeoGebra 画面应与题目和讲解结论一致
  - 自动修复后重新验证的脚本，应与最终渲染中的脚本保持一致

# Hypotheses

1. 修复后的脚本已经写回状态，但实际挂载中的 GeoGebra applet 没有被销毁并重新执行新脚本。
2. 校验使用的脚本与最终展示用的脚本不是同一份，导致“验证通过”和“实际渲染结果”发生分叉。
3. 第二轮验证成功后，页面展示的是上一轮 applet 的残留对象，而不是修复后的对象。
4. 某些命令在 `evalCommand` 层返回成功，但语义上生成了错误对象，当前校验只检查“是否执行成功”，没有检查关键对象值。
5. 修复逻辑改写了脚本，但修复后的脚本仍保留旧对象定义，导致对象覆盖顺序与展示结果异常。

# Evidence Plan

- 在 `ShuVisualPanel` 中补充运行时观测：
  - 每次 effect 启动时记录脚本摘要和尝试次数
  - 每次 repair 写回后记录新脚本摘要
  - 每次 applet 注入、校验开始、校验结束时记录 applet 生命周期
- 在 GeoGebra 执行阶段补充观测：
  - 记录每条命令执行顺序和返回值
  - 记录失败前后的脚本摘要
- 复现实验：
  - 继续使用二次函数题
  - 观察 pre-fix 与 post-fix 日志是否出现“旧 applet 未销毁”或“展示脚本与验证脚本不一致”

# Status

- Current Phase: `evidence-analysis`
- Business Logic Changed: `no`

# Evidence

- Debug server:
  - `.dbg/geogebra-pass-mismatch.env`
  - `.dbg/trae-debug-log-geogebra-pass-mismatch.ndjson`
- Key observations from runtime logs:
  - 初始脚本共 `17` 条命令，失败点是 `SetValue(sliderA, 1)`。
  - 修复接口返回了 `16` 条命令的新脚本，去掉了失败的 `SetValue(...)`。
  - 前端在写回修复脚本后，先执行了 `effect cleanup`，容器在清理前已有已挂载 applet。
  - 随后同一 `itemId` 重新进入 effect，并以 `16` 条命令的新脚本重新挂载 applet。
  - 第二轮命令批次日志显示 `geogebra command batch passed`，随后状态更新为 `repaired`。
- Browser re-check:
  - 普通页面路径 `http://localhost:3003/workspace/shu` 下再次复现时，最终图形可见结果为 `V = (2, -1)`、`x = 2`，与正确结论一致。

# Hypothesis Status

1. 修复后的脚本已经写回状态，但实际挂载中的 GeoGebra applet 没有被销毁并重新执行新脚本。
   - Status: `rejected`
   - Evidence: 日志中出现明确的 `effect cleanup`，随后同一 `itemId` 带着 `16` 条修复脚本再次进入 effect 并重新校验通过。
2. 校验使用的脚本与最终展示用的脚本不是同一份，导致“验证通过”和“实际渲染结果”发生分叉。
   - Status: `not-supported`
   - Evidence: 第二轮 `validate start`、`applet loaded`、`validate success` 的脚本摘要都与修复后 `16` 条命令一致。
3. 第二轮验证成功后，页面展示的是上一轮 applet 的残留对象，而不是修复后的对象。
   - Status: `rejected`
   - Evidence: 清理后发生重新挂载；普通页面二次复测时最终可见结果与修复后结论一致。
4. 某些命令在 `evalCommand` 层返回成功，但语义上生成了错误对象，当前校验只检查“是否执行成功”，没有检查关键对象值。
   - Status: `not-reproduced`
   - Evidence: 本次干净复现中最终展示与数学正确结论一致，暂未观察到“命令成功但对象语义错误”的实例。
5. 修复逻辑改写了脚本，但修复后的脚本仍保留旧对象定义，导致对象覆盖顺序与展示结果异常。
   - Status: `not-supported`
   - Evidence: 修复后脚本长度和命令数发生变化，且重新挂载后的最终展示结果正确。

# Interim Conclusion

- 当前磁盘代码下，“页面显示通过但最终图形仍错误”这一症状未能稳定复现。
- 已确认真实链路中存在的实际修复行为是：
  - 首轮真实执行发现 `SetValue(sliderA, 1)` 失败
  - 修复器移除高风险命令
  - 前端重新挂载并用修复脚本完成二次真实验证
- 下一步如果继续扩大排查，优先方向应改为：
  - 复测更多题型，查找是否存在另一类“语义正确性”问题
  - 若用户侧仍能复现，需拿到题目原文与页面时序，判断是否是读取过早或场景差异
