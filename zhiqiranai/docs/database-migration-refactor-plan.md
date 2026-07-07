# 数据库迁移目录与脚本改造方案

本文档用于固化 `zhiqiranai` 仓库在“共享底座迁移保留在 `zhiqiran-shared/packages/db-schema`、应用层迁移收口到 `apps/api`”方案下的目录、脚本与迁移实施步骤。

## 1. 改造目标

- 共享底座迁移继续保留在 `../zhiqiran-shared/packages/db-schema/migrations`
- `zhiqishu`、`zhiqiwen` 等应用后端私有迁移统一收口到 `apps/api/migrations`
- 根级迁移命令从“按前端 app 转发”调整为“按统一 API 后端转发”
- 保留 `public.schema_migrations` 的幂等语义，避免已执行迁移重复落库

## 2. 目标目录结构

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

- 第一阶段不调整 `zhiqishu` 已上线 SQL 的文件名，避免影响 `schema_migrations` 中的 `namespace:fileName` 记录。
- `zhiqiwen` 先建立目录与 README，占位统一迁移边界；待业务表结构冻结后再补齐 SQL。
- 共享底座仍由 `@zhiqiran/db-schema` 单独维护，不迁入 `apps/api`。

## 3. 路径级改造清单

### 3.1 新增目录

- 新增 `apps/api/migrations/`
- 新增 `apps/api/migrations/apps/`
- 新增 `apps/api/migrations/apps/zhiqishu/`
- 新增 `apps/api/migrations/apps/zhiqiwen/`
- 新增 `apps/api/migrations/compensations/`
- 新增 `apps/api/migrations/compensations/zhiqishu/`
- 新增 `apps/api/migrations/compensations/zhiqiwen/`
- 新增 `apps/api/scripts/migrations/`

### 3.2 新增文件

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

### 3.3 迁移文件

- 移动 `apps/zhiqishu/migrations/001_zhiqishu_conversation_core.sql`
  -> `apps/api/migrations/apps/zhiqishu/001_zhiqishu_conversation_core.sql`
- 移动 `apps/zhiqishu/migrations/002_zhiqishu_validation_reports.sql`
  -> `apps/api/migrations/apps/zhiqishu/002_zhiqishu_validation_reports.sql`
- 移动 `apps/zhiqishu/migrations/compensations/README.md`
  -> `apps/api/migrations/compensations/zhiqishu/README.md`
- 迁移 `apps/zhiqishu/migrations/README.md` 中的有效内容
  -> `apps/api/migrations/README.md`

### 3.4 需修改文件

- 修改 `apps/api/package.json`
- 修改 `package.json`
- 修改 `README.md`
- 修改 `docs/core-migrations.md`
- 修改 `apps/api/README.md`
- 修改 `scripts/app-script-targets.mjs`
- 修改 `scripts/run-app-script.mjs`

### 3.5 待删除文件与目录

以下删除动作建议在兼容期结束后执行：

- 删除 `apps/zhiqishu/scripts/migrations/apply.ts`
- 删除 `apps/zhiqishu/scripts/migrations/status.ts`
- 删除 `apps/zhiqishu/scripts/migrations/compensate.ts`
- 删除 `apps/zhiqishu/scripts/migrations/drill.ts`
- 删除 `apps/zhiqishu/scripts/migrations/config.ts`
- 删除 `apps/zhiqishu/scripts/migrations/`
- 删除 `apps/zhiqishu/migrations/compensations/`
- 删除 `apps/zhiqishu/migrations/`

## 4. 脚本改造方案

### 4.1 `apps/api/package.json`

为 `apps/api` 增加统一迁移命令：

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

- 当前 `apps/api/package.json` 尚未声明 `tsx`，新增脚本时需要一并补齐。
- 迁移 CLI 统一运行在 `apps/api`，不再依赖 `apps/zhiqishu/package.json` 的私有脚本。

### 4.2 `apps/api/scripts/migrations/config.ts`

建议由当前 `apps/zhiqishu/scripts/migrations/config.ts` 演进而来，职责如下：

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
- 透传 `--dry-run`、`--database-url`

注意：

- `shared` 迁移不应通过 `apps/api` 脚本混跑，仍由 `@zhiqiran/db-schema` 单独执行。
- 应用层 `all` 仅表示“所有 API 业务域”，不包含 shared 层。

### 4.4 `apps/api/scripts/migrations/status.ts`

职责：

