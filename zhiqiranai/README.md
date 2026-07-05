# zhiqiranai

一个基于 Monorepo 组织方式的工程骨架，当前聚焦共享基座能力建设，使用：

- pnpm workspace 进行多包管理
- Turborepo 负责任务编排
- TypeScript 统一类型配置
- 通用能力直接依赖 `@zhiqiran/*`，不再保留 `core` 中转层

## 目录结构

```text
zhiqiranai/
  apps/
    zhiqishu/          # 当前业务应用
  packages/
    ui/               # 共享 UI 组件包
```

## 快速开始

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

所有应用与脚本统一读取 `zhiqiranai` 根目录环境文件，不再在 `apps/*` 下维护独立 `.env.example` 模板。

## 常用命令

```bash
pnpm dev
pnpm build
pnpm check
pnpm test
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply -- --dry-run
```

## 文档

- 核心业务基座总结：`docs/core-foundation-summary.md`
- 迁移脚本操作手册：`docs/core-migrations.md`
