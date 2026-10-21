> 历史记录：2026-10-21 起不再作为执行规范。旧命令、数据平台和验收结果只代表当时状态；当前使用 RDS 全新初始化，不登记迁移历史。

# 数据库迁移治理规范

本文档定义 `zhiqiranai` 仓库在 PostgreSQL 迁移管理上的长期规范，适用于共享底座 schema 与统一 API 后端持有的业务私有 schema。

## 1. 目标

- 明确共享底座迁移与应用层迁移的边界
- 统一迁移目录、脚本入口、命名空间和上线流程
- 降低迁移文件分散在多个应用目录导致的查找、维护和发布成本
- 保证 `public.schema_migrations` 的记录语义稳定，避免重复执行已上线 SQL

## 2. 分层原则

### 2.1 共享底座迁移

共享底座迁移统一放在：

```text
../zhiqiran-shared/packages/db-schema/migrations
```

适用对象：

- 公共扩展
- 公共函数
- 公共基础表
- 跨应用共享索引
- 公共 RLS 策略
- 公共幂等、审计、上传、积分等底座能力

共享底座迁移由 `@zhiqiran/db-schema` 维护和执行。

### 2.2 应用层迁移

应用层迁移统一放在：

```text
apps/api/migrations/apps/<domain>
```

适用对象：

- 仅由 `apps/api` 的业务模块使用的表
- 仅服务于 `zhiqishu` 的会话、消息、验证报告等私有表
- 仅服务于 `zhiqiwen` 的会话、消息、任务流等私有表
- 仅对单一业务域生效的索引、约束、触发器、RLS 策略

应用层迁移由 `apps/api` 持有和执行，不再分散在 `apps/zhiqishu`、`apps/zhiqiwen` 等应用目录中。

### 2.3 补偿脚本

补偿脚本统一放在：

```text
apps/api/migrations/compensations/<domain>
```

适用对象：

- 线上故障处理用的应急 SQL
- 数据纠偏
- 失败发布后的显式补偿动作

补偿脚本不属于常规 migration 主链，不参与自动批量执行。

## 3. 标准目录结构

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
```

共享层仍保持：

```text
../zhiqiran-shared/packages/db-schema/
  migrations/
  scripts/
  manifest.ts
```

## 4. 归属判断规则

当新增数据库对象时，按以下顺序判断归属：

1. 如果该对象会被多个业务域或多个应用共同复用，归属 shared 层
2. 如果该对象只服务于 `apps/api` 下单一业务模块，归属 `apps/api`
3. 如果该对象当前只用于单一业务，但明确即将被多域复用，应优先放入 shared 层
4. 如果该对象属于一次性修数或故障修复，不写入正式 migration，改放补偿目录

典型示例：

- `public.user_profiles`：shared
- `public.audit_logs`：shared
- `public.zhiqishu_sessions`：`apps/api`
- `public.zhiqishu_validation_reports`：`apps/api`
- `public.zhiqiwen_sessions`：`apps/api`

## 5. 命名规范

### 5.1 SQL 文件名

- 使用固定宽度顺序号加语义名：`001_xxx.sql`、`002_xxx.sql`
- 每个业务目录独立编号，不跨目录共享流水号
- 文件名一经上线，不再修改

示例：

- `apps/api/migrations/apps/zhiqishu/001_zhiqishu_conversation_core.sql`
- `apps/api/migrations/apps/zhiqishu/002_zhiqishu_validation_reports.sql`
- `apps/api/migrations/apps/zhiqiwen/001_zhiqiwen_sessions.sql`

### 5.2 命名空间

迁移记录统一写入 `public.schema_migrations`，标识格式为：

```text
namespace:fileName
```

建议命名空间：

- `@zhiqiran/db-schema`
- `@zhiqiran/api/zhiqishu`
- `@zhiqiran/api/zhiqiwen`
- `@zhiqiran/api/zhiqishu-compensation`
- `@zhiqiran/api/zhiqiwen-compensation`

要求：

- namespace 一旦投入生产使用，不得随意调整
- 如必须调整 namespace，必须同步设计 `schema_migrations` 历史记录迁移方案

## 6. 编写规则

- 已执行过的 migration 只允许追加，不允许改写
- 一个 migration 文件只做一类变更，避免同时混入建表、回填、补偿和清理
- schema 变更、数据回填、补偿脚本必须分层管理
- 尽量保持 SQL 幂等和可重放安全，但上线判断仍以 `schema_migrations` 为准
- 新增 migration 时必须在对应业务模块代码中同步落地使用方

不建议的做法：

- 在 `apps/zhiqishu`、`apps/zhiqiwen` 各自维护长期迁移体系
- 在正式 migration 中混入一次性修数 SQL
- 用自动 down migration 代替补偿脚本
- 在没有发布记录迁移方案的情况下修改 namespace 或文件名

## 7. 脚本规范

### 7.1 Shared 层

shared 层迁移继续通过 `@zhiqiran/db-schema` 执行：

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply
```