- 有 `DATABASE_URL` 时，复用 `@zhiqiran/db-schema/scripts/status-migrations`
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

## 5. 根级命令改造方案

### 5.1 修改 `zhiqiranai/package.json`

建议新增并切换到以下命令：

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

兼容期内保留旧命令，但只做转发并提示废弃：

- `migrations:status:zhiqishu`
- `migrations:apply:zhiqishu`
- `migrations:compensate:zhiqishu`
- `migrations:drill:zhiqishu`
- `migrations:*:zhiqiwen`

### 5.2 修改 `scripts/app-script-targets.mjs`

建议调整：

- 移除 `zhiqishu`、`zhiqiwen` 在 `allowedScripts` 中的迁移脚本授权
- 为 `api` 增加允许脚本：
  - `db:migrations`
  - `db:migrations:status`
  - `db:migrations:apply`
  - `db:migrations:compensate`
  - `db:migrations:drill`

### 5.3 修改 `scripts/run-app-script.mjs`

建议保留该运行器，但职责改为：

- 根级统一转发到 `api` 的迁移脚本
- 对旧命令输出 deprecation 提示
- 不再要求 `zhiqiwen` 自身拥有 `package.json` 迁移脚本

## 6. 文档改造方案

### 6.1 需要更新的文档

- 更新 `README.md`
  - 移除“从根目录直接执行 `zhiqishu` app 私有迁移”的旧表述
  - 改为“shared 迁移由 `@zhiqiran/db-schema` 执行，应用层迁移由 `@zhiqiran/api` 执行”
- 更新 `docs/core-migrations.md`
  - 改写命令示例、目录结构与发布流程
- 更新 `apps/api/README.md`
  - 新增 `apps/api` 统一拥有应用层迁移的职责说明
- 新增 `docs/database-migration-governance.md`
  - 作为长期治理规范

### 6.2 不再作为权威入口的文档

- `apps/zhiqishu/migrations/README.md`

处理建议：

- 迁移其有效内容到 `apps/api/migrations/README.md`
- 兼容期结束后随旧目录一起删除

## 7. 迁移实施顺序

### 阶段一：建立新目录和新脚本

1. 新建 `apps/api/migrations/**` 与 `apps/api/scripts/migrations/**`
2. 复制并改造现有 `apps/zhiqishu/scripts/migrations/*`
3. 为 `apps/api/package.json` 增加 `db:migrations:*` 命令

### 阶段二：迁移 `zhiqishu` 现有 SQL

1. 将 `apps/zhiqishu/migrations/*.sql` 迁入 `apps/api/migrations/apps/zhiqishu/`
2. 将 `apps/zhiqishu/migrations/compensations/README.md` 迁入 `apps/api/migrations/compensations/zhiqishu/`
3. 保持文件名不变
4. 第一阶段保持原 namespace `@zhiqiranai/zhiqishu` 也可接受；若切到新 namespace，必须做历史记录映射

推荐策略：

- 第一期仅迁目录与执行入口，不改已执行文件名
- 若生产环境已执行过这些 SQL，建议第一期同时保留旧 namespace，待后续专门处理 namespace 收敛

### 阶段三：切换根级命令与文档

1. 更新 `package.json`
2. 更新 `README.md`
3. 更新 `docs/core-migrations.md`
4. 更新 `apps/api/README.md`
5. 加入本治理文档

### 阶段四：兼容期与清理

1. 旧命令保留一个迭代周期
2. 在 CI 或发布流程中切换到新命令
3. 验证无回归后删除 `apps/zhiqishu/scripts/migrations/**`
4. 删除 `apps/zhiqishu/migrations/**`

## 8. 风险与规避

### 8.1 已执行迁移重复执行风险

风险来源：

- 修改 SQL 文件名
- 修改 namespace
- 同时修改文件名与 namespace

规避策略：

- 已上线 SQL 在第一阶段不改文件名
- 已上线 SQL 在第一阶段不改 namespace，或先补 `schema_migrations` 映射迁移

### 8.2 根命令与真实执行器不一致

风险来源：

- 根级 `package.json` 仍指向 `apps/zhiqishu`
- `run-app-script.mjs` 仍假设业务 app 自带迁移脚本

规避策略：

- 统一把应用层迁移入口收口到 `apps/api`
- 根命令只作为别名，不再承载业务目录差异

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
- 删除 `apps/zhiqishu` 旧迁移目录后，团队仍可仅通过 shared 包与 `apps/api` 完成全部迁移操作
