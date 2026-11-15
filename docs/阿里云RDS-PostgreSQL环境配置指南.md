# 阿里云 RDS PostgreSQL 与 OSS 环境配置指南

更新日期：2026-10-27。2026-10-22的历史记录为：知其然平台当时处于开发阶段，尚未购买 RDS 实例，已交付RDS数据库基线、OSS服务端配置/适配器、环境模板、文档及本地检查。本轮未重新核实云资源购买或运行状态，只同步实施计划v2.1的阶段边界；真实初始化、连通、业务与权限结论须以对应I/P执行回执为准，不能从历史记录推断当前云环境已就绪。

学习应用F阶段不创建、探测或连接任何真实阿里云服务，也不进行性能测试；真实RDS/OSS接入在本期G-F及必要的前期RELEASE通过后的I阶段执行，所有性能与恢复时限在P执行。下述真实配置不是F开发前置，其他既有应用继续按各自实施范围维护。

## 1. 接入方式

关系型数据库统一采用阿里云 RDS PostgreSQL，`DB_PROVIDER=aliyun_pg`。服务端通过 `@zhiqiran/platform/database` 中的 `postgres` 驱动连接；共享仓储使用同一连接池。认证仓储的链式查询接口是本项目的参数化 SQL 适配器，不是云数据库 SDK。

浏览器只调用服务端 API，不连接数据库，不配置数据库公开密钥。FDE私有文件采用阿里云OSS，环境配置见第6节；其他业务域的对象存储和托管仍按各自方案管理。

不转移旧数据库数据，不创建、查询或写入 `schema_migrations` 等迁移记录表。Git 中的 SQL 定义是开发阶段初始化来源，不表示数据库中的执行历史。

## 2. 环境文件位置与读取

| 项目 | 模板 | 实际配置文件 |
| --- | --- | --- |
| AI 域 API、知其数 | `zhiqiranai/.env.example` | `zhiqiranai/.env.local` |
| 统一认证中心 com | `zhiqirancom/.env.example` | `zhiqirancom/.env.local` |
| xyz API | `zhiqiranxyz/.env.example` | `zhiqiranxyz/.env.local` |
| learn（应用待实现） | `zhiqiranxyz/.env.example` 已包含OSS变量；数据库沿用xyz服务端变量 | 获得I准入后的real联调可显式使用`zhiqiranxyz/.env.local`，生产按进程注入；F必须先判fixture模式，不读取该文件或继承真实云凭据 |

对既有应用按其运行范围配置；学习应用仅在获得I准入、显式选择real后，才可在对应项目根目录执行 `cp .env.example .env.local`并合并填写真实值。已有文件只更新相关变量，不覆盖其他业务密钥。xyz 的 `apps/api/.env.example` 仅为 API 变量参考，实际 Vite `envDir` 指向 `zhiqiranxyz` 根目录。

API 与知其数的 Vite 配置显式将根环境文件中的 `DB_*`、`DATABASE_URL`、`DIRECT_DATABASE_URL` 放入服务端进程。Vite 按模式加载 `.env`、`.env.local`、`.env.<mode>`、`.env.<mode>.local`；同名变量以模式文件优先，已有进程环境变量优先于文件。修改后重新启动开发进程。

以上描述现有加载行为，不是learn在F直接复用真实配置的许可。learn及本期受影响的www/api受控入口须在调用Vite环境加载器、服务端白名单加载器或配置读取器之前确定`adapterMode`；F使用隔离fixture配置，既不读取根目录真实环境文件，也不将父进程中的真实云凭据交给业务或SDK。具体字段和隔离实现由L1-F02交付，并验证浏览器、SSR、Worker和CLI均无真实云请求；现有加载器尚不能单独证明满足这一契约。

初始化 CLI 只在显式传入 `--env-file` 时读取该文件，已有进程环境变量优先；不会自动搜索其他环境文件。相对路径相对于命令实际工作目录解析，包过滤命令建议传绝对路径。

已构建的 Nitro 服务不会依赖 Vite 在运行时读文件。既有应用按自身运行范围注入变量；learn只在已准入的real联调、P、RELEASE及生产运行中使用部署注入或 Node 22 环境文件参数，F不得运行加载真实环境文件的示例。例如从 xyz API 目录执行：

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

## 6. 学习应用 OSS 环境变量配置

本节真实OSS配置供学习应用I阶段实际联调及后续P、已放行RELEASE和生产运行使用。按实施计划v2.1，F开发阶段使用隔离fixture模式，不加载真实云凭据、不探测服务；本节配置不得作为F开发或构建前置。现有其他应用的运行配置按其自身范围维护。

