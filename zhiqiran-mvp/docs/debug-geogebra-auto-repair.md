# [OPEN] debug-geogebra-auto-repair

## Bug Summary
- Symptom: GeoGebra 脚本的自动检测错误并修正流程仍然不稳定，真实校验会超时或修复请求失败，未能稳定进入成功终态。
- Scope: `知其数` 工作台中的 GeoGebra 真实校验、自动修复请求、修复后再次校验链路。
- Constraint: 必须使用真实运行时验证，允许上网查资料，但不能先凭静态猜测直接改业务逻辑。

## Hypotheses
- H1: `mountAndValidateGeoGebra()` 的当前超时策略过早触发，GeoGebra applet 已加载但命令队列还没跑完，导致被误判为 timeout。
- H2: 自动修复接口 `/api/shu/geogebra/repair` 在真实请求中返回非 200 或抛错，前端因此直接落入 failed 分支。
- H3: 某些 AI 生成的 GeoGebra 命令语法或顺序不适合当前 `evalCommand` 逐条执行方式，导致第一次校验失败后 repair 也无法生成可执行版本。
- H4: repair 返回的新脚本虽然写回了 item，但“修复后再次校验”的状态迁移没有正确推进到终态。
- H5: 当前使用的 GeoGebra 脚本命令模式与官方/社区推荐写法不一致，导致按钮、Slider 或 `SetValue` 相关命令在嵌入环境下更容易卡住或失败。

## Evidence Plan
- 对真实校验与自动修复链路补充更细粒度的运行时打点：repair 请求开始、返回状态、响应体、二次校验开始、二次校验结果。
- 在浏览器中真实触发 GeoGebra 校验与自动修复，结合日志与网络结果确定失败点。
- 结合 GeoGebra 官方/社区资料核对脚本命令写法，再做最小修复并复测。

## Status
- Session ID: `geogebra-auto-repair`
- Current Step: instrumentation pending
