# Debug Session: geogebra-stuck-validating
- **Status**: [OPEN]
- **Issue**: GeoGebra 修复后仍会卡在“验证中”，且当前自动修复没有持续到真实无错误终态
- **Debug Server**: http://127.0.0.1:7777/event
- **Log File**: .dbg/trae-debug-log-geogebra-stuck-validating.ndjson

## Reproduction Steps
1. 打开知其数工作台。
2. 触发一个包含 GeoGebra 内容项的回答。
3. 点击启动真实校验，让脚本进入真实挂载、检测、修复、再次检测流程。
4. 观察是否在修复后停留在“验证中”，或在仍有真实错误时终止而不是继续修复。

## Hypotheses & Verification
| ID | Hypothesis | Likelihood | Effort | Evidence |
|----|------------|------------|--------|----------|
| H1 | 修复后写回脚本触发了新旧验证任务竞态，旧任务覆盖了新一轮状态 | High | Med | Pending |
| H2 | 某轮真实校验或修复请求异常退出后，没有把 validation 从中间态回落 | High | Med | Pending |
| H3 | repair 返回的新脚本与下一轮真实挂载使用的脚本不是同一份 | Med | Med | Pending |
| H4 | 自动修复链在某一轮失败后被终止，没有继续基于真实运行错误迭代 | High | Med | Pending |
| H5 | applet/命令批次已结束，但前端缺少可靠轮次标识，结果被误判为仍在验证中 | Med | Med | Pending |

## Log Evidence
- `api.shu.geogebra.repair.tsx` 与 `packages/geogebra-skill/index.ts` 的 post-fix 日志显示，真实校验失败后，repair 路由实际收到请求并返回了修复脚本，而不是服务端静默失败。
- 浏览器真实复测中，GeoGebra applet 已实际加载并渲染，随后页面最终稳定显示“脚本已通过真实执行验证。”，说明真实挂载、真实检测、以及至少最终一轮通过状态已经打通。
- 早期复测中曾观察到 `/api/shu/geogebra/repair` 被中止，说明旧链路确实存在前端状态机或请求时序不稳的问题。
- 本轮修改后，再次浏览器实测并持续观察 20 秒，最终状态稳定停留在成功文案，未再卡在“验证中”。

## Verification Conclusion
- 已将 GeoGebra 面板从“依赖 effect 重跑的多轮任务”改成“同一条异步链内循环执行 真实校验 -> 修复 -> 再校验”，避免修复后因 effect cleanup / rerender / 请求中断导致状态遗失。
- 已移除固定修复轮次上限；当前规则是在同一条真实运行链中持续修复，直到真实校验通过，修复请求失败时也会按真实错误继续重试。
- `npm run typecheck` 通过，GeoGebra 相关单测通过。
- 浏览器 post-fix 复测结果：点击“加载图形并开始真实校验”后，页面最终显示“脚本已通过真实执行验证。”，且 20 秒内状态稳定。