### 7.2 API 应用层

应用层迁移统一通过 `apps/api` 执行：

```bash
pnpm db:migrations:status:api -- --scope zhiqishu
pnpm db:migrations:apply:api -- --scope zhiqishu
pnpm db:migrations:status:api -- --scope zhiqiwen
pnpm db:migrations:apply:api -- --scope zhiqiwen
pnpm db:migrations:drill:api -- --scope all
```

参数规范：

- `--scope zhiqishu`
- `--scope zhiqiwen`
- `--scope all`
- `--database-url`：仅用于迁移 CLI 覆盖直连 PostgreSQL 数据源，不对应 CloudBase PostgreSQL SDK 的 `rdb()` 访问参数
- `--dry-run`

限制：

- `compensate` 只允许显式指定单一 scope
- `all` 仅表示所有 API 业务域，不包含 shared 层

## 8. 标准执行顺序

### 8.1 本地开发

```bash
pnpm check
pnpm test
pnpm db-schema:migrations:apply -- --dry-run
pnpm db:migrations:apply:api -- --scope zhiqishu --dry-run
```

### 8.2 测试环境

```bash
pnpm db-schema:migrations:status
pnpm db-schema:migrations:apply
pnpm db:migrations:status:api -- --scope zhiqishu
pnpm db:migrations:apply:api -- --scope zhiqishu
```

### 8.3 正式环境

固定顺序：

1. 执行 shared 层迁移
2. 执行 `apps/api` 应用层迁移
3. 验证关键业务读写链路
4. 必要时执行补偿脚本

共享层和应用层不可无序混跑。

## 9. 补偿与回滚策略

- 不依赖自动 down migration
- 线上问题通过显式补偿脚本解决
- 每个补偿脚本必须标明适用场景、执行前提和预期结果
- 补偿脚本执行后必须补充验证记录

推荐补偿流程：

1. 先确认影响范围
2. 在只读或预演模式检查目标 SQL
3. 在维护窗口或受控环境执行
4. 执行后验证关键表数据和 API 链路

## 10. 变更管理要求

新增 migration 时，提交中应至少包含：

- SQL 文件
- 对应模块代码
- 必要的 README 或文档更新
- 如果涉及补偿或 namespace 调整，必须补充风险说明

以下场景必须更新文档：

- 新增业务域目录
- 新增根级迁移命令
- 调整目录结构
- 切换 namespace
- 引入新的补偿流程

## 11. 当前落地状态

当前仓库已完成以下迁移治理收口：

- `apps/zhiqishu/migrations/**` 已迁入 `apps/api/migrations/**`
- `apps/zhiqishu` 本地迁移脚本已删除
- 应用层迁移 namespace 已统一为 `@zhiqiran/api/*`
- 根目录仅保留 `db:migrations:*:api` 作为应用层迁移入口
- 共享层与应用层迁移职责边界已经固定

后续维护要求：

- 不再恢复 `apps/zhiqishu` 或其他前端应用的本地迁移脚本
- 不再新增 `migrations:*:*` 这类按业务 app 暴露的根级兼容别名
- 如需调整 namespace 或目录结构，必须先补充正式迁移方案与风险评估

## 12. 验收标准

满足以下条件视为迁移治理落地完成：

- shared 层迁移仅保留在 `../zhiqiran-shared/packages/db-schema`
- 应用层迁移仅保留在 `apps/api/migrations/apps`
- 根级命令与真实执行器口径一致
- 根目录仅保留 `db:migrations:*:api` 作为应用层迁移入口
- `README.md`、`docs/core-migrations.md`、`apps/api/README.md` 与本规范一致
- 团队成员能够仅通过 shared 包和 `apps/api` 完成所有数据库迁移操作
