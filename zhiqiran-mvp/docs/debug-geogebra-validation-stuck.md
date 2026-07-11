# [OPEN] debug-geogebra-validation-stuck

## Bug Summary
- Symptom: 工作台中的 GeoGebra 校验流程停留在“脚本验证中”，长时间不结束。
- Scope: `知其数` 工作台中的真实脚本验证链路。
- Constraint: 必须使用真实运行时检查，不允许仅做静态检查。

## Hypotheses
- H1: `appletOnLoad` 之后的真实命令执行 Promise 没有 resolve 或 reject，导致验证状态无法回收。
- H2: 某条 GeoGebra 命令在真实 `evalCommand` 阶段阻塞，超时保护没有覆盖到单条命令级别。
- H3: React 状态回写发生在异常分支之外，导致校验失败后 UI 仍停在 `validating`。
- H4: 同一脚本触发了重复验证，旧任务与新任务互相覆盖，最终把面板状态卡在中间态。
- H5: 校验请求和自动修复请求之间存在竞态，导致前端等待一个永远不会落地的结果。

## Evidence Plan
- 给验证生命周期关键节点打点：开始、applet ready、逐条命令执行、单条命令完成、超时、状态回写、repair 触发。
- 在真实工作台复现一次，收集前置日志。
- 依据日志确认根因后，再做最小修复并进行 post-fix 对比验证。

## Runtime Evidence
- `pre-fix` 日志证明在 `validation -> effect cleanup -> effect rerun` 后，旧异步任务进入 `cancelled`，最终出现 `validation result ignored because effect was cancelled`。
- 这说明问题不只是 GeoGebra 命令本身，而是前端验证 effect 的生命周期把真实执行结果丢掉了。
- 进一步对照发现，`useEffect` 依赖使用了整个 `item`，同时还叠加了 `effectKeyRef` 的同 key 跳过逻辑；在开发态 cleanup/remount 下，第二次真正应该接管的验证被短路。
- 直接抓取 `/api/shu/ask/stream` 的原始 SSE 后，服务端输出是完整的 `event/data` JSON 序列，未发现服务端把 `]` 等内容发坏的证据。

## Fix Applied
- 收窄 `ShuVisualPanel` 验证 effect 的依赖，只在真正需要重新验证的字段变化时重跑。
- 去掉 `effectKeyRef` 对同 key effect 的短路，避免开发态 cleanup/remount 时把第二次真实验证直接跳过。
- 保留运行时打点，继续观察是否还会出现 `validation result ignored because effect was cancelled`。

## Current Status
- Session ID: `geogebra-validation-stuck`
- Current Step: fixed, waiting for user verification

## Status
- Session ID: `geogebra-validation-stuck`
- Current Step: instrumentation pending
