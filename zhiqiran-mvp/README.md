# Zhiqiran MVP

该目录已从独立应用调整为 Monorepo 内的产品目录。

## 目录结构

```text
zhiqiran-mvp/
  apps/
    web/        # TanStack Start 前端应用
  packages/     # MVP 内部 workspace packages
  docs/         # 调试与产品资料
  Skills/       # 研发辅助脚本与素材
  .dbg/         # 本地调试环境与日志
```

## 开发方式

在仓库根目录执行：

```bash
pnpm install
pnpm --filter @zhiqiran/mvp-web dev
```

## 常用命令

```bash
pnpm --filter @zhiqiran/mvp-web build
pnpm --filter @zhiqiran/mvp-web check
pnpm --filter @zhiqiran/mvp-web test
```

也可以通过根仓库统一脚本执行：

```bash
pnpm build
pnpm check
pnpm test
```
