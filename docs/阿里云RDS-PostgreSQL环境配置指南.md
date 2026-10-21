# 阿里云 RDS PostgreSQL 环境配置指南

更新日期：2026-10-21。知其然平台当前处于开发阶段，尚未购买 RDS 实例。本次交付只覆盖代码、配置模板和文档去除旧数据库依赖；真实数据库初始化、网络连接、业务运行和权限验收均为 **NOT_RUN**，不作为本次完成条件。

## 1. 接入方式

关系型数据库统一采用阿里云 RDS PostgreSQL，`DB_PROVIDER=aliyun_pg`。服务端通过 `@zhiqiran/platform/database` 中的 `postgres` 驱动连接；共享仓储使用同一连接池。认证仓储的链式查询接口是本项目的参数化 SQL 适配器，不是云数据库 SDK。

浏览器只调用服务端 API，不连接数据库，不配置数据库公开密钥。对象存储和云托管按各自方案使用，不因数据库调整自动更换供应商。

不转移旧数据库数据，不创建、查询或写入 `schema_migrations` 等迁移记录表。Git 中的 SQL 定义是开发阶段初始化来源，不表示数据库中的执行历史。

## 2. 环境文件位置与读取

| 项目 | 模板 | 实际配置文件 |
| --- | --- | --- |
| AI 域 API、知其数 | `zhiqiranai/.env.example` | `zhiqiranai/.env.local` |
| 统一认证中心 com | `zhiqirancom/.env.example` | `zhiqirancom/.env.local` |
| xyz API | `zhiqiranxyz/.env.example` | `zhiqiranxyz/.env.local` |
| FDE（后续实现） | 沿用 xyz 服务端数据库变量 | 由 FDE 的 Vite `envDir` 和部署注入明确指定，不另建浏览器数据库配置 |

在对应项目根目录执行 `cp .env.example .env.local`，合并填写真实值；已有文件只更新相关变量，不覆盖其他业务密钥。xyz 的 `apps/api/.env.example` 仅为 API 变量参考，实际 Vite `envDir` 指向 `zhiqiranxyz` 根目录。

API 与知其数的 Vite 配置显式将根环境文件中的 `DB_*`、`DATABASE_URL`、`DIRECT_DATABASE_URL` 放入服务端进程。Vite 按模式加载 `.env`、`.env.local`、`.env.<mode>`、`.env.<mode>.local`；同名变量以模式文件优先，已有进程环境变量优先于文件。修改后重新启动开发进程。

初始化 CLI 只在显式传入 `--env-file` 时读取该文件，已有进程环境变量优先；不会自动搜索其他环境文件。相对路径相对于命令实际工作目录解析，包过滤命令建议传绝对路径。

已构建的 Nitro 服务不会依赖 Vite 在运行时读文件。启动时从部署平台注入变量，或使用 Node 22 的环境文件参数，例如从 xyz API 目录执行：

```bash
node --env-file=../../.env.local .output/server/index.mjs
```

`.env.local`、账号密码和 CA 私钥均不提交 Git。数据库变量不得加 `VITE_` 前缀；初始化账号只提供给 CLI，Web/Worker 的部署环境不注入 `DIRECT_DATABASE_URL`。

## 3. 购买实例后的配置

先在阿里云确定地域、实例版本、网络和可访问地址，创建数据库及账号；连接地址和端口以控制台为准。服务所在网络必须可达 RDS，并配置必要的白名单。跨云部署需确认固定出口及链路可达性。

当前 SQL 和仓储显式使用 `public` schema。数据库名称可以通过 URL 选择，不支持通过 `DB_SCHEMA` 自动重映射；需要非 public schema 时应先统一修改 SQL、仓储及初始化入口。`DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD` 不作为程序独立读取的配置项。

```dotenv
DB_PROVIDER=aliyun_pg
# 下例主机、端口、库名和密码均为占位示例，必须替换
DATABASE_URL=postgresql://zhiqiran_app:ENCODED_PASSWORD@pgm-example.pg.rds.aliyuncs.com:5432/zhiqiran_dev
DIRECT_DATABASE_URL=postgresql://zhiqiran_owner:ENCODED_PASSWORD@pgm-example.pg.rds.aliyuncs.com:5432/zhiqiran_dev
DB_SSL_MODE=verify-full
DB_SSL_CA_FILE=/absolute/path/to/aliyun-rds-ca.pem
DB_POOL_MAX=5
DB_IDLE_TIMEOUT_MS=20000
DB_CONNECT_TIMEOUT_MS=10000
DB_QUERY_TIMEOUT_MS=30000
DB_PREPARE=false
```

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | 业务账号的标准 PostgreSQL URL；缺失时数据库操作明确报错 |
| `DIRECT_DATABASE_URL` | 显式初始化账号 URL；不回退到业务连接，不代表必须使用另一台实例 |
| `DB_SSL_MODE` | 默认 `verify-full`，开启 TLS 并校验证书和主机名；仅接受 `verify-full`、`disable` |
| `DB_SSL_CA_FILE` | RDS CA PEM 的绝对路径；为空时使用 Node 系统信任链，是否适用于目标实例需后续验证 |
| `DB_POOL_MAX` | 每个业务进程连接池上限，默认 5；初始化连接上限固定 1 |
| `DB_IDLE_TIMEOUT_MS` | 空闲连接超时，默认 20000 毫秒 |
| `DB_CONNECT_TIMEOUT_MS` | 建连超时，默认 10000 毫秒 |
| `DB_QUERY_TIMEOUT_MS` | PostgreSQL `statement_timeout`，默认 30000 毫秒 |
| `DB_PREPARE` | 是否开启 prepared statements，默认 `false` |

