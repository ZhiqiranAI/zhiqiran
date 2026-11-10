# L1-I01 隔离环境授权包与测试登记方案

## 2026-11-10 正式 I 准入范围

正式 I 按[现行准入清单](./formal-preparation/resource-admission-v2.json)执行。中央应用认证、独立安全归档及恢复、Learn 应用部署和发布流水线已移出 I 准入。真实业务联调采用受控合成身份和本机候选，接入隔离的真实数据服务。SAE 只承载云工作负载身份探针，用于验证真实 OIDC/RAM/STS。中央认证、归档和应用部署的生产验证在发布前另行安排。

| 项目 | 现状 |
| --- | --- |
| RDS | 上海实例 `pgm-uf6hs61s4ln82yw1` 的正式库 `zhiqiranxyz` 已完成 E1–E3。开发库 `PUBLIC CONNECT` 已撤销，双方 owner 的跨库连接实测均被拒，八个 `NOLOGIN` 角色仅具备正式库的 `CONNECT`。本机 `.env.local` 指向开发库。[双向隔离回执](./formal-preparation/rds-bidirectional-connect-receipt.md) |
| 私有 OSS | Anray 已指定 Bucket `zhiqiranxyz`，控制台确认当前账号的上海 Bucket，ACL 私有、阻止公共访问开启、版本控制未开启 |
| SAE RRSA | 两台探针均成功换取本角色，跨角色请求被拒。同一读凭据到期前读取成功、到期后被拒，换取新凭据后恢复读取。两台探针均为 0 实例。[本轮凭据对照](./formal-preparation/formal-i-expiry-receipt.md) |
| 候选与登记 | 4 个测试文件、11 项断言已注册。候选 `884a85b` 从干净检出通过完整 F，并绑定同 SHA 的 `L1-G-F`。[本轮机器可读回执](./formal-preparation/formal-i-expiry-execution.json) |

### 正式操作审批

[控制台只读回执与集中审批单](./formal-preparation/console-readonly-review.md)记录已核实的目标、正式库只读预检 SQL 和建议时窗。

以下五项是正式 I runner 的逐项范围。Anray 已授权继续推进，具体执行仍须将资源、SQL 或策略摘要和时窗绑定到最终候选。现有 RDS 和探针执行回执记录各自已完成的范围。开发回执 H1–H3 覆盖此前的开发库。

| 操作 | 复核范围 |
| --- | --- |
| `AUTH-RDS` | 对正式 `zhiqiranxyz` 使用 `verify-full` 核对库状态、权限、运行角色和受控测试事务。先确定实例、CA、账号引用和精确测试数据 |
| `AUTH-DDL` | 核实空库或既有库状态后，由独立管理身份执行已复核的精确 SQL。建表、角色和赋权单独签批 |
| `AUTH-STS` | 核实隔离网络与 RRSA 可用性，复核命名空间、角色信任、授权差异及回收步骤，分阶段允许探针配置、角色交换、刷新、拒绝和撤权 |
| `AUTH-OSS` | 只在 `zhiqiranxyz` 内执行批准键的 HEAD、GET、Range、有限写入、取消和指定分片中止。拒绝对照键和应用产物键须独立登记。[对象范围草案](./formal-preparation/oss-sts-probe-draft.json) |
| `AUTH-DELETE` | 只清理本轮实际创建且登记的精确对象，核对剩余对象及版本。写入结果未知时先查询 |

候选 `884a85b` 的正式 I 准入为 `READY`。默认 30 秒的正式入口运行 11 项，全部通过，结果为 `PASS_I`。数据库测试行和四个 OSS 固定键均已独立复核无残留，两台探针已停机，四键临时授权已解除。[L1-I01-03 逐项复核与归档](../../execution/learn/L1-I01-03/attempt-01/report.md) · [本轮回执](./formal-preparation/formal-i-expiry-receipt.md) · [上一候选回执](./formal-preparation/formal-i-retry-receipt.md)

本机清单核对通过 `PASS_OFFLINE_PREPARATION_ONLY`，可用 `node zhiqiranxyz/docs/admission/l1-i01/formal-preparation/verify-readiness.mjs` 复核。

## 2026-11-10 开发联调收口记录

开发混合联调已收口。上次独立只读回执确认，`zhiqiranxyztest` 上的合成业务样例及可清理关联行均为 0。Anray 确认保留 `hybrid-download` 的代次标记（回执观测值 6）和 51 条正常审计记录。隔离检出的 8 个源码变更已封存为以 `039cd733` 为基线的开发补丁，并验证可在干净基线上重放。[收口回执](./formal-preparation/closeout-receipt.json)

收口时复核了原 F Gate 的 630 个源码输入、15 个封存文件和 8 份原始证据。8 项既有门禁检查、12 项授权包检查、49 项 fixture 定向测试通过。当时的 8 项授权请求和 18 项拟注册断言作为历史证据保留。下文的早期审批记录及旧范围以当时回执为准。正式 I 执行范围按本页顶部现行方案。

## 2026-11-09 配置与操作复核单

已复查 `zhiqiranxyz/.env.local`，数据库连接串、CA 路径及有效期、OSS Bucket 格式和 Region/HTTPS Endpoint 对应关系均通过本地检查。Anray 确认本轮使用当前本机，数据库和 Bucket 专用于本轮，Bucket 为空。Howell 为执行人，Anray 为负责人、复核人及事故联系人。开发测试库已由库 owner `zhiqiranxyztest` 完成初始化和提交后只读核验。对象存储本轮使用 fixture。

### 集中确认清单

Anray 已确认以下三项。只读预检与后续正式操作分别登记。

