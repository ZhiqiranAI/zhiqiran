> 历史记录：2026-10-21 起不再作为执行规范。旧命令、数据平台和验收结果只代表当时状态；当前使用 RDS 全新初始化，不登记迁移历史。

# 数据库迁移改造落地报告

本文档用于固化 `zhiqiranai` 仓库数据库迁移体系的最终落地状态，记录从“迁移分散在业务应用目录”收口到“shared 底座 + `apps/api` 应用层”的实施结果。

## 1. 改造结果

- 共享底座迁移保留在 `../zhiqiran-shared/packages/db-schema/migrations`
- `zhiqishu`、`zhiqiwen` 等应用后端私有迁移统一收口到 `apps/api/migrations`
- 根级应用层迁移命令统一收口为 `db:migrations:*:api`
- 应用层迁移 namespace 已统一收敛到 `@zhiqiran/api/*`
- `public.schema_migrations` 继续使用 `namespace:fileName` 作为迁移记录标识

## 2. 最终目录结构

```text
zhiqiranai/
  apps/
    api/
      migrations/
        apps/
          zhiqishu/
            001_zhiqishu_conversation_core.sql
            002_zhiqishu_validation_reports.sql
          zhiqiwen/
            README.md
        compensations/
          zhiqishu/
            README.md
          zhiqiwen/
            README.md
        README.md
      scripts/
        migrations/
          apply.ts
          compensate.ts
          config.ts
          drill.ts
          status.ts
      src/
        server/
          modules/
            zhiqishu/
            zhiqiwen/
```

说明：

- `zhiqishu` 现有 SQL 已迁入 `apps/api/migrations/apps/zhiqishu`
- `zhiqiwen` 当前保留目录与 README，占位统一迁移边界
- 共享底座仍由 `@zhiqiran/db-schema` 单独维护，不迁入 `apps/api`

## 3. 落地清单

### 3.1 已新增目录

- 新增 `apps/api/migrations/`
- 新增 `apps/api/migrations/apps/`
- 新增 `apps/api/migrations/apps/zhiqishu/`
- 新增 `apps/api/migrations/apps/zhiqiwen/`
- 新增 `apps/api/migrations/compensations/`
- 新增 `apps/api/migrations/compensations/zhiqishu/`
- 新增 `apps/api/migrations/compensations/zhiqiwen/`
- 新增 `apps/api/scripts/migrations/`

### 3.2 已新增文件

- 新增 `apps/api/migrations/README.md`
- 新增 `apps/api/migrations/apps/zhiqiwen/README.md`
- 新增 `apps/api/migrations/compensations/zhiqishu/README.md`
- 新增 `apps/api/migrations/compensations/zhiqiwen/README.md`
- 新增 `apps/api/scripts/migrations/config.ts`
- 新增 `apps/api/scripts/migrations/apply.ts`
- 新增 `apps/api/scripts/migrations/status.ts`
- 新增 `apps/api/scripts/migrations/compensate.ts`
- 新增 `apps/api/scripts/migrations/drill.ts`
- 新增 `docs/database-migration-governance.md`

### 3.3 已迁移文件

- 移动 `apps/zhiqishu/migrations/001_zhiqishu_conversation_core.sql`
  -> `apps/api/migrations/apps/zhiqishu/001_zhiqishu_conversation_core.sql`
- 移动 `apps/zhiqishu/migrations/002_zhiqishu_validation_reports.sql`
  -> `apps/api/migrations/apps/zhiqishu/002_zhiqishu_validation_reports.sql`
- 移动 `apps/zhiqishu/migrations/compensations/README.md`
  -> `apps/api/migrations/compensations/zhiqishu/README.md`
- 迁移 `apps/zhiqishu/migrations/README.md` 中的有效内容
  -> `apps/api/migrations/README.md`

### 3.4 已修改文件

- 修改 `apps/api/package.json`
- 修改 `package.json`
- 修改 `README.md`
- 修改 `docs/core-migrations.md`
- 修改 `apps/api/README.md`
- 修改 `apps/zhiqishu/README.md`
- 修改 `docs/env-local-minimal-guide.md`
- 修改 `apps/api/migrations/README.md`
- 修改 `apps/api/migrations/compensations/zhiqishu/README.md`

