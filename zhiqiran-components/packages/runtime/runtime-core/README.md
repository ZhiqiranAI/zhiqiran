# @zhiqiran/runtime-core

统一教学场景运行时 MVP，负责命令执行、scene store 和组件适配器编排。

## 安装

```bash
pnpm add @zhiqiran/runtime-core
```

## 导出项

- `RuntimeCommandLike`
- `RuntimeModule`
- `RuntimeComponentAdapter`
- `RuntimeEngine`
- `createMemorySceneStore()`
- `createRuntimeEngine()`
- `createRuntimeEventMapper()`
- `replayRuntimeFixture()`
- `runtimeModuleRegistry`
- `basicCanvasRuntimeModule`
- `functionAlgebraRuntimeModule`
- `geometryRuntimeModule`
- `RuntimeCoreInternalState`
- `RuntimeCoreFixtureRecord`
- `createRuntimeModuleDescriptor()`

## 开发命令

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```
