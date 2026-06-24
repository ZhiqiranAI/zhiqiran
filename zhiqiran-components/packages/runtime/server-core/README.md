# @zhiqiran/server-core

Demo / test memory runtime 组合层。

`@zhiqiran/server-core` 在 `zhiqiran-components` 中不再承担正式服务端基础设施职责，只保留：

- 对 `@zhiqiran/runtime-session` 的 memory facade
- 内存版 `sessionStore / eventBus / auditLogger` 组合入口
- 供 playground、fixtures、宿主测试复用的组合入口

正式审计、持久化幂等、session/event/replay 与平台观测能力统一以 `zhiqiran-shared` 为底座。

## 安装

```bash
pnpm add @zhiqiran/server-core
```

## 导出项

- `TeachingSession`
- `createMemorySessionStore()`
- `createMemoryEventBus()`
- `createMemoryServerRuntime()`
- `createServerRuntime()`
- `queryTeachingReplayRecord()`
- `replayTeachingRecord()`
- `ServerCoreInternalState`
- `ServerCoreFixtureRecord`
- `createServerCoreDescriptor()`

## 使用建议

- 在业务正式链路中，把它当作 memory/mock adapter 使用
- `createServerRuntime()` 当前等价于 `createMemoryServerRuntime()`，仅为兼容旧调用点保留
- 内存版审计 logger 请直接从 `@zhiqiran/observability` 引入
- shared 的 session/event/replay 正式契约请直接从 `@zhiqiran/runtime-session` 使用
- 需要正式审计与持久化时，优先接 `@zhiqiran/observability` 与业务层自己的存储实现

## 日志回放与学情记录

```ts
import { createMemoryServerRuntime, queryTeachingReplayRecord, replayTeachingRecord } from "@zhiqiran/server-core";

const runtime = createMemoryServerRuntime();
const record = queryTeachingReplayRecord(runtime, {
  sessionId: "lesson-1",
});

console.log(record.timeline);
console.log(record.summary);

replayTeachingRecord(runtime, { sessionId: "lesson-1" }, (event) => {
  console.log(event.eventType);
});
```

## 开发命令

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```