### 3.5 已删除文件与目录

- 删除 `apps/zhiqishu/scripts/migrations/apply.ts`
- 删除 `apps/zhiqishu/scripts/migrations/status.ts`
- 删除 `apps/zhiqishu/scripts/migrations/compensate.ts`
- 删除 `apps/zhiqishu/scripts/migrations/drill.ts`
- 删除 `apps/zhiqishu/scripts/migrations/config.ts`
- 删除 `apps/zhiqishu/scripts/migrations/`
- 删除 `apps/zhiqishu/migrations/compensations/`
- 删除 `apps/zhiqishu/migrations/`

## 4. 最终脚本口径

### 4.1 `apps/api/package.json`

`apps/api` 已承载统一迁移命令：

```json
{
  "scripts": {
    "db:migrations": "pnpm db:migrations:status -- --scope all",
    "db:migrations:status": "tsx scripts/migrations/status.ts",
    "db:migrations:apply": "tsx scripts/migrations/apply.ts",
    "db:migrations:compensate": "tsx scripts/migrations/compensate.ts",
    "db:migrations:drill": "tsx scripts/migrations/drill.ts"
  },
  "devDependencies": {
    "tsx": "^4.20.6"
  }
}
```

说明：

- `tsx` 已补齐到 `apps/api/package.json`
- 迁移 CLI 统一运行在 `apps/api`
- `apps/zhiqishu/package.json` 不再提供本地迁移脚本

### 4.2 `apps/api/scripts/migrations/config.ts`

当前职责如下：

- 统一读取 `zhiqiranai` 根目录 `.env*`
- 解析 `--scope` 参数：`zhiqishu`、`zhiqiwen`、`all`
- 提供固定 namespace：
  - `@zhiqiran/api/zhiqishu`
  - `@zhiqiran/api/zhiqiwen`
  - `@zhiqiran/api/zhiqishu-compensation`
  - `@zhiqiran/api/zhiqiwen-compensation`
- 解析目录：
  - `apps/api/migrations/apps/zhiqishu`
  - `apps/api/migrations/apps/zhiqiwen`
  - `apps/api/migrations/compensations/zhiqishu`
  - `apps/api/migrations/compensations/zhiqiwen`

### 4.3 `apps/api/scripts/migrations/apply.ts`

职责：

- `--scope zhiqishu` 时执行 `apps/api/migrations/apps/zhiqishu`
- `--scope zhiqiwen` 时执行 `apps/api/migrations/apps/zhiqiwen`
- `--scope all` 时按固定顺序串行执行：
  1. `@zhiqiran/api/zhiqishu`
  2. `@zhiqiran/api/zhiqiwen`
- 透传 `--dry-run`、`--database-url`，其中 `--database-url` 仅对应迁移 CLI 的直连 PostgreSQL 数据源

注意：

- `shared` 迁移不应通过 `apps/api` 脚本混跑，仍由 `@zhiqiran/db-schema` 单独执行。
- 应用层 `all` 仅表示“所有 API 业务域”，不包含 shared 层。

### 4.4 `apps/api/scripts/migrations/status.ts`

职责：

- 有 `DATABASE_URL` 时，复用 `@zhiqiran/db-schema/scripts/status-migrations` 查询直连 PostgreSQL 迁移状态
- 无 `DATABASE_URL` 时，退化为目录扫描模式，输出 `requiresDatabase: false`
- 支持 `--scope` 查看单域或全部域迁移清单

### 4.5 `apps/api/scripts/migrations/compensate.ts`

职责：

- 默认只允许显式传入 `--scope zhiqishu` 或 `--scope zhiqiwen`
- 不允许 `--scope all`
- 与正式 migration 分离命名空间，避免补偿脚本混入主链

### 4.6 `apps/api/scripts/migrations/drill.ts`

职责：

- 输出按 scope 解析后的目录、namespace、文件顺序
- 不依赖数据库连接
- 用于上线前人工演练与 CI 自检