| 编号 | 已确认 | 执行范围 |
| --- | --- | --- |
| A | Anray 指定 `zhiqiranxyztest` 为预检登录名，批准 Howell 从当前本机连接同一测试库。凭据来自 `zhiqiranxyz/.env.local` 中的 `DATABASE_URL` | `verify-full` TLS 和只读目录查询通过。实测该账号为库 owner |
| B | 北京时间 2026-11-09 20:00 至 2026-11-10 20:00 | 时窗仅适用于 A 项。建表、赋权、账号登录启用和测试写事务各按正式授权复核 |
| C | 本轮使用本地模拟对象存储 | 使用现有 Learn fixture 路径，真实 `AUTH-OSS`、`AUTH-DELETE`、`AUTH-STS` 为 `NOT_RUN`，后续真实 I 仍要求真实存储验证 |

Anray 已确认本轮开发验证统一使用 `zhiqiranxyztest`，并沿用本地模拟存储。已批准并执行该测试库初始化和新对象权限收紧，见[单账号初始化审批单](#单账号初始化审批单)。下表用于后续正式 I 准入。

| 后续确认 | 审批所依据的材料 |
| --- | --- |
| 初始化、创建角色、赋权及启用登录（`AUTH-DDL`），然后运行测试事务（`AUTH-RDS`） | 管理员预检、匹配实际候选的 SQL 和摘要。`AUTH-DDL` 要明确批准在此实例创建八个具名角色，以及在该测试库收回 `PUBLIC TEMPORARY`、创建 Learn 对象和按角色赋权。启用登录按获准入口逐一执行 |
| 私有文件验证（`AUTH-OSS`）、临时身份测试（`AUTH-STS`）和对象删除（`AUTH-DELETE`） | 指定 Bucket、角色、测试对象键和前缀。写入和分片取消列入 `AUTH-OSS` 的明细，删除按本轮清单单独批准。若需新建或修改身份策略，附实际变更内容 |
| 登录与指定测试账号停用和恢复（`AUTH-SSO`）、归档和恢复演练（`AUTH-ARCHIVE`） | 隔离认证环境、合成账号清单、独立归档与备份、隔离恢复目标及维护身份 |
| 镜像构建和隔离部署（`AUTH-DEPLOY`） | I 测试登记、受影响 F 复验和新 Gate、四单元产物及目标清单。按构建前准入和实际镜像摘要分步复核 |

当前正式授权包仍是 `DRAFT / BLOCKED`，真实 I 联调为 `NOT_RUN`。

| 配置项 | 本地检查结果 | 拟采用的值或处理 |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL 地址、库名、用户名和密码均可解析，已去除 `sslmode=require` | `verify-full` 已连通，当前账号为库 owner。Learn 运行连接需改用各入口的专用账号 |
| `DB_SSL_CA_FILE` | 更新后的 CA 可读 | 已用该 CA 校验 RDS 服务端证书和主机名，后续按服务挂载 |
| `LEARN_OSS_BUCKET` | 名称格式通过 | 取本地值，待核对私有访问和专用测试范围 |
| `LEARN_OSS_REGION` | 格式通过，与 Endpoint 主机名一致 | 取本地值 |
| `LEARN_OSS_ENDPOINT` | 已填 HTTPS 公网区域 Endpoint，和 Region 一致 | 本机使用已填公网 Endpoint，实际访问待核验 |

五项配置的本地检查结果为 `LOCAL_FORMAT_ONLY`。真实 RDS 核对结果见下方。Anray 已在控制台确认本机出口 IP 在 RDS 白名单内、已有独立 SQL 管理员，以及测试 Bucket 为私有且已开启阻止公共访问。OSS API 访问与角色权限仍待验证。

### RDS 只读核对回执

Anray 批准 Howell 在北京时间 2026-11-09 当日，从当前本机对 `pgm-uf6hs61s4ln82yw1` 上 `.env.local` 指向的测试库进行 TLS 连接和只读目录核对。该授权仅覆盖 `AUTH-RDS` 的连接及目录查询部分。测试事务、初始化及赋权各按原审批范围记录。

| 核对项 | 13 时段的实测结果 |
| --- | --- |
| 配置与授权目标 | 地址中的实例标识与批准目标匹配，使用已填公网地址，CA 可读，`DB_SSL_MODE=verify-full` |
| 公网 DNS 和 TCP | 13:03（北京时间）解析到公网 IPv4，连接指定端口成功 |
| PostgreSQL TLS 协商 | 直接探针发送 PostgreSQL `SSLRequest` 后收到 `N`，连接端点拒绝协商 TLS。正常客户端在该阶段返回 `ECONNRESET`。证书链、主机名核验及账号认证未开始 |
| 库状态与运行权限 | `NOT_RUN`，未建立数据库会话，未执行 SQL。空库与运行身份仍为负责人声明 |
| 初始化及赋权 | `NOT_RUN`，待审阅 SQL 并单独批准 |

Anray 随后确认 SSL 已开启、保护主机与公网地址一致，CA 已更新。13:07 使用更新后的 CA 按 `verify-full` 重试，客户端返回 `ECONNRESET`。13:08 无凭据探针确认公网 5432 端口 TCP 可达，`SSLRequest` 仍收到 `N`。本机 CA 可读且存在有效期内的证书。连接尚未进入证书校验和账号认证。

13:10:54（北京时间），留出 SSL 生效窗口后再次探测同一端点。TCP 成功，`SSLRequest` 仍返回 `N`。该次只读核对为 `BLOCKED`，空库和运行权限为 `NOT_RUN`，探针在认证前结束。

#### 19:11 重试通过

北京时间 2026-11-09 19:10:56 至 19:11:01，按原授权从本机连接指定库。使用更新后的 CA 校验证书链和公网主机名，服务端 `pg_stat_ssl` 返回 TLS 1.3（`TLS_AES_256_GCM_SHA384`）。会话登录身份和数据库与本地配置一致，`transaction_read_only=on`。只读授权在 2026-11-10 00:00 到期。

| 核对项 | 实测结果 |
| --- | --- |
| PostgreSQL 版本 | 18.6（`server_version_num=180006`） |
| 空库 | 排除系统 schema 和扩展自带对象后，表、视图、序列、例程均为 0。Learn 关系及例程均为 0 |
| 当前账号 | 具备 `CONNECT`、数据库级 `CREATE`、`TEMP` 及 `public` 的 `USAGE`、`CREATE`。是数据库 owner。`public` 的 `CREATE` 未授予 `PUBLIC` |
| 角色属性 | 非超级用户，无 `CREATEDB`、`CREATEROLE`、复制或 `BYPASSRLS`。目录查询未发现可达的其他角色成员关系 |
| Learn 运行身份 | 当前账号的名称与候选的运行角色不符，目录中也没有候选定义的八个 `learn_*_runtime` 角色。应用表和函数的最小授权要在建库后验证 |

本次 TLS 与只读目录核对通过。当前登录是库 owner，具有 DDL 能力，不能作为 Learn 运行身份。待复核的 SQL 顺序为由独立管理员确认目标库与对象归属，准备各入口的专用运行角色，再执行绑定候选的 `001–016` 和 `permissions.sql`，最后逐角色核验禁止 schema `CREATE`、禁止直接访问业务表及允许指定函数。初始化及赋权为 `NOT_RUN`，正式 I 准入为 `BLOCKED`。

### zhiqiranxyztest 只读预检回执

Anray 授权 Howell 在北京时间 2026-11-09 20:00 至 2026-11-10 20:00，从当前本机用 `zhiqiranxyztest` 连接 `pgm-uf6hs61s4ln82yw1` 上 `.env.local` 指向的同一测试库，范围为 TLS 连接与只读目录核对。北京时间 2026-11-09 20:38:01 至 20:38:10，按登记 CA 验证证书链与主机名，服务端报告 TLS 1.3，目标库和登录身份匹配，`transaction_read_only=on`。结果为 `PASS_READ_ONLY`。

| 预检项 | 实测结果 |
| --- | --- |
| 数据库状态 | PostgreSQL 18.6 主库。排除系统及扩展对象后，关系数和例程数均为 0，八个 Learn 运行角色均未占用 |
| 登录身份 | `zhiqiranxyztest` 是库 owner，非超级用户。具备 `CREATEDB`、`CREATEROLE`、复制与 `BYPASSRLS` 属性，仅作为管理候选身份 |
| 可见权限 | 具备 `public` 的 `USAGE`、`CREATE`，具备数据库 `CONNECT`、`TEMPORARY` 转授权选项。`PUBLIC` 当前仍有 `TEMPORARY` |
| 初始化前置条件 | 当时的复核稿要求登录身份与库 owner 不同，该项不满足。当前开发入口按单账号决定修订。初始化、建角色、赋权及测试事务为 `NOT_RUN`，正式 `AUTH-RDS` 和 `AUTH-DDL` 保持 `NOT_GRANTED` |
| 本地存储 | 在隔离环境变量、拒绝外网的 fixture 下复跑 `objects.test.ts`（8 项）和 `runner.test.ts`（7 项），全部通过。真实 OSS/STS 及对象删除为 `NOT_RUN` |

### zhiqiranxyz 只读预检历史回执

北京时间 2026-11-09 20:24:32，Howell 按已登记时窗，用 `zhiqiranxyz` 连接同一测试库。`DATABASE_URL` 提供目标与密码，登录名采用 Anray 单独确认的值。连接使用已登记 CA 校验证书链和主机名，服务端报告 TLS 1.3，`transaction_read_only=on`。会话身份和数据库均匹配。只读连接及目录查询为 `PASS`。

| 预检项目 | 实测 |
| --- | --- |
| PostgreSQL 与目标状态 | PostgreSQL 18.6。排除系统及扩展对象后，表、视图、序列等关系数为 0，例程数为 0。八个具名 Learn 运行角色均未占用 |
| 管理员身份 | `zhiqiranxyz` 非库 owner、非超级用户，无 owner 继承或切换权限，无 `CREATEROLE` |
| Schema 与数据库权限 | 有 `public` 的 `USAGE`，无 `CREATE`。数据库 `CONNECT` 和 `TEMPORARY` 均无转授权选项。`PUBLIC` 当前具有 `TEMPORARY` |
| 初始化结论 | 当前身份执行 [初始化入口](./sql-review/01-initialize.sql) 的权限前置条件不满足。初始化及赋权 `NOT_RUN`，`AUTH-DDL` 保持 `NOT_GRANTED` |
| 本地存储 | `objects.test.ts` 8 项和 `runner.test.ts` 7 项通过。真实 OSS 和 STS 仍为 `NOT_RUN` |

### 单账号初始化审批单

本轮目标为 `pgm-uf6hs61s4ln82yw1` 上经执行前只读核对的空测试库，执行账号和新对象所有者均为 `zhiqiranxyztest`。Anray 批准 Howell 从批准消息发出起至北京时间 2026-11-10 20:00 执行摘要 `2fee8324` 对应的 SQL。授权状态为 `APPROVED`。审批和复核数据见[执行回执](./sql-review/owner-init-receipt.json)。

| 类别 | 本次提交审批的精确范围 |
| --- | --- |
| 建表及初始化 | 在该测试库的 `public` schema 中按原候选 `039cd733` 的 `001–016` 创建 Learn 对象。本机演练创建 84 张表和 168 个例程，包含配套索引、约束、触发器、RLS 设置和候选自带的初始化记录 |
| 建角色 | 0 个。八个应用运行角色本轮不创建、不启用 |
| 赋权与撤权 | 0 条 `GRANT`，跳过 `permissions.sql`。保留候选原有的 `PUBLIC` 撤权，并收回本次新建 Learn 例程的 `PUBLIC EXECUTE`。测试库级 `CONNECT` 和 `TEMPORARY` 权限维持现状 |
| 结果核对 | 提交前检查关键对象和额外 ACL。提交后只读清点对象与权限，确认提交状态 |

审批绑定下方完整 SQL 的 SHA-256。北京时间 2026-11-09 21:00:40 提交事务，21:01:07 收到 PostgreSQL 的 `COMMIT` 确认，21:01:14 完成另一个 `verify-full` 只读会话的复核。

| 复核项 | 实测结果 |
| --- | --- |
| 目标和连接 | 同一测试库、同一库 owner，PostgreSQL 18.6，TLS 1.3，复核事务为只读 |
| 新建对象 | 84 张表、109 个索引、168 个例程、96 个用户触发器。84 张表已启用 RLS |
| 所有者和授权 | Learn 对象所有者均为 `zhiqiranxyztest`。显式授予其他账号或 `PUBLIC` 的 ACL 条目为 0。八个候选运行角色仍未创建，数据库级 ACL 与初始化前一致 |
| 执行状态 | `COMMIT_ACKNOWLEDGED`，只读复核 `PASS_READ_ONLY`。第一次客户端在准备连接时中断，重新连接确认目标仍为空且无遗留初始化会话后，提交了唯一一次 DDL 事务 |

### 初始化与赋权 SQL 复核稿

[SQL 入口](./sql-review/01-initialize.sql)由[本地生成脚本](./sql-review/render-owner-init.py)读取冻结候选 `039cd7331af6616e2c1eb9e3745164743489be14` 和[候选 SQL 摘要](./sql-review/candidate-sql.sha256)，核对全部 17 个文件。生成器合并 `001–016`，仅替换各文件外层事务边界，跳过正式角色赋权文件。运行生成器只输出 SQL，供复核和计算摘要。

```sh
python3 zhiqiranxyz/docs/admission/l1-i01/sql-review/render-owner-init.py
```

| 待执行产物 | SHA-256 |
| --- | --- |
| 生成的完整 SQL | `2fee83241de9f5107efad2b9ca208eb96552872408b6d1c20219177b03e7c385` |
| SQL 入口 | `b8492c2b112640dde3863b779e6c29d2d80b624418a49df3e2ea1b9838f27cb9` |
| 本地生成脚本 | `b189029f404213087204f566691adf069eae7bee3d6c87a104653d9e4a9dd65f` |

批准后，执行器先从 `.env.local` 复核登录名和目标指纹，再按登记 CA 使用 `verify-full` 连接。执行器向同一会话传入 `l1_i01.approval_ref`、`approved_from`、`approved_until`、`target_host` 和 `target_port`，后四项也使用 `l1_i01.` 前缀。SQL 核验时窗、登录名、库 owner、目标指纹、PostgreSQL 18、TLS、空库和八个角色名的占用情况。加事务锁后一次提交。SQL 出错时事务回滚，提交状态不明时先只读核查。

本机嵌入式 PostgreSQL 演练验证了缺少批准参数和错误目标时拒绝执行。单独绕开依赖真实 RDS 的预检后，测试确认事务内创建 84 张表和 168 个例程，Learn 例程没有 owner 以外的显式执行权，提交前故障可回滚全部对象。真实 RDS 的单账号初始化和独立只读核验结果记录在[审批单](#单账号初始化审批单)。

单账号结果只用于开发验证。该账号具有库 owner 和 `BYPASSRLS` 权限，无法作为最小权限或 RLS 隔离的证据。[角色验证 SQL](./sql-review/02-verify-roles.sql)供将来正式 I 使用。正式 I 准入仍为 `BLOCKED`。

### 本机测试顺序

1. 先用现有 fixture 启动器验证 Learn 和 www 的本机功能。此路径使用本地数据与替代认证和对象传输，可在准备云配置时并行完成。
2. 本机通过 `verify-full` 核对服务端身份，并查询 PostgreSQL 版本、当前库和角色、业务表清单及授权。单账号 `001–016` 初始化和提交后只读核对已完成。
3. 本机运行真实 Learn Web 需要 HTTPS 及中央认证。拟用 `https://learn.l1-i01.test:8443`、`https://www.l1-i01.test:8443`、`https://auth.l1-i01.test:8443` 指向本机回环地址，采用本地证书及测试 Cookie 域 `.l1-i01.test`，单独生成会话和 CSRF 密钥。现有 real 启动器要求 HTTPS 并拒绝字面 `localhost` 和回环 IP。认证 API 的测试库、合成账号及回跳白名单由执行人单独整理。
4. 本机使用私有 OSS 的真实应用路径需要 `LEARN_OSS_ROLE_ARN`、`LEARN_OSS_OIDC_PROVIDER_ARN` 和有效 OIDC Token 文件。当前本地配置没有这三项。若已有可信签发方，再核对本机能否取得符合信任策略的令牌。未具备身份时，先用 fixture 验证应用对象链路，将真实 OSS 和 STS 项标为 `NOT_RUN`。真实 SAE 身份、容器目标和四单元部署纳入后续正式准入。

本机方案使用现有批准流程。RDS 只读核对、初始化、对象写入和删除分别记录。正式 L1-I01 还需登记真实测试、复验受影响 F 项并冻结候选，本机的阶段结果单独记录。

### 本机开发联调复核

开发联调使用与测试库 `001–016` 匹配的 Learn 源码 `039cd733`。当前 `main` 已包含后续期代码和数据库步骤，不能据此直接启动连接该库。已在本机核对 `.env.local` 的 `zhiqiranxyztest`、数据库目标指纹和 CA，并与初始化回执匹配。真实连接使用已登记 CA 和 `verify-full`，运行时仅注入本步骤所需的数据库参数。

| 验证入口 | 可验证的范围 |
| --- | --- |
| Learn `dev` 和 fixture smoke | 本地 PGlite、模拟认证、本地文件和本机 SSR。启动器限制在回环地址，清除继承的真实配置，并拒绝外网 |
| Learn `start:production` | 要求 real 模式、隔离 HTTPS Learn/认证 Origin、CSRF 密钥和安全归档。文件操作进入真实对象存储适配器。配置形状检查通过，启用 fixture 标记时入口会拒绝 |
| 本次开发探针 | 真实 PostgreSQL 连接和工作台 SQL 探针通过。本机混合联调入口先在本地数据库验收，随后通过真实测试库、模拟认证和本地文件的限定 HTTP 联调 |

在冻结 Learn 源码的临时副本上，复用工作区已安装依赖，完成启动策略、工作台、模拟认证、对象、下载和文档共 63 项测试，以及 Learn Web 和 Worker 构建。完整 fixture 冒烟通过，覆盖本机 HTTP、Chromium、下载包离线打开和运维路径。另在临时目录直接验证了模拟存储的写入、HEAD、Range 和删除。下列两份 SQL 已用本机 PGlite 的 `001–016` 结构演练，确认错误账号与占用测试标识会拒绝执行。真实测试库结果见[执行回执](./development/rds-probe-receipt.json)。

#### 真实库探针审批与执行

Anray 已批准 Howell 从批准消息发出起至北京时间 2026-11-10 20:00，在当前本机用 `zhiqiranxyztest` 连接初始化回执指向的测试库执行 A+B。对象存储继续使用本地模拟。B 的前后检查使用 A 的查询范围。

| 编号 | 操作 | 结果判定 |
| --- | --- | --- |
| A `DEV-RDS-READ` | 使用 `verify-full` 连接并执行[只读 SQL](./development/01-read-only.sql)，查询会话、版本、Learn 表与例程数量、工作台函数及测试标识占用情况 | 只读事务。TLS、目标和账号匹配，表与例程数量分别为 84 和 168，探针记录为 0 |
| B `DEV-RDS-ROLLBACK` | 执行[回滚 SQL](./development/02-rollback.sql)，在单个事务内写入两个合成账号和一个合成目标。工作台查询分别核对两人的目标数量。触发器会在同一事务暂时写入安全日志和更新游标 | 明确 `ROLLBACK`，然后用独立只读会话确认探针记录为 0，安全游标与基线相同。标识被占用或出现异常时停止并核对 |

| 已执行 SQL | SHA-256 |
| --- | --- |
| A | `a20fc02847ec415cc83acddda3bf84c3edd59165c10211df9631b5abb531aa41` |
| B | `b0fa05c52374e0374534a9a1ae897f9e248216483e97705ef69c1b49bd6ab871` |

北京时间 2026-11-09 21:31:01，A 通过。连接为 `verify-full`，数据库为 PostgreSQL 18.6，确认 84 张表和 168 个例程，测试账号与目标均为 0，安全游标为 `0`。B 验证了两个合成账号分别看到 1 个和 0 个目标，确认触发器将事务内游标推进 3，并于 21:31:05 收到 `ROLLBACK` 确认。

首次独立只读复核连接超时。仅重试只读查询，于 21:31:45 在新连接上确认测试账号和目标仍为 0，安全游标恢复为 `0`。B 执行一次。审批、执行和复核时间见[探针回执](./development/rds-probe-receipt.json)。

上述范围只覆盖只读查询和可回滚的合成记录。本轮开发验证不计入正式 I、数据库最小权限、RLS 隔离或真实 OSS/STS 验收。

#### 本机混合联调入口验收

隔离检出位于 `.artifacts/learn-i01-hybrid`，基线为 `039cd7331af6616e2c1eb9e3745164743489be14`。新增入口复用 Learn SSR、模拟登录与文件授权逻辑，注入由 `001–016` 初始化的临时 PGlite 和本地文件。子进程使用独立环境并加载 fixture 外网拦截，监听地址固定为 `127.0.0.1:3042`。依赖复用工作区已安装版本。

在隔离检出的 `zhiqiranxyz/apps/learn` 内执行：

```sh
node scripts/run.mjs build
node scripts/dev-hybrid.mjs
```

打开 `http://127.0.0.1:3042/auth/login?returnTo=%2Fworkspace`，选择本地学习账号。自动验收使用 `node scripts/dev-hybrid-smoke.mjs`，启动前该端口需空闲。

Web 和 Worker 构建通过。通过系统套接字列表确认唯一监听地址，注入的 `0.0.0.0` 和备用端口均未生效。模拟登录后工作台 SSR 返回 200，API 返回 1 个自学项目、0 个班级项目和 1 个个人目标。文件 HEAD 返回 200、长度 30 且无响应体，Range 返回 206、`bytes 0-4/30`，内容为 `Learn`。越权 HEAD 返回 403，超出范围的请求返回 416。验收记录为 `PASS_LOCAL_HYBRID_HTTP`。[本机 HTTP 验收回执](./development/local-hybrid-http-receipt.json)

#### 真实测试库混合联调审批与执行

Anray 批准 H1–H3，Howell 在隔离检出中增加一次性真实 PostgreSQL 联调脚本。脚本核对目标和审批材料摘要，独立控制固定样例的写入和清理。HTTP 入口仅绑定 `127.0.0.1:3042`，只开放模拟登录、工作台和指定文件，应用数据库事务为只读。模拟登录和本地文件继续在回环服务上运行。此前 A+B 只覆盖其已审阅 SQL。

| 编号 | 已批准的操作范围 |
| --- | --- |
| H1 连接与应用只读 | 在指定时窗从当前本机用 `zhiqiranxyztest`、已登记 CA 和 `verify-full` 连接同一开发库。先核对目标、结构和样例标识空闲，再允许工作台、指定文件 HEAD／Range 所需的只读查询。模拟登录在本机内存完成 |
| H2 写入合成数据 | 如需跨请求保留样例，按审阅后的 SQL 插入 `fixture-learner`、`fixture-other`、两个目标和固定 `hybrid-*` 课程、报名、课节、节点、文件元数据、访问绑定及下载批准。测试文件本体留在本机。批准前核对主键未被占用，并列明安全日志和游标的触发器副作用 |
| H3 清理合成数据 | 比对 H2 写入的行快照，按反向依赖顺序删除精确样例行及可清理派生行，再用独立只读会话确认这 19 个样例键均无残留。安全日志、游标和防复用代次标记按机制保留 |

北京时间 2026-11-09 23:04:48，最终 H1–H3 复验完成。连接以 `verify-full` 验证，PostgreSQL 18.6 的 84 张 Learn 表和 168 个例程与初始化回执一致。模拟登录后工作台返回 1 个自学项目和 1 个个人目标。文件 HEAD 返回 200，Range 返回 206 和 `bytes 0-4/30`，越权请求返回 403。管理和写入路由在回环入口拒绝访问。

早期的只读基线查询曾被取消，另一次连接超时。随后两次执行完成样例写入和清理，但授权学员的 HEAD 返回 403。只读参数诊断证实 postgres.js 将已序列化的上下文再编码为 JSON 字符串。隔离联调驱动把 SQL 中显式转为 `jsonb` 的 JSON 文本按文本绑定，授权函数在最终复验收到 JSON 对象。此前的回滚诊断没有增加持久审计记录。

最终清理提交后另开只读连接核对，样例行数为 0。三轮已提交的样例写入和清理各保留 17 条审计记录，共 51 条，安全游标为 51。下载绑定 `hybrid-download` 的代次标记保留，最终代次为 6。自动审批拒绝额外删除该标记，因为它防止旧授权代次被复用，用户审批未单独列明这类安全记录的删除。

结果为 `PASS_DEVELOPMENT_HYBRID_HTTP_WITH_AUDIT_RETAINED`，完整执行、失败重试及独立复核见[真实库混合联调回执](./development/hybrid-rds-http-receipt.json)。真实 OSS/STS 为 `NOT_RUN`，正式 I 准入保持 `BLOCKED`。

### 历史运行配置草案

下表为未来正式 I 配置。当前开发验证使用已确认的单一数据库账号和本地模拟存储。现有启动器分别采用 real 或 fixture 模式，真实 RDS 预检和本机 fixture 测试分别记录。

| 单元 | 配置方案 | 需要实际环境提供的值 |
| --- | --- | --- |
| Learn Web | 批准后的目标注入 `LEARN_ADAPTER_MODE=real`、`DB_PROVIDER=aliyun_pg`、`DB_SSL_MODE=verify-full`、`LEARN_OSS_ROOT_PREFIX=learn/`。`DATABASE_URL` 绑定 `learn_web_runtime`。配置私有对象读取、独立共享归档和 CSRF 密钥引用 | `LEARN_ORIGIN`、`LEARN_AUTH_ORIGIN` 的隔离 HTTPS 地址。运行账号、CA 挂载、RAM 角色和归档挂载由执行人根据实际目标登记 |
| Learn Worker | 共用上列模式、TLS 和根前缀规则。打包、转换编排、文档生成、回收分别用 `learn_worker_runtime`、`learn_conversion_runtime`、`learn_document_runtime`、`learn_collector_runtime`。每个入口注入自己的数据库和对象身份，回收入口在删除范围批准后才启用 | 每入口的运行账号、`LEARN_OSS_ROLE_ARN`、`LEARN_OSS_OIDC_PROVIDER_ARN`、只读 `LEARN_OSS_OIDC_TOKEN_FILE`，以及与 Web 共享的归档卷 |
| 转换器 | 执行宿主按 `LEARN_CONVERTER_IMAGE_DIGEST` 固定镜像。转换容器只接收任务目录，使用无网络、非 root、只读根和资源限制 | 可执行相应隔离命令的宿主、基础镜像及产物摘要 |
| www 和中央认证 API | www 使用隔离产物和公开地址。认证 API 单独登记版本、`AUTH_BASE_URL`、Cookie 域、`AUTH_ALLOWED_RETURN_TO_ORIGINS` 和测试账号。由执行人按实际 Origin 生成白名单和密钥引用 | www 与认证 API 的隔离 HTTPS 地址、认证 API 版本或维护人、可分配的合成师生账号 |
| SQL 管理及维护 | 由独立 SQL 管理员核实库状态。批准空库使用 `001–016` 与 `permissions.sql`，按修订候选复核 SQL。已有库准备前向 SQL。维护身份使用独立归档、备份卷和隔离恢复目标 | PostgreSQL 主版本、空库或已有库证明、独立管理身份及卷和恢复目标标识 |

本机 HTTPS 草案沿用 `*.l1-i01.test:8443`，由本地代理转发各服务。Learn 的 `LEARN_ORIGIN` 指向 `https://learn.l1-i01.test:8443`，`LEARN_AUTH_ORIGIN` 与认证 API 的 `AUTH_BASE_URL` 均指向 `https://auth.l1-i01.test:8443`，www 使用 `https://www.l1-i01.test:8443` 并把 `VITE_AUTH_BASE_URL` 指向同一认证入口。认证 API 的 `AUTH_ALLOWED_RETURN_TO_ORIGINS` 只列这两个页面 Origin，Cookie 域使用 `.l1-i01.test`，Cookie 名拟用 `zr_l1_i01_session`。会话和 CSRF 密钥分别生成并注入。认证 API 单独使用隔离认证库与合成账号，Learn 的库 owner 连接仅作为目标资料，按入口注入各自运行连接。代理、证书、认证库、账号和密钥引用待落地，HTTPS 与 SSO 为 `NOT_RUN`。

由执行人核实角色授予、挂载、证书链与实际环境匹配，再填写 `LEARN_SECURITY_ARCHIVE_DIRECTORY`、`LEARN_SECURITY_ARCHIVE_STORAGE_ID`、`LEARN_SECURITY_ARCHIVE_SHARED`。密钥生成、注入和摘要均按实际服务分别登记。对象存储计划将直接探针限定于 `learn/i01/<本轮编号>/`，应用生成的包与文档另按预登记的本轮作业 ID 和对象键限定。候选 SQL 会生成 `learn/packages/<作业ID>/…` 等固定键，部署前需要证明角色策略与这些实际键匹配。若现有 Bucket 无法做到这一点，优先选独立测试 Bucket。

候选建议以 `039cd733` 的首批线下范围为基线，准备包含 I 套件登记的修订候选。登记 7 个文件与 18 项断言后，复验受影响 F 项并绑定新 Gate。首批仍为 D02、D06、D16。基础镜像摘要、四单元产物和目标映射由执行人在确定候选后登记，Flow 当前保持关闭。

### 历史八项授权范围

下表供逐项决定。当前八项均为 `NOT_GRANTED`。批准时由执行人记录批准人、起止时间、精确资源范围和回执，并写入 [授权申请](./authorization-request.json)。

| 请求 | 拟批准的操作和范围 | 批准前待明确 |
| --- | --- | --- |
| `AUTH-SSO` | 在指定隔离认证 API 上用合成师生账号验证登录、会话、退出、指定账号停用及恢复 | 认证版本、Origin、账号与角色清单及事件来源 |
| `AUTH-RDS` | 连接本次测试数据库，读取版本、库状态、角色与授权事实，运行受限事务及回滚验证 | 指定实例、库、运行身份与接入网络 |
| `AUTH-DDL` | 独立管理员在指定库执行已审阅且固定摘要的初始化或前向 SQL 与显式赋权 | 先确认库状态，再提交 SQL 清单、摘要及管理员身份供单独批准 |
| `AUTH-OSS` | 对本轮对象做私有 HEAD、GET、Range、上传和取消分片上传，按方案验证受限失败路径 | Bucket、对象键范围、各操作角色与失败探针范围 |
| `AUTH-DELETE` | 仅删除本轮已登记的对象键，登记未清理对象 | 独立删除身份、运行前缀及精确清理清单 |
| `AUTH-STS` | 指定服务换取临时凭据，验证过期、刷新及越权拒绝 | 对应的服务身份、OIDC 信任及挂载路径。创建或修改云策略需要具体变更范围 |
| `AUTH-ARCHIVE` | 使用指定独立归档及备份卷，验证持久化和未知确认时的写入拦截 | 归档、备份、维护角色及隔离恢复目标。实际恢复须有独立回执 |
| `AUTH-DEPLOY` | 复核准入后构建固定镜像，按摘要部署至指定隔离目标，并执行健康和隔离验证 | 四单元、私有镜像仓库、部署映射、配置摘要、回退产物与批准时窗 |

### 历史控制台核对项

| 确认项 | 控制台入口 | 回传结果 |
| --- | --- | --- |
| 本机能否访问 RDS | **RDS → 实例列表 → 目标实例 → 数据库连接**，对照 `.env.local` 的主机与端口是否为已开通的外网地址。若走已有 VPN 等私网通道，确认走该通道。公网直连再到实例 **白名单与安全组** 查看本机出口 IP 的白名单状态 | 实例 ID、外网或已有私网通道、白名单已放行或待配置。[连接地址](https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/view-and-change-the-endpoints-and-port-numbers-of-an-apsaradb-rds-for-postgresql-instance) · [白名单](https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/configure-an-ip-address-whitelist-for-an-apsaradb-rds-for-postgresql-instance-1) |
| 是否已有独立 SQL 管理员 | **RDS → 目标实例 → 账号管理**，确认是否有独立的高权限账号或可负责空库初始化的管理员 | 有或待准备。版本、业务表清单和实际角色授权由执行人通过获准的只读查询核对。[RDS 账号类型与权限](https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/create-a-database-and-an-account-on-an-apsaradb-rds-for-postgresql-instance) |
| OSS 是否保持私有 | **OSS → Bucket 列表 → 目标 Bucket → 权限控制 → 读写权限 / 阻止公共访问**，分别查看 ACL 和阻止公共访问的状态 | ACL 是否为私有，阻止公共访问是否开启。[读写权限](https://help.aliyun.com/zh/oss/user-guide/oss-bucket-acl) · [阻止公共访问](https://help.aliyun.com/zh/oss/user-guide/block-public-access) |

若希望本轮接真实 OSS 且已有身份配置，在 **RAM → 集成管理 → SSO 管理 → 角色 SSO → OIDC** 查看身份提供商，在 **RAM → 身份管理 → 角色** 查看匹配的角色及信任策略。先回传有或待准备。角色和提供商存在后，还需确认本机的令牌来源。[OIDC 身份提供商](https://help.aliyun.com/zh/ram/manage-an-oidc-idp) · [RAM 角色信任](https://help.aliyun.com/zh/ram/user-guide/create-a-ram-role-for-a-trusted-idp)

上述公网白名单及 Bucket 控制台状态已有负责人确认。指定账号的权限预检和本轮 OSS 模拟路线已记录，下一步见[集中确认清单](#集中确认清单)。

本轮本地验证覆盖 `runner.test.ts` 和 `objects.test.ts` 共 15 项，均通过，覆盖启动准入和替代对象传输。授权包结构检查 12 项通过。当前 I 准入为 `BLOCKED`，真实 I 套件尚未登记，联调为 `NOT_RUN`。

## 简化填写入口

正式 I 复用 [`.env.example`](../../../.env.example) 的字段名。若需从本机提供新库连接，可复制为独立的本地配置。执行人按身份显式注入，现有开发配置继续独立使用。

```sh
# 在仓库根目录执行；-n 表示已有文件时不覆盖。
cp -n zhiqiranxyz/.env.example zhiqiranxyz/.env.i01.local
```

| 字段 | 由谁准备 |
| --- | --- |
| `DATABASE_URL` | Howell 核对正式库端点与登录身份。现有账号密码由凭据持有者通过本机文件或密钥引用提供。连接目标为 `/zhiqiranxyz` |
| `DB_SSL_CA_FILE` | Howell 从正式测试实例的 SSL 设置核对 CA 并登记本机路径 |
| `LEARN_OSS_BUCKET`、`LEARN_OSS_REGION`、`LEARN_OSS_ENDPOINT` | Howell 从私有 Bucket 概览核对。桶名已指定为 `zhiqiranxyz` |

`.env.i01.local` 受 Git 忽略，由后续 I 入口按操作加载。授权材料只记录密钥引用和配置摘要。初始化管理员和各运行身份按职责分别注入，日常服务的 `DATABASE_URL` 使用运行身份。OSS 由 SAE 探针实例取得短期凭据。

## 历史授权包技术参考

以下保留范围调整前的授权包技术清单，用于解释历史回执。现行正式 I 使用本页顶部的清单。

本包供环境负责人、执行人和复核人填写与审阅。基线为 `039cd7331af6616e2c1eb9e3745164743489be14`，对应原 L1-G-F。首批为 D02/D06/D16 线下范围，运行单元为 Learn Web、Worker、转换器及 www，中央认证 API 按依赖另行登记。

[授权申请模板](./authorization-request.json) 的空值表示待提供。填写资源标识、配置摘要和密钥管理系统中的引用，凭据内容由授权环境注入。审批人对每项操作单独填写资源范围、时窗和审批回执及其摘要。当前所有操作为 `NOT_GRANTED`，实际 I 准入为 `BLOCKED`。

填写顺序如下。

1. 由负责人确认隔离环境、区域、网络和 HTTPS Origin，登记中央认证 API 版本、测试账号与角色。填写 `candidate.revisionDecision`，说明采用原候选还是准备修订候选。
2. 由数据库管理员确认空库或已有数据，提供 SQL 审阅记录、CA 与运行角色授权矩阵。原 L1 空库按 001—016 再应用权限 SQL，已有库需独立前向 SQL。管理员执行 DDL，Web 启动不执行 DDL。
3. 由对象存储与身份负责人提供私有 Bucket、`learn/` 下专用测试前缀、逐服务角色和 OIDC 信任、令牌挂载与刷新方案。单独批准写入、分片取消和本轮对象删除，记录剩余对象和失败处置。
4. 由运维负责人登记物理数据库绑定的独立共享安全归档、备份目标、维护身份和隔离恢复目标。补齐镜像基础摘要、四单元部署映射、www 产物适配和回退方案。
5. 为八项请求操作附独立审批回执，填写批准人、起止时刻和精确资源范围。最后由复核人核对候选、配置、环境与审批摘要的一致性，另行形成实际准入资料。

| 请求的身份 | SQL 权限范围 | 对象与外部权限范围 |
| --- | --- | --- |
| 独立 SQL 管理员 | 仅批准的初始化或前向 SQL 及显式赋权 | 不作为 Web/Worker 运行身份 |
| `learn_web_runtime` | 访问解析、获准业务函数、作业入队/取消，拒绝原始表和 DDL | 授权后的私有 HEAD/GET/Range |
| `learn_worker_runtime` | 有效租约领取、确切输入及结果提交 | 专用输出前缀的有界写入与必要读权限 |
| `learn_preview_runtime` | 受信预览输入和预览登记 | 预览输入/输出的最小权限，审批权限另设 |
| `learn_conversion_runtime` | 转换编排领取、读取确切输入和登记结果 | 编排层最小对象权限，无凭据的转换子进程不继承 |
| `learn_collector_runtime` | 回收准备、完成及候选领取 | 仅批准回收清单和前缀的删除 |
| `learn_document_runtime` | 已批准生成输入及产物登记 | 文档生成专用输入与输出，独立于审核身份 |
| `learn_identity_runtime` | 可信身份事件及恢复确认 | 指定事件来源与单调版本，凭据不进入浏览器 |
| `learn_recovery_runtime` | 独立维护/恢复及必要归档函数 | 批准的备份和隔离恢复目标，区别于普通运行身份 |

表中是候选代码要求的权限分工。实际主体、授权策略、对象前缀和密钥引用由 `resources` 中的相应回执提供，所有运行身份都需验证非 owner、非超级用户和无管理继承。

[测试登记方案](./integration-registration-plan.json) 提出 7 个测试文件、18 条断言以及每条所需证据。测试文件计划放入 `apps/learn/tests/integration/`，并在 `scripts/stage-policy.mjs` 的 I 集合登记，使用现有 `vitest.real.config.ts`。本轮方案状态为 `PROPOSED_NOT_REGISTERED`，用例状态为 `NOT_RUN`。真正执行须在客户端导入前核验明确 real 模式、目标隔离、有效操作审批及匹配的候选/Gate/配置/镜像，空集、跳过和模拟传输均不能计入 I 通过。

登记实施涉及候选的可执行输入。先以隔离分支或检出准备变更，重验受影响的 F 项、冻结新候选并重新绑定 L1-G-F，随后登记批准的目标与环境配置。实际 I01-02 按独立 SQL 和部署授权准备隔离目标，I01-03 再执行已登记的真实验证。性能和试点分别交 L1-P01/P02，完整业务联调交 L1-I02。

准备材料可在本机校验。

```sh
python3 zhiqiranxyz/docs/execution/learn/L1-I01-01/attempt-02/verify-preparation.py
```

本机校验面向当前未批准模板，输出列明空值、未批准操作与尚未登记的 I 集合。实际审批完成后，由阶段 runner 校验另行形成的准入回执。提交申请后，下一步由负责人补录实际资源与审批，执行人据方案实现 I 测试并按候选变更规则重新验收。此阶段仍记录实际联调 `NOT_RUN`。
