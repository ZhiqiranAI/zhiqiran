# @zhiqiran/demo-playground

标准化手工验证、回归验证与业务装配样板入口。

当前已沉淀：

- `PlaygroundSceneAdapter`：统一场景模板、fixture 和命令模板入口
- `createPlaygroundController()`：统一管理命令 JSON、配置 JSON、快照摘要和 fixture 回放
- `createPlaygroundAppRuntime()`：在应用层装配 `shared gateway + metadata registry + component host + memory runtime`
- `playgroundScenePresets`：内置 `Section5 / Section6 / Section7` 三类场景，分别覆盖画布、函数与几何能力
- 复用 `@zhiqiran/component-kit` 宿主模板，但正式治理链路由应用层显式注入

## 推荐用途

- 作为 business layer 的最小接入样板
- 验证 `requestId / lessonId / sessionId / userId` 透传
- 验证 `dispatch -> audit -> event history -> replay` 全链路
- 复现 fixture 与失败路径，覆盖画布、函数、几何三个 playground 场景

## 场景入口

- `canvasSceneAdapter` / `CanvasPlaygroundPreview`
- `functionSceneAdapter` / `FunctionPlaygroundPreview`
- `geometrySceneAdapter` / `GeometryPlaygroundPreview`
