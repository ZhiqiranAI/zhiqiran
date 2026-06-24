# ideatone

一个基于 Monorepo 组织方式的工程骨架，目录和协作方式参考 zhiqiranai，当前提供：

- pnpm workspace 进行多包管理
- Turborepo 负责任务编排
- TypeScript 统一类型配置
- apps/web 作为前端应用入口
- packages/core 与 packages/ui 作为共享能力包

## 目录结构

```text
ideatone/
  apps/
    web/             # Vite + React 应用
  packages/
    core/            # 共享配置与领域模型
    ui/              # 共享 UI 组件
```

## 快速开始

```bash
pnpm install
cp .env.example .env
pnpm dev
```

## 常用命令

```bash
pnpm dev
pnpm build
pnpm check
pnpm test
pnpm clean
```
