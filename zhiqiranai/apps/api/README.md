# @zhiqiran/api

知其然统一后端 API 工程。

## 目标

- 以 `TanStack Start + TanStack Router + Nitro + Vite` 作为运行时底座
- 以 `Server Routes` 作为统一后端 API 主体
- 统一承接 `auth`、`uploads`、`zhiqishu`、`zhiqiwen` 与 `admin` 等接口入口
- 复用 `@zhiqiran/*` 共享包完成鉴权、数据库、审计、上传与导出能力

## 本地开发

先在 `zhiqiranai` 根目录准备统一环境文件：

```bash
cp /Users/anray/Documents/project/zhiqiran/zhiqiranai/.env.example /Users/anray/Documents/project/zhiqiran/zhiqiranai/.env.local
```

`apps/api` 会直接读取根目录环境文件，不再维护独立 `.env.example`。

```bash
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api install
pnpm --dir /Users/anray/Documents/project/zhiqiran/zhiqiranai/apps/api dev
```

## 关键文档

- `docs/1 API 统一后端工程开发方案.md`
