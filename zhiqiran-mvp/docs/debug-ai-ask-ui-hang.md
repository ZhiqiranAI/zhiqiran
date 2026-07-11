# [OPEN] debug-ai-ask-ui-hang

## Bug Summary
- Symptom: 在工作台向 AI 提问后，页面出现无响应、卡住或长时间停留在生成中。
- Scope: `知其数/知其文` 工作台中的提问、SSE 消费与结果渲染链路。
- Constraint: 必须基于真实运行时复现与采证，不能只做静态推断。

## Hypotheses
- H1: `/api/*/ask/stream` 的 SSE 数据被前端 `stream-client` 解析失败，异常后 UI 停在 loading。
- H2: `WorkspacePage` 在流式过程中频繁状态更新，触发了高频重渲染或状态竞态，导致页面卡顿。
- H3: `ResultFeed`/Markdown/Mermaid/GeoGebra 某个渲染节点在收到特定内容后阻塞主线程，页面看起来像无响应。
- H4: 提问动作触发了请求中断或重复请求，旧请求和新请求互相覆盖，最终把界面留在中间态。
- H5: 开发态水合/HMR 异常在提交后被放大，导致前端进入错误恢复或异常重渲染循环。

## Evidence Plan
- 给提问、SSE 解析、response 落地、loading 回收、结果渲染关键节点打点。
- 在真实浏览器中提交问题并观察卡在哪一段。
- 对照网络、控制台和 debug 日志，确认是流式解析、状态机还是渲染阻塞。

## Status
- Session ID: `ai-ask-ui-hang`
- Current Step: instrumentation pending
