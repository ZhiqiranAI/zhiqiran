# 消费接入规范

## 基本原则

- 消费工程只允许通过正式包入口接入能力
- 禁止直接引用 `src` 私有文件、Demo 目录或测试目录
- UI 包中的 `react`、`react-dom` 应作为 `peerDependencies`
- runtime 包必须提供 mock 命令样例、事件样例和最小接入文档

## 推荐接入步骤

1. 在消费工程中安装正式包，并优先区分 `shared` 正式治理能力与 `components` 组件域能力。
2. 在业务层装配 `@zhiqiran/ai-command-gateway`、`@zhiqiran/component-command-metadata`、`@zhiqiran/observability`。
3. 使用 `@zhiqiran/component-kit` 和 `@zhiqiran/runtime-core` 完成组件宿主与执行接入。
4. 复制对应 `tests/fixtures` 下的联调样例作为最小验证输入。
5. 在本地或 CI 中执行最小 smoke test，覆盖审核、执行、回放和错误路径。

## 三种消费方式

## Shared 依赖方式

- `zhiqiran-components` 与 `zhiqiran-shared` 当前采用“上层总工作区安装依赖 + 子仓独立执行构建脚本”的模式
- 建议在 `/Users/anray/Documents/project/zhiqiran` 根目录执行一次 `pnpm install`，统一解析 `workspace:*` 依赖
- 在 `zhiqiran-components` 根目录执行 `pnpm build` 时，脚本会先调用 `../zhiqiran-shared` 构建 `@zhiqiran/ai-command-gateway`、`@zhiqiran/component-command-metadata`、`@zhiqiran/observability`、`@zhiqiran/runtime-session`
- `zhiqiran-components` 自身的 `build / lint / clean` 只递归处理本仓 `packages/*/*` 与 `demos/*`，不再依赖 `turbo` 对外部 workspace 做 discovery
- `tsconfig` 与 `vitest` 中保留对 `zhiqiran-shared` 的源码 alias，用于本地开发与联调；正式发布仍以包入口和构建产物为准

### 同仓 workspace

- 在根工作区安装依赖后，直接通过 `workspace:*` 依赖正式包名
- 消费侧禁止对 `zhiqiran-components/**/src` 建立 alias
- 开发前建议先执行 `pnpm --dir ./zhiqiran-components build`

### 跨仓 tgz

- 在 `zhiqiran-components` 执行 `pnpm release:pack`
- 从 `.artifacts/*.tgz` 选择目标包，在消费工程执行 `pnpm add <tgz 路径>`
- 再执行最小 smoke test，覆盖渲染、命令、回放与失败路径

### Registry

- 使用 `pnpm version:packages` 和发布流水线产出正式版本
- 通过 `docs/release/release-manifest.json` 核对版本、导出项和目录
- 消费工程固定版本安装，不依赖任何源码 alias

## 最小接入示例

```ts
import { createTeachingComponentTemplate } from "@zhiqiran/component-kit";
import { createMemoryTeachingComponentHostDependencies } from "@zhiqiran/component-kit/memory";

const template = createTeachingComponentTemplate({
  module,
  components,
  createHostDependencies: createMemoryTeachingComponentHostDependencies,
});

const host = template.createHost({
  sessionId: "session-1",
  requestId: "request-1",
  lessonId: "lesson-1",
  userId: "teacher-1",
  actor: {
    actorId: "teacher-1",
    actorType: "teacher",
  },
});
```

正式业务装配时，`component-kit` 需要显式注入 `gateway / auditLogger / eventBus / sessionStore`，不再接受 `serverRuntime` 聚合对象。

## G2 / G3 边界

- G2：`zhiqiran-shared` 是唯一正式 AI 指令治理底座，负责审核、幂等、失败释放、审计适配
- G3：日志回放与学情记录由业务层基于 `shared + components` 统一装配，`components/server-core` 仅保留 memory adapter
- `component-kit` 只负责宿主编排，不负责正式治理决策
- `runtime-core` 只负责命令执行、事件产出与失败回滚

## Zhiqishu 接入标准

- `zhiqishu` 只允许直接依赖 `@zhiqiran/question-playground`、`@zhiqiran/demo-playground` 等正式包入口
- `vite`、`vitest`、`tsconfig` 中禁止再把 `@zhiqiran/*` 指向 `zhiqiran-components/**/src`
- 若需要联调最新实现，先在 `zhiqiran-components` 执行 `pnpm build`
- 联调说明、fixture 与回归步骤统一记录在 `apps/zhiqishu/docs`

## Playground 约束

- 画布、函数、几何三类联调场景统一优先使用 `@zhiqiran/demo-playground`
- `zhiqiran-packages/Demo/playground` 若仍保留，仅允许作为壳层入口引用新仓正式包，不得再通过旧仓 `workspace:*` 指向旧数学/渲染包
- fixture、命令回放、失败路径回归以 `demos/playground/__tests__/PlaygroundBase.test.ts` 为最小验收基线

## 联调完成标准

- 包可安装
- 页面可渲染
- 命令可执行
- 事件可回放
- 错误路径可观测
