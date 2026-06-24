# course-config

课程模板正式包，提供模板仓储、模板校验、课程装配与教学状态机能力。

## ServerRuntime 依赖边界

- `TeachingStateMachine` 仍接受 `@zhiqiran/server-core` 导出的 `ServerRuntime`
- `ServerRuntime` 当前作为 `TeachingRuntimeRecordSource` 的 compatibility alias 保留，需提供 `sessionStore`、`eventBus`、`auditLogger`
- 正式业务持久化、审计与回放底座仍应优先基于 `@zhiqiran/runtime-session` 与 `@zhiqiran/observability` 装配

## 构建与测试约束

- `test` 场景通过根级 `vitest.config.ts` 使用源码 alias 联调
- `build` 场景通过 `tsconfig.build.json` 使用 `@zhiqiran/server-core` 的 `dist/index.d.ts`
- 两条链路都要求 `ServerRuntime` 对 `TeachingStateMachine` 暴露一致的 `sessionStore / eventBus / auditLogger` 字段

## 最小验证

```bash
pnpm --filter @zhiqiran/server-core build
pnpm --filter @zhiqiran/course-config build
pnpm --filter @zhiqiran/course-config test
```
