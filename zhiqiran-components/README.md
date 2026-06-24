# zhiqiran-components

AI 教学系统组件域工作区。

本目录用于承载组件协议、组件运行时、宿主编排层、演示工程、fixture 和迁移文档。

AI 指令治理的正式底座已经迁移到 `zhiqiran-shared`，本仓当前边界如下：

- 保留：组件协议、`runtime-core`、组件命令元数据适配、宿主编排、memory/mock adapter、playground/demo
- 不再承接：正式审核、正式幂等、正式审计持久化、业务层统一装配入口

目录结构与开发约束遵循《AI教学系统组件开发任务规划》第 5 章。

## 目录结构

```text
packages/
  core/
  runtime/
  rendering/
  math/
  teaching/
  questions/
demos/
  playground/
tests/
  fixtures/
  integration/
docs/
scripts/
```

## 环境要求

- Node.js >= 20
- pnpm >= 10

## 安装与校验

```bash
pnpm install
pnpm verify
```

## 常用命令

```bash
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm verify
pnpm create:package -- --group teaching --name teaching-assist --package @zhiqiran/teaching-assist
```

## 包模板说明

- 新包统一创建在 `packages/<group>/<name>`
- 默认生成 `src/index.ts`、类型层、测试文件、README、构建配置和发布字段
- 包目录使用 `kebab-case`
- 对外导出统一通过包级 `src/index.ts`

## 相关文档

- `docs/migration-checklist.md`
- `docs/consuming-packages.md`
- `docs/versioning-policy.md`
