# CloudBase PostgreSQL SDK 接入说明

## 1. 目标

本文档说明如何在当前仓库中通过 CloudBase PostgreSQL 官方 SDK 完成初始化、连接验证、CRUD、异常处理和验证脚本执行。

本次实现统一收口在：

- `@zhiqiran/platform`：SDK 初始化、连接校验、错误处理、浏览器/服务端客户端
- `@zhiqiran/db-schema`：验证表迁移

## 2. 官方口径摘要

结合官方文档，本次接入采用以下口径：

1. CloudBase PostgreSQL 环境开通后数据库自动启用，无需手工创建实例。
2. Web / Browser 与 Server / Node 都可使用 SDK 访问 PostgreSQL。
3. 官方已明确 `@cloudbase/node-sdk` 后续不再维护，服务端推荐优先使用 `@cloudbase/js-sdk` v3。
4. Web 端若直接访问 CloudBase，需要先配置安全来源，否则会触发跨域限制。
5. 浏览器可使用 Publishable Key，服务端必须使用 Server API Key 或 SecretId / SecretKey / SessionToken 等更高权限凭证。
6. Node 环境使用 `@cloudbase/js-sdk` 时，需要同时安装签名依赖 `@cloudbase/signature-nodejs`，否则会在导入 SDK 时直接报错。

## 3. 前期准备

### 3.1 控制台准备

在 CloudBase 控制台中确认以下事项：

1. 已开通目标环境，并获取环境 ID。
2. 已启用 PostgreSQL 数据库。
3. 已在 API Key 管理页获取需要的凭证：
   - 浏览器只读/匿名访问：`Publishable Key`
   - 服务端访问：`Server API Key`
4. 如果服务端不使用 API Key，而是走腾讯云密钥对，则准备：
   - `secretId`
   - `secretKey`
   - 可选 `sessionToken`
5. 如果需要浏览器端直连，则在 CloudBase 控制台的安全来源中放通：
   - 本地开发域名，如 `localhost:3000`
   - 实际生产域名
6. 如果希望验证脚本在“缺表”时自动创建 `platform_cloudbase_pg_sdk_checks`，还需要准备 CloudBase 管理端凭证：
   - `PLATFORM_SECRET_ID`
   - `PLATFORM_SECRET_KEY`
   - 可选 `PLATFORM_SESSION_TOKEN`

### 3.2 网络访问要求

根据官方 JS SDK 初始化和 HTTP API 文档，接入时至少满足以下网络前提：

1. 浏览器端需完成安全来源配置，否则会因为 CORS 导致 SDK 请求失败。
2. 服务端部署环境需允许访问 CloudBase 网关与相关 API 域名。
3. 若企业网络存在出口代理或白名单限制，需要显式配置 `PLATFORM_PROXY`。

## 4. 配置项

### 4.1 推荐使用的新变量

```bash
DB_PROVIDER=cloudbase_pg
PLATFORM_ENV_ID=your-cloudbase-env-id
PLATFORM_REGION=ap-shanghai
PLATFORM_PUBLISHABLE_KEY=your-publishable-key
PLATFORM_API_KEY=your-server-api-key
PLATFORM_SECRET_ID=your-secret-id
PLATFORM_SECRET_KEY=your-secret-key
PLATFORM_SESSION_TOKEN=your-session-token
PLATFORM_PRIVATE_KEY_ID=your-private-key-id
PLATFORM_PRIVATE_KEY=your-private-key
PLATFORM_REQUEST_TIMEOUT_MS=15000
PLATFORM_PROXY=
```

说明：

1. CloudBase PostgreSQL 官方 SDK 运行时**不需要** `DATABASE_URL` / `DIRECT_DATABASE_URL`。
2. 本次 `rdb()` 访问链路只依赖 CloudBase 官方初始化参数与鉴权信息，例如 `env`、`region`、`accessKey` 或服务端凭证。
3. `DATABASE_URL` / `DIRECT_DATABASE_URL` 仅属于仓库内另一套“本地直连 Postgres”工具链，与本次 CloudBase PostgreSQL SDK 接入不是同一条链路。

### 4.2 兼容回退变量

为了对齐官方认证参数，本次实现同时兼容以下官方命名：

```bash
CLOUDBASE_ENV_ID=your-cloudbase-env-id
CLOUDBASE_APIKEY=your-server-api-key
TENCENTCLOUD_SECRETID=your-secret-id
TENCENTCLOUD_SECRETKEY=your-secret-key
TENCENTCLOUD_SESSIONTOKEN=your-session-token
```