## 5. 最终根级命令

### 5.1 `zhiqiranai/package.json`

当前仅保留以下根级入口：

```json
{
  "scripts": {
    "db-schema:migrations:status": "pnpm --filter @zhiqiran/db-schema migrations:status",
    "db-schema:migrations:apply": "pnpm --filter @zhiqiran/db-schema migrations:apply",
    "db:migrations:status:api": "pnpm --filter @zhiqiran/api db:migrations:status",
    "db:migrations:apply:api": "pnpm --filter @zhiqiran/api db:migrations:apply",
    "db:migrations:compensate:api": "pnpm --filter @zhiqiran/api db:migrations:compensate",
    "db:migrations:drill:api": "pnpm --filter @zhiqiran/api db:migrations:drill"
  }
}
```

- `db-schema:migrations:status`
- `db-schema:migrations:apply`
- `db:migrations:status:api`
- `db:migrations:apply:api`
- `db:migrations:compensate:api`
- `db:migrations:drill:api`

说明：

- 原根目录兼容别名 `migrations:*:*` 已删除
- 根目录不再通过业务 app 名称暴露迁移入口
- `scripts/app-script-targets.mjs` 与 `scripts/run-app-script.mjs` 不再承担数据库迁移分发职责

## 6. 文档改造方案

### 6.1 已更新文档

- 更新 `README.md`
  - 已统一为 shared 使用 `db-schema:migrations:*`
  - 已统一为应用层使用 `db:migrations:*:api`
- 更新 `docs/core-migrations.md`
  - 已改写命令示例、目录结构与发布流程
- 更新 `apps/api/README.md`
  - 已补充 `apps/api` 统一拥有应用层迁移的职责说明
- 新增 `docs/database-migration-governance.md`
  - 已作为长期治理规范启用

### 6.2 已废弃的旧入口文档

- `apps/zhiqishu/migrations/README.md` 已随旧目录删除
- 有效内容已迁移到 `apps/api/migrations/README.md`

## 7. 实施结果

### 阶段一：建立新目录和新脚本
 
状态：已完成

1. 已新建 `apps/api/migrations/**` 与 `apps/api/scripts/migrations/**`
2. 已基于旧迁移脚本完成 `apps/api` 统一执行器落地
3. 已为 `apps/api/package.json` 增加 `db:migrations:*` 命令

### 阶段二：迁移 `zhiqishu` 现有 SQL

状态：已完成

1. 已将 `apps/zhiqishu/migrations/*.sql` 迁入 `apps/api/migrations/apps/zhiqishu/`
2. 已将补偿 README 迁入 `apps/api/migrations/compensations/zhiqishu/`
3. 已保留统一编号文件名：
   - `001_zhiqishu_conversation_core.sql`
   - `002_zhiqishu_validation_reports.sql`
4. 已切换到新 namespace：
   - `@zhiqiran/api/zhiqishu`
   - `@zhiqiran/api/zhiqishu-compensation`

### 阶段三：切换根级命令与文档

状态：已落地，剩余文档一致性收口完成

1. 已更新 `package.json`
2. 已更新 `README.md`
3. 已更新 `docs/core-migrations.md`
4. 已更新 `apps/api/README.md`
5. 已加入本治理文档
6. 已修正 `apps/api/migrations/README.md` 的目录口径
7. 已修正 `apps/zhiqishu/docs/4 Zhiqishu 数据与对象存储口径.md` 的旧迁移路径引用
8. 已收口 shared 层与应用层迁移参数文档边界

### 阶段四：收口与清理

状态：已完成

1. 已在命令与文档层切换到 `db:migrations:*:api`
2. 已删除根目录兼容别名 `migrations:*:*`
3. 已删除 `apps/zhiqishu/scripts/migrations/**`
4. 已删除 `apps/zhiqishu/migrations/**`

当前状态：

- `apps/zhiqishu/migrations/**` 已迁入 `apps/api/migrations/**`
- 应用层迁移 namespace 已收敛到 `@zhiqiran/api/*`
- `apps/zhiqishu` 本地迁移脚本已在第二阶段移除
- 根目录仅保留 `db:migrations:*:api` 作为唯一应用层迁移入口
- 迁移相关文档已完成一致性收口，不再引用 `apps/zhiqishu/migrations` 旧路径