配置依据为[学习应用技术方案第12.1.1节](../zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md#1211-oss环境配置契约)及[线上阶段实施计划](../zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md#online-scope)。**共享服务端OSS适配器、变量校验和xyz环境模板已实现，并以模拟客户端完成本地检查**。建设范围现已泛化为`apps/learn`；学习应用、管理接口和AccessService尚未实现，真实OSS未验收；填写变量不会自动产生上传或下载业务入口。现有`FDE_*`变量名沿用兼容契约，不表示所有学习用户必须加入FDE班级。

获得I准入并显式选择real后，可将片段合并到 `zhiqiranxyz/.env.local`，不要覆盖其中的数据库、认证等其他配置。`zhiqiranxyz/scripts/server-env.ts`在现有API/www的Vite配置中将DB与OSS白名单变量加载到`process.env`，已有进程变量优先，不加入客户端`define`或`import.meta.env`。learn须先完成第2节的阶段/模式隔离，只有real入口才复用真实值加载；F在读取文件和凭据前进入fixture路径。构建后由部署平台或显式Node `--env-file`向real Web/Worker进程注入，转换沙箱不注入存储凭据。模板默认留空`FDE_STORAGE_PROVIDER`，因此其他xyz应用无需配置OSS；real启用时填写`aliyun_oss`并补齐必需配置，缺配置应拒绝运行而非回退fixture。

### 6.1 ECS部署：实例RAM角色模式

本示例只适用于实际ECS环境，不可当作SAE生产身份方案直接照抄。学习应用只有在I阶段才能验证真实角色和网络；在适用ECS环境为实例绑定RAM角色并授予指定Bucket/前缀所需权限后，再配置：

```dotenv
FDE_STORAGE_PROVIDER=aliyun_oss
FDE_OSS_BUCKET=your-fde-private-bucket
FDE_OSS_REGION=oss-cn-hangzhou
FDE_OSS_ENDPOINT=https://oss-cn-hangzhou-internal.aliyuncs.com
FDE_OSS_ROOT_PREFIX=fde/prod/
FDE_OSS_CREDENTIAL_MODE=ecs_ram_role
# 必须与实例实际绑定的RAM角色名称一致
ALIBABA_CLOUD_ECS_METADATA=fde-web-role
```

该模式不在环境文件中保存AccessKey或SecurityToken；适配器在首次对象操作时通过指定实例角色取得临时凭据，使用IMDSv2（禁用IMDSv1），并为OSS客户端配置凭据刷新；构造适配器不会请求元数据或OSS。`ALIBABA_CLOUD_ECS_METADATA`只是所绑定角色的名称，不会创建、授权或切换RAM角色。一台ECS同一时刻只能绑定一个实例RAM角色；Web与Worker需要独立身份时，应使用分别绑定角色的实例，或另行实现受控STS角色扮演，不能只在同机两个进程中填写不同角色名。[实例RAM角色说明](https://help.aliyun.com/zh/ecs/user-guide/attach-an-instance-ram-role-to-an-ecs-instance)

### 6.2 I阶段真实联调：临时STS模式

已获I准入的联调进程无法使用实例角色时，显式选择real、同地域HTTPS公网endpoint和独立测试Bucket/前缀，并填写同一组STS临时凭据。即使进程运行在开发机上，这也属于I阶段真实联调，不属于F开发：

```dotenv
FDE_STORAGE_PROVIDER=aliyun_oss
FDE_OSS_BUCKET=your-fde-private-test-bucket
FDE_OSS_REGION=oss-cn-hangzhou
FDE_OSS_ENDPOINT=https://oss-cn-hangzhou.aliyuncs.com
FDE_OSS_ROOT_PREFIX=fde/integration/
FDE_OSS_CREDENTIAL_MODE=sts
ALIBABA_CLOUD_ACCESS_KEY_ID=replace-with-sts-access-key-id
ALIBABA_CLOUD_ACCESS_KEY_SECRET=replace-with-sts-access-key-secret
ALIBABA_CLOUD_SECURITY_TOKEN=replace-with-sts-security-token
```

两种模式按运行环境择一使用。STS的ID、Secret、SecurityToken必须配套且未到期；不能将长期AccessKey与临时Token混用。手工填入环境文件的STS凭据到期后需重新获取、更新并重启进程；环境文件本身不具备自动刷新能力。该模式由适配器显式读取STS配置，缺失或失效时明确报错，不回退到主账号凭据、公开对象URL或其他模式。[OSS Node.js凭据配置说明](https://help.aliyun.com/en/oss/node-js-configure-access-credentials)

### 6.3 变量含义与填写规则

| 变量 | 内容与要求 |
| --- | --- |
| `FDE_STORAGE_PROVIDER` | 启用时固定 `aliyun_oss`；空值表示未启用，调用必需配置入口时明确报错；是FDE服务端配置，不替换其他业务域的通用存储配置 |
| `FDE_OSS_BUCKET` | 控制台中的专用私有Bucket名称，不填URL；I/P测试与生产分别配置，F不读取真实Bucket配置 |
| `FDE_OSS_REGION` | 按OSS Node.js SDK格式填写，例如 `oss-cn-hangzhou`，与Bucket实际地域一致 |
| `FDE_OSS_ENDPOINT` | 仅接受与region一致的`https://<region>.aliyuncs.com`或`https://<region>-internal.aliyuncs.com`；不接受自定义域名、路径、非标准端口、认证信息、查询参数；内网地址仅用于实际可达的网络 |
| `FDE_OSS_ROOT_PREFIX` | 对象键的固定业务/环境前缀，例如 `fde/integration/`；不以 `/` 开头，以 `/` 结尾，每段只允许字母/数字开头，后续字母、数字、点、下划线、短横线；不允许空段、`.`或`..`；RAM授权资源范围须覆盖该前缀 |
| `FDE_OSS_CREDENTIAL_MODE` | 显式选择 `ecs_ram_role` 或 `sts`；不能根据缺失凭据静默切换模式 |
| `ALIBABA_CLOUD_ECS_METADATA` | 实例实际绑定的RAM角色名，仅实例角色模式使用 |
| `ALIBABA_CLOUD_ACCESS_KEY_ID` | STS模式的临时AccessKey ID |
| `ALIBABA_CLOUD_ACCESS_KEY_SECRET` | 与临时ID配套的AccessKey Secret |
| `ALIBABA_CLOUD_SECURITY_TOKEN` | 同一组STS凭据的SecurityToken，STS模式不可省略 |

上述Bucket、地域、endpoint、前缀和角色名均为占位示例，须按实际资源填写。生产Web/Worker分别注入各自所需配置和身份；FDE受限文件不使用现有 `VITE_STORAGE_BUCKET`、`STORAGE_PUBLIC_BASE_URL`或共享上传票据中的公开URL作为访问入口。

### 6.4 资源配置与当前边界

环境变量只描述连接参数，不会创建Bucket、设置私有ACL、开启阻止公共访问或配置RAM/Bucket Policy。这些设置只能在获准的I阶段或后续正式运维范围内于阿里云控制面显式完成，F不得探测或修改；运行身份不持有修改访问策略的管理权限。

所有OSS变量仅供服务端使用，不加 `VITE_` 前缀；真实凭据不提交Git，不写入日志，不交给浏览器。应用通过FDE管理接口上传，下载由AccessService检查当前许可后取OSS流返回，不把签名URL作为用户下载入口。对象键仍按技术方案分为准备区和最终对象，生命周期不能误删仍有引用的文件。

2026-10-22已补齐模板、服务端加载与共享适配器，当次未修改真实`.env.local`、创建或验证OSS资源。本轮仅同步文档；原 L1-I01/I02 执行记录供追溯。线上真实角色/STS、网络、上传、私有取流、Range 和撤销由现行 L2-I01/I02 按适用范围复核；性能与时限由各期P01执行，正式部署另由RELEASE记录。原FDE-004/FDE-021只保留历史映射，本指南不提供新的真实云或学习业务通过回执。

### 6.5 服务端接入与调用责任

SSR代码从`@zhiqiran/platform/oss`导入；可信Node Worker从`@zhiqiran/platform/node-entry`导入。客户端入口不导出OSS能力，禁止在浏览器模块导入适配器。固定SDK为`ali-oss@6.23.0`与`@alicloud/credentials@2.4.5`，两份工作区锁文件同步。

以下是已经通过阶段准入并选择real后的服务端接入示意。F使用受控存储实现和合成配置，不调用读取真实环境变量的入口；“构造适配器不发请求”不等于允许F先读取真实凭据。

```typescript
import { createFdeOssStorage, getFdeOssConfig } from "@zhiqiran/platform/oss";

// 可选启用；requireFdeOssConfig()则在未配置时明确报错。
const config = getFdeOssConfig();
if (config) {
  const storage = createFdeOssStorage(config); // 离线构造，不请求OSS或元数据
  // 下述操作仅在管理接口鉴权、用途/MIME/大小检查通过后执行。
  // 对象名须由服务端生成，每次上传使用新的不可变键。
  const key = storage.keyFor("staging/server-generated-uuid.pdf");
  // await storage.putObject(key, readable, { contentType: "application/pdf", maxBytes, signal });
}
```

配置在调用读取函数时校验，不在模块导入时初始化。适配器提供`keyFor`、`putObject`、`headObject`、`getObjectStream`、`deleteObject`、`abortMultipartUpload`；所有对象操作限制在固定前缀内。上传支持Buffer/Readable，逐块校验大小并计算SHA-256，设置对象私有ACL和禁止覆盖头；返回Bucket/键/哈希/大小及不透明ETag，不返回SDK URL。上传中止不代表清理所有遗留对象，调用者负责发布失败补偿及回收。

下载支持单一`bytes=start-end`、`bytes=start-`、`bytes=-suffix` Range，返回选定元数据与Readable。传入请求的AbortSignal，或销毁返回流，会关闭上游响应流；若尚在等待SDK响应头，中止将在响应返回时关闭上游，SDK请求超时上限30秒。业务层负责HTTP状态、HEAD/Range错误映射、重试及每次请求鉴权。SDK请求与流错误统一转为不含凭据/URL的`OssStorageError`；配置错误只包含变量名。

适配器不执行课程审批、引用查询、数据库发布事务、桶策略管理或生命周期配置。删除和中止分片只能在可信任务内调用，回收身份必须先重检数据库引用；设置私有对象ACL不能代替后续桶级阻止公共访问与RAM最小授权。