URL 中的用户名和密码按 URL 组件编码，尤其是 `@`、`:`、`/`、`#`、`%`。不要同时在 URL 附加另一套 SSL 参数，统一由 `DB_SSL_MODE`、`DB_SSL_CA_FILE` 控制。`disable` 仅用于明确不使用 TLS 的隔离开发环境，RDS 配置使用 `verify-full`。

数据库密码与阿里云 AccessKey 是不同凭据；RDS 数据连接不需要云账号 AccessKey。多副本应用和 Worker 各自有连接池，应按进程总数计算连接预算。

参考：[RDS SSL 配置](https://www.alibabacloud.com/help/zh/rds/apsaradb-rds-for-postgresql/configure-ssl-encryption-for-an-apsaradb-rds-for-postgresql-instance)、[RDS 扩展支持](https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/extensions-supported-by-apsaradb-rds-for-postgresql/)。

## 4. 后续新库初始化

共享初始化 SQL 位于 `zhiqiran-shared/packages/db-schema/initialization`，业务初始化 SQL 位于 `zhiqiranai/apps/api/initialization/apps`。xyz API 还包含认证审计表 SQL。初始化前由控制台/DMS 创建目标数据库；工具不在事务中执行 `CREATE DATABASE`。

先只列出文件（以下从 Git 仓库根目录执行，不需要 RDS）：

```bash
pnpm --filter @zhiqiran/db-schema db:init --plan
pnpm --dir zhiqiranai/apps/api db:init --plan --scope all
pnpm --dir zhiqirancom/apps/api db:init --plan
pnpm --dir zhiqiranxyz/apps/api db:apply-auth-foundation --plan
```

购买并配置 RDS 后，选择目标域执行一条初始化命令；**本次未执行**：

```bash
pnpm --dir zhiqiranai/apps/api db:init --env-file ../../.env.local --execute --scope all
pnpm --dir zhiqirancom/apps/api db:init --env-file ../../.env.local --execute
pnpm --dir zhiqiranxyz/apps/api db:apply-auth-foundation --env-file ../../.env.local --execute
```

API 命令已包含共享 SQL，不需要先重复执行共享初始化。ai 的 `--scope` 可选 `all`、`zhiqishu`、`zhiqiwen`，只决定追加的业务 SQL。各域账号表及会话是否共享同一物理数据库，应按应用边界配置，不因使用同一种数据库而自动合库。

工具在单次事务内按顺序执行 SQL，失败回滚并关闭连接，不记录文件执行历史，不自动跳过已有文件。编号用于确定依赖顺序，不是迁移记录。SQL 中的 `IF NOT EXISTS` 不代表能安全升级任意已有结构；本工具用于新建开发数据库，不负责旧环境转换，也不提供隐式清空操作。

com OAuth 客户端种子仍可由 `auth:seed:oauth-clients` 显式执行，其现有加载器读取 com 根环境文件。种子账号、回跳地址和密钥需按目标开发环境填写。

## 5. 权限与后续验证边界

共享表中的用户外键统一引用项目自己的 `public.user_profiles`，不依赖外部认证 schema。RLS 表达式使用 `public.current_actor_id()` 读取 PostgreSQL 事务局部 `app.actor_user_id`；未设置时返回空。可信服务端可在同一事务中用参数化 `set_config('app.actor_user_id', userId, true)` 设置，再执行所属行查询；不得从浏览器直接接受该上下文。

现有认证服务及共享仓储仍执行各自的服务端鉴权/ACL；设置身份上下文不是授予账号数据库权限。表所有者可能绕过 RLS，普通账号的表/函数授权、后台任务身份和各路径事务上下文需要在真实 RDS 环境单独设计、验证。本次不声称已完成权限或业务验收，也不要求创建云资源。

API 健康响应的数据库标志只表示连接变量存在，不表示已连通。后续购买实例后再验证 CA/网络、扩展、初始化 SQL、账号授权、业务行为和连接池。当前完成标准仅为代码和现行文档不依赖旧数据库，并能据本指南配置 RDS。