## 8. 风险与规避

### 8.1 已执行迁移重复执行风险

风险来源：

- 在已经执行过迁移之后再次修改 SQL 文件名
- 在已经执行过迁移之后再次修改 namespace
- 在迁移体系稳定后重复搬迁目录或调整命名约定

规避策略：

- 当前 `apps/api/migrations/**` 与 `@zhiqiran/api/*` 已视为唯一正式口径
- 后续不再重复改名、改目录或切换命名空间
- 若未来必须调整 namespace，必须先设计 `schema_migrations` 记录迁移方案

### 8.2 根命令与真实执行器不一致

风险来源：

- 根级命令再次引入业务 app 名称维度
- 文档示例与 `apps/api` 真实执行器口径发生漂移

规避策略：

- 统一把应用层迁移入口收口到 `apps/api`
- 根目录只保留 `db:migrations:*:api`
- 文档变更时同步校对根命令与 `apps/api` 脚本

### 8.3 `zhiqiwen` 再次出现“文档先行、资产缺失”

规避策略：

- 在本次改造中同步创建 `apps/api/migrations/apps/zhiqiwen/README.md`
- 新增 `db:migrations:status:api -- --scope zhiqiwen` 的空目录检查

## 9. 验收标准

- `pnpm db-schema:migrations:status` 可继续检查 shared 层迁移
- `pnpm db:migrations:status:api -- --scope zhiqishu` 可检查 `zhiqishu` 应用层迁移
- `pnpm db:migrations:status:api -- --scope zhiqiwen` 可检查 `zhiqiwen` 目录占位
- `pnpm db:migrations:drill:api -- --scope all` 可输出完整应用层迁移顺序
- 根 README、`docs/core-migrations.md`、`apps/api/README.md` 与真实脚本口径一致
- 团队仅通过 shared 包与 `apps/api` 即可完成全部数据库迁移操作

## 10. 验收结论

本次已按最终治理口径完成文档一致性收口，并补做以下自检：

- `pnpm check`：通过
- `pnpm db:migrations:drill:api -- --scope all`：通过，可输出 `zhiqishu -> zhiqiwen` 的固定应用层迁移顺序
- `pnpm --filter @zhiqiran/api db:migrations:status -- --scope zhiqishu --database-url ''`：通过，可在无数据库模式下输出 `zhiqishu` 目录内 2 个正式 migration
- `pnpm --filter @zhiqiran/api db:migrations:apply -- --scope zhiqishu --database-url '' --dry-run`：通过，可在无数据库模式下输出待执行 migration 清单
- 对照验证：移除 `--database-url ''` 后，上述两条命令都会回落到根环境中的 `DATABASE_URL` 并尝试连接本地 PostgreSQL，因此在当前脚本实现下保留该参数是必要的

补充说明：

- 本次 `status` 与 `apply --dry-run` 自检显式传入 `--database-url ''`，用于验证 `apps/api` 应用层脚本在当前环境下的无数据库模式行为
- 按 `zhiqiran-shared/docs/cloudbase-postgresql-sdk-access.md` 的既有结论，CloudBase PostgreSQL SDK 链路并不依赖 `DATABASE_URL` / `DIRECT_DATABASE_URL`；本次显式传入 `--database-url ''` 仅用于验证应用层迁移脚本在“不连直连 Postgres”场景下的目录解析与 dry-run 行为，不影响 `cloudbase.init(...).rdb()` 访问链路
- 因 `apps/api/scripts/migrations/config.ts` 会自动读取根目录 `.env*`，而 `status.ts` / `apply.ts` 会优先使用 `process.env.DATABASE_URL`，所以若不显式传入空值覆盖，脚本会直接进入“连直连 PostgreSQL”分支
- 截至本报告更新时，应用层迁移目录、脚本入口、namespace、根级命令与相关文档口径已经一致，可视为“已落地，剩余文档一致性收口完成”