说明：

1. 代码优先读取 `PLATFORM_*` 新变量。
2. 未提供新变量时，再回退到 CloudBase / Tencent Cloud 官方变量。
3. 业务代码不直接读取厂商变量，统一通过 `@zhiqiran/platform` 的配置层访问。

## 5. 代码落点

### 5.1 SDK 客户端

- `packages/platform/relational-server.ts`
- `packages/platform/relational-browser.ts`
- `packages/platform/relational-bootstrap.ts`
- `packages/platform/relational-types.ts`

### 5.2 CRUD 示例仓储

- `packages/platform/relational-repository.ts`

### 5.3 验证表迁移

- `packages/db-schema/migrations/0013_platform_cloudbase_pg_sdk_checks.sql`

### 5.4 验证脚本

- `packages/platform/scripts/verify-cloudbase-pg-sdk.ts`

## 6. 使用方式

### 6.1 服务端初始化

```ts
import {
  getPlatformRelationalServerClient,
  verifyPlatformRelationalConnection,
} from "@zhiqiran/platform/server-entry";

const client = getPlatformRelationalServerClient();
const result = await verifyPlatformRelationalConnection({ client });
```

### 6.2 浏览器初始化

```ts
import { getPlatformRelationalBrowserClient } from "@zhiqiran/platform";

const client = getPlatformRelationalBrowserClient();
```

注意：

1. 浏览器端必须配置 `PLATFORM_PUBLISHABLE_KEY`。
2. 浏览器端只能用于公开或匿名可访问的数据场景。
3. 生产写操作建议仍通过服务端执行，避免把高权限凭证暴露到前端。

### 6.3 CRUD 示例

```ts
import {
  createPlatformCloudbasePgSdkCheck,
  getPlatformCloudbasePgSdkCheckById,
  updatePlatformCloudbasePgSdkCheck,
  deletePlatformCloudbasePgSdkCheck,
} from "@zhiqiran/platform/server-entry";

const created = await createPlatformCloudbasePgSdkCheck({
  label: "sdk-check",
  status: "pending",
});

const fetched = await getPlatformCloudbasePgSdkCheckById(created.id);

const updated = await updatePlatformCloudbasePgSdkCheck(created.id, {
  status: "verified",
});

await deletePlatformCloudbasePgSdkCheck(updated.id);
```

## 7. 验证步骤

### 7.1 自动建表流程

CloudBase PostgreSQL SDK 的 CRUD 访问并不依赖 `DATABASE_URL` / `DIRECT_DATABASE_URL`。当前仓库已经实现以下验证流程：

1. 先通过 `rdb()` 连接 CloudBase PostgreSQL 并检查 `platform_cloudbase_pg_sdk_checks` 是否可访问。
2. 如果表已存在，则直接继续 CRUD 验证。
3. 如果返回“资源不存在”，则自动切换到 CloudBase 管理端 `executePGSql` 能力检查并创建验证表。
4. 建表成功后，再重新执行连接校验与 CRUD 验证。

要启用自动建表，服务端运行环境必须提供：

- `PLATFORM_SECRET_ID`
- `PLATFORM_SECRET_KEY`
- 可选 `PLATFORM_SESSION_TOKEN`

若只提供 `PLATFORM_API_KEY` / `PLATFORM_PUBLISHABLE_KEY`，则可以访问 `rdb()`，但**无法执行自动建表**。

### 7.2 自动建表 DDL
本次验证使用的表为 `platform_cloudbase_pg_sdk_checks`，自动建表使用如下 SQL：

```sql
create table if not exists public.platform_cloudbase_pg_sdk_checks (
  id uuid primary key,
  label text not null,
  status text not null check (status in ('pending', 'verified', 'failed', 'archived')),
  payload jsonb not null default '{}'::jsonb,
  source text not null default 'cloudbase_js_sdk',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists platform_cloudbase_pg_sdk_checks_status_idx
  on public.platform_cloudbase_pg_sdk_checks (status);

create index if not exists platform_cloudbase_pg_sdk_checks_created_at_idx
  on public.platform_cloudbase_pg_sdk_checks (created_at desc);
```

说明：

1. `id` 由应用层使用 `randomUUID()` 生成，不依赖数据库扩展函数。
2. `updated_at` 由应用层更新，不依赖触发器或共享函数。
3. 若自动建表不可用，也可在 CloudBase 控制台 SQL 执行入口手动执行这段 DDL。

### 7.3 运行单元测试

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqiran-shared/packages/platform
pnpm test
```

当前仓库本次验证已覆盖：

1. CRUD 全流程
2. 权限不足错误归一化
3. 连接超时错误归一化
4. 查询字段错误归一化
5. 新增结果为空时的保护性报错

### 7.4 运行在线验证脚本

```bash
cd /Users/anray/Documents/project/zhiqiran/zhiqiran-shared/packages/platform
pnpm verify:cloudbase-pg-sdk
```

脚本会执行：

1. 连接校验
2. 缺表时自动建表
3. 新增记录
4. 按 ID 查询
5. 更新状态
6. 列表查询
7. 删除记录

## 8. 异常处理

本次实现统一把 SDK 错误归一化为 `PlatformRelationalOperationError`，重点覆盖：

1. `DB_PERMISSION_DENIED`：权限不足、鉴权失败
2. `DB_CONNECTION_TIMEOUT`：连接超时
3. `DB_INVALID_QUERY`：参数错误、字段错误、SQL/查询语法错误
4. `DB_OPERATION_FAILED`：其他操作失败
5. `DB_SDK_INIT_FAILED`：SDK 初始化后未返回可用的 `rdb()` 客户端
6. `DB_RESOURCE_NOT_FOUND`：目标表或 PostgreSQL 资源端点不存在、未开放或当前凭证无法命中对应资源
7. `DB_TABLE_BOOTSTRAP_FAILED`：验证表不存在且无法通过 CloudBase 管理端能力自动创建

## 9. 安全要求

1. `PLATFORM_API_KEY`、`PLATFORM_SECRET_ID`、`PLATFORM_SECRET_KEY`、`PLATFORM_SESSION_TOKEN` 只能放服务端环境。
2. `PLATFORM_PUBLISHABLE_KEY` 才允许出现在浏览器环境。
3. 若浏览器端需要访问 CloudBase，必须配置安全来源。
4. 生产环境优先通过服务端 SDK 执行写操作与高权限查询。
5. 验证表仅用于接入验证，不应承载业务核心数据。

## 10. 验证报告

截至当前代码交付，本地验证结果如下：

1. `packages/platform` 类型检查通过。
2. `packages/platform` 单元测试通过，覆盖 CRUD 与关键异常归一化逻辑。
3. Node 侧运行依赖缺口已修复，新增 `@cloudbase/signature-nodejs` 以保证 `@cloudbase/js-sdk` 在服务端可正常导入。
4. 经用户确认，当前 CloudBase 环境的 PostgreSQL 服务已真正开通，且可通过 RDB API 访问。
5. 当前代码已实现“缺表自动建表”流程：先用 `rdb()` 探测，再在需要时切换到 CloudBase 管理端 `executePGSql` 自动建表。
6. 使用 `.env.local` 注入真实 `PLATFORM_ENV_ID`、`PLATFORM_REGION`、`PLATFORM_API_KEY`、`PLATFORM_PUBLISHABLE_KEY`、`PLATFORM_SECRET_ID`、`PLATFORM_SECRET_KEY` 后，在线验证脚本已成功进入真实 CloudBase 请求阶段并通过。
7. 默认验证表 `platform_cloudbase_pg_sdk_checks` 的真库校验结果：
   - `bootstrap.strategy = existing`
   - `connection.ok = true`
   - 新增、按 ID 查询、更新、列表、删除全部成功
8. 为验证“缺表自动建表”分支，又使用临时表 `platform_cloudbase_pg_sdk_checks_tmp_cf0edd918132` 做了真库回归：
   - `bootstrap.existed = false`
   - `bootstrap.created = true`
   - `bootstrap.strategy = manager-node`
   - 建表后 CRUD 全流程成功
   - 测试完成后已执行 `drop table if exists` 清理临时表
9. 因此当前生产前验收结论为：**CloudBase PostgreSQL SDK 真库接入已通过验收**。连接校验、缺表自动建表、CRUD、错误归一化与本地单元测试均已闭环。
10. `.env.local` 中的 `DATABASE_URL` / `DIRECT_DATABASE_URL` 当前仍指向 `127.0.0.1:5432`，但这并不是 CloudBase PostgreSQL SDK 的必需参数；它们仅对应本地直连 Postgres 工具链，不影响 `cloudbase.init(...).rdb()` 这条官方 SDK 访问路径。
