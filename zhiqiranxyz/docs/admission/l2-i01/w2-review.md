# L2-I01 W2 送审方案

> 共享实例方案留档。后续准入的阿里云基础服务统一为 **PASS（人工验收）**，本方案的 RDS 和 OSS 基础服务探针已退出后续任务。 [基础服务验收](../aliyun-foundation-acceptance.md) · [现行开发范围](./README.md)

**待审 `DRAFT_NOT_AUTHORIZED`** · 候选 `00ae01c427b250fb1481cb51d19f34f50384760e` · 同 SHA L2-G-F `PASS / READY`（仅 F） · W2 `NOT_RUN` · 真实 I01 准入 `BLOCKED`、联调 `NOT_RUN`。方案依据 W1 的 `PARTIAL` 回执；本轮仅核对本地证据。 [Gate](../../execution/learn/L2-G-F/attempt-05/gate.json) · [W1 回执](./w1-inventory.md) · [i01Target 草案](./i01-target-draft.json) · [授权清单](./authorization-request.json)

双空库与 OSS 专用前缀已获同意作为优先方案。建库、隔离、角色、Tool RLS 及回退以新送审 SQL 为准，执行仍待审。 [SQL 送审包与本地演练](./w2-sql/README.md)

2026-11-17 只读预检判定当前共享实例 `NO_GO`。继续执行前须核实下一目标、隔离和执行身份。 [只读回执与分步授权送审](./w2-execution-request.md)

## 建议目标及复用条件

| 对象 | 送审选择 | 停止条件 |
| --- | --- | --- |
| 上海 RDS | 首选 `cn-shanghai` 的 `pgm-uf6hs61s4ln82yw1`，新建两个独立空库。建议名 `zhiqiranxyz_l2_i01_learn`、`zhiqiranxyz_l2_i01_tool`，由资源负责人确认。每库独立 owner、运行登录和连接池。Tool 与共享执行账本放在同一 Tool 库，共用事务。 | W1 确认实例还承载正式库。实例管理员、算力、连接上限和实例级备份仍共享。须核对双向有效 `CONNECT`、实例角色、白名单及连接/资源预算。若既有库默认 `PUBLIC CONNECT` 或实例级权限使边界无法成立，暂停同实例方案，提独立非生产 RDS 选项另审。W2 范围排除变更既有库 ACL、数据和实例级设置。 |
| 上海 OSS | 优先复用上海私有桶 `zhiqiranxyz`。建议将批准原件注册到 `learn/l2-i01/<environment-id>/originals/`，以实际对象键清单及专用 RAM/STS 身份限定访问。W1 已回读 ACL `private`、`NoSuchBucketPolicy`，公共访问阻止与版本控制状态待补查。 | `00ae01c` 的 Learn 适配器固定 `LEARN_OSS_ROOT_PREFIX=learn/`，部分路径由 SQL 或服务固定生成，例如 `learn/study-uploads/…` 和 `learn/attempt-uploads/…`。单靠环境变量无法把全量对象搬到专用子前缀。先对照拟启用场景逐条验证实际键；原件读取和预览/回收仅在键边界可证明时批准相应动作。若完整 I01 必需的路径超出经确认的隔离范围，另审独立私有桶，或提交命名空间改造并重做受影响 F 和同 SHA Gate。 |
| 运行网络与归档 | 建议使用专用非生产 ECS，在已核实的上海 VPC/交换机和安全组路径中访问 RDS、OSS。W1 回读私网入口挂在 `vpc-uf6gx92lamuioxhl9i93l` / `vsw-uf6xipgberiuwxkrqcoc4`。源 Learn 安全归档使用独立持久卷，登记与 DB 绑定的卷 ID、实际读写权限和挂载关系；业务备份使用另一位置。 | 已知 VPC 不能证明拟运行主机的可达性或隔离。同桶 OSS 复用还取决于工作负载能提供当前显式 OIDC 令牌文件和受限 STS 角色。缺任一条件时保留目标草案，暂停相应写入和放行。 |

原件键只是送审批的建议。还须验证课程发布、对象登记和 Worker 取得的是同一批准键，且既有工作负载身份与 I01 身份的有效权限不会越过对方的对象范围。Tool 资料问答在本候选把私有文本存入 PostgreSQL，Tool Web/Worker 无需获授此 OSS 前缀。 [Learn 对象适配器](../../../apps/learn/src/server/delivery-objects.server.ts#L142) · [Tool 附件 SQL](../../../apps/tool/db/forward/006-document-qa.sql)

## W2 执行顺序与验收证据

1. **窗口开始后先从拟运行网络验证私网 TLS。** 登记 ECS/执行主机、固定私网来源、RDS 私网 FQDN、5432、白名单现状和批准的 CA 文件摘要。用获准的非正式管理连接验证私有解析、路由及 `verify-full`，用 `pg_stat_ssl` 回读当前会话的 `ssl/version/cipher`；证书链和主机名均须校验。W1 TLS 1.3 来自开发库公网路径。新库就绪后再以每个获准运行身份确认实际连接。两库按 `${host}:${port}/${dbname}` 计算目标指纹，回执只保留脱敏连接信息。共享白名单若必须调整，单列来源、影响、撤销方式和审批。私网或身份未通过时停止，保持原有连接设置。
2. **先封闭，再建两个空库基线。** 由批准的实例管理身份在可关闭新库接入的状态创建两库，核实名字可用、编码/排序规则、DB owner 与 `public` 的来源和默认权限。对新库收紧 `PUBLIC CONNECT`、`TEMPORARY` 和 `public` schema `CREATE`，显式登记所需 schema `USAGE` 及默认 ACL。只授管理身份连接以采集空库目录。确认无 Learn、Tool 或账本业务对象、用户、队列与授权，记录两个 before 指纹和 schema 摘要。使用实例目录核对拟建运行角色和现有正式/开发角色的有效双向连接边界，实际登录探测只对本次批准的新库开展。不得借复用旧库来获得现有数据、历史授权或现有会话。
3. **逐库、逐文件执行经签认的 SQL。** 先准备候选所需的 Learn `NOLOGIN` 组和单独的目标库登录映射，运行登录继续关闭。Learn 依次执行候选 `001–049`，紧接候选 `permissions.sql`。048/049 之间保持运行登录和流量关闭。Tool 先执行 `packages/ai-execution/db/001-execution.sql`，再执行 `apps/tool/db/forward/001–008`，最后应用另审的 Tool 目标库 ACL/RLS。清单记录目标、审定文件摘要、顺序、退出状态和事务结果。脚本各有事务，报错或提交结果未知时停在当前文件，先查目录/事务终态，再由审批人决定继续或隔离重建。代码启动、Flow 和 fixture 种子不参与建库。 [同 SHA SQL 顺序与摘要](./w2-candidate-sql.sha256) · [Learn 数据库说明](../../../apps/learn/db/README.md#L3) · [Tool 数据库说明](../../../apps/tool/db/README.md#L1)
4. **回读 schema、角色和围栏，再开放指定身份的目标连接。** Learn 核对 RLS、函数签名及实际 `EXECUTE`、公共 ACL、在线原件/审批和预览转换端口、049 的 24 个退役 RPC 均不存在且旧文档角色无归档函数访问。新空库还应没有退役审批、权益和租约；任何被批准恢复的副本须验证这些记录保持失效。Tool 核对两套表同库、必要约束与索引、有效 ACL 和三张 QA 表的 RLS 策略，以及两个运行身份使用各自连接对同一库和账本的可达性。记录 after schema 摘要、Learn 当前权限摘要、Tool 审定 ACL/RLS 摘要和 `L2-I01-migration` 所需字段；保留 `baselineKind=empty` 的**迁移前**证据作为 `target.schemaDigest` 来源。 [迁移回执校验器](../../../apps/learn/scripts/i01-policy.mjs#L59) · [候选旧授权回放](../../execution/learn/L2-G-F/attempt-05/rollback-check.json)
5. **只准备获批的私有原件和交付输入。** 桶所有者补查公共访问阻止、版本、保留及生命周期，核对 HTTPS 私网端点、现有身份有效权限与专用键。STS 信任绑定实际 issuer、audience、subject 和进程；记录令牌刷新与角色隔离的待验项目。独立材料写入身份只处理审批单上的精确键；上传及登记获准后核对 MIME、长度、SHA-256 和对象标识，写入不明先查已知键与版本。保留源归档和恢复目标登记。后续若要构建、登记或部署，按 `build-register-deploy` 单签 Flow/ACR/ECS/www、六单元完整制品与配置摘要。本送审建议先批准基础准备，保留隔离交付步骤待确认。

## 最小权限角色

| 身份 | 拟授范围及取证 |
| --- | --- |
| RDS 建库管理员、Learn/Tool owner 与迁移登录 | 实例建库与建角色使用受控管理身份。两个库各有专用 owner 和短期迁移身份，只在对应窗口取得所需建对象和赋权能力。运行登录不得拥有库、schema、数据表或例程，不得切换到 owner 或管理角色。核验继承及 `SET ROLE` 两条路径、`pg_rds_superuser`、`CREATEROLE/CREATEDB/REPLICATION/BYPASSRLS` 以及 `public CREATE`。现有全局 Learn 组须查所有者、属性及实际成员，逐库验证间接权限；发现他库暴露则不启用共享组映射。 |
| Learn Web、Worker | 为各启用的进程分配独立登录，绑定候选 `learn_web_runtime` 或 `learn_worker_runtime` `NOLOGIN` 组，由当前权限脚本授予具名 RPC。Web 审批/读原件仍依赖实际业务身份和当前权限，Worker 使用对应任务/租约端口。原件 HEAD/GET/Range 的 OSS 读取限批准键，不附带覆盖、删除或整桶列表权限。 |
| Learn 预览、转换调度、回收 | 分别对应 `learn_preview_runtime`、`learn_conversion_runtime`、`learn_collector_runtime`，只用候选具名 RPC；按实际进程核对对应登录和角色。预览读批准输入，回收如获批只处理明确允许的键和范围，原件默认排除物理删除。隔离转换器容器本身无网络、DB 或 OSS 凭据。`learn_identity_runtime`、`learn_recovery_runtime` 等只在明确的独立服务范围中授予；恢复管理凭据和 OSS 删除权不进入 Web/Worker。 |
| Tool Web、Tool Worker | 两个独立非 owner 登录，共享同一个 Tool 库。候选使用直接 SQL，须逐表/序列、逐身份审定 DML 和列范围，Web 覆盖登记、权益读取、请求/取消/读取及相应账本入口，Worker 覆盖领取、有效租约、状态/结果和费用结算。候选 `006` 为 `tool_storage_objects`、`tool_assets`、`tool_qa_run_sources` 启用 RLS，所列候选 SQL 未定义这三表的运行角色策略。单加表级 `GRANT` 无法核准受限登录的 QA 路径。须补齐经审定并验证的身份/操作策略；若要求数据库按用户隔离，还须先证明会话已有可信用户上下文。权限缺项保留，不能以 owner、`BYPASSRLS` 或关 RLS 代替。 |
| 材料写入、备份恢复与核查 | 材料写入与 runtime 分开。备份恢复使用独立身份和明确的目标归档，任何对象删除能力单列范围。TLS/目录核查使用批准身份开启只读事务，不给日常核查账号扩大业务权限。W3 按 runner 要求用登记的 Learn/Tool 运行角色回读，并用独立台账记录其他进程角色。 |

Learn 通过 `DB_SSL_MODE=verify-full` 与 `DB_SSL_CA_FILE` 加载显式 CA。候选 Tool 驱动设置 `rejectUnauthorized: true`，未读这个 CA 变量。Tool Web 和 Worker 要各自验证候选镜像的 Node 信任链、主机名校验及失败行为，例如受审挂载 CA 并在进程启动时用 `NODE_EXTRA_CA_CERTS` 加入信任。`psql` 成功不能替代 Tool 运行镜像证据。Tool Worker 生产入口还要求受审引擎 profile 和凭据；只在后续单签的隔离窗口以空队列、供应商出站受控方式验证进程，真实供应商调用留 I02。 [Learn TLS](../../../../zhiqiran-shared/packages/platform/database.ts#L24) · [Tool TLS](../../../apps/tool/src/server/configured-persistence.server.ts#L30) · [Tool Worker 入口](../../../apps/tool/scripts/production-worker.mjs)

## 回退与停止步骤

1. **W2 未接流量或发生异常。** 冻结后续 SQL 和交付，保持候选库和对象隔离。保留文件执行记录、数据库会话、归档 head、OSS 对象版本和已知分片的状态。事务或上传结果不明时先查终态；在批准窗口内只做明确授予的停启或撤销。删除库、对象或角色、恢复归档或改共享配置交 W4 单审。实例级备份/回档不能作为对本共享实例执行的回退。
2. **隔离应用切换后的镜像问题。** 先停候选接流/领任务，锁定当前 schema、049、当前 ACL、内容和撤权记录。Tool 保留运行记录、租约和共享账本，在不确定提交或派发时只查当前状态，保留未决席位和费用记录。仅考虑经当前 schema、任务、认证和权限兼容性核准的组合制品。仓库 `rollback` 发布动作仅在 RELEASE 控制路径注册，I01 不能把普通旧提交当回退。首次环境如无已验证的旧制品，保持关流量和隔离，按审定输入重建或前向修复。两份旧 ACL 在 F 环境返回 `42883`，由此支持围栏设计；真实库不回放旧授权脚本，原生回退未验证。
3. **如果后来批准恢复旧快照。** 另建空隔离恢复库和实际不同的 OSS 恢复目标，带上精确批准的备份、清单/摘要及独立最新安全归档。现有恢复器按 `bucket / endpoint / learn/` 计算对象存储指纹，同桶换子前缀不足以区分恢复源和目标。核对备份 `sourceDigest` 与恢复器构建兼容性，无法核准时维持隔离。用独立恢复身份保留旧权限暂停并重放删除/撤权，前向补齐到 049、应用当前权限。复核退役 RPC、角色 ACL、旧审批/权益/租约和对象状态。经授权重新确认在线审批，再用批准学员的 GET 全量 SHA-256、HEAD 字节数和 Range 的 `206/Content-Range` 验证，复核跨账号、待批或撤回与旧入口继续拒绝。真实 HTTP 和会话探测仅在已获准窗口执行，通过前维持隔离。 [恢复约束](../../../apps/learn/deploy/operations-runbook.md#L41) · [回滚契约](../../../apps/learn/deploy/delivery-runbook.md#L44)

## 审批待填项

| 待确认 | 审批输入 |
| --- | --- |
| 目标与 SQL | 云账号和负责人、两个最终库名、私网主机/路由/CA/来源白名单、建库管理员和逐进程角色、查询及资源预算、空间与归档。审批包补齐建库和隔离 ACL、Tool 按表/列/RLS 的授权、逐项回读和撤销清单及其摘要。若改变候选可执行代码或受冻结的输入，另冻结新 SHA 并重做受影响 F 和 Gate。 |
| 测试账号 | 登记隔离 SSO 租户、Learn/Tool/SSO/www 四个实际 HTTPS Origin、回调和 Cookie 配置；确认两个专用被测账号的 ID、所有者、有效期、权限范围。正例账号是获准学员，第二账号无该原件权限并绑定唯一允许注销的临时会话。另登记有权限执行课程材料审批的责任人。回执不存令牌。 |
| 获准原件 | 建议以候选自带合成 PDF 为样本，16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`。该证据目前仅为 fixture。请确认真实目标的用途审批、课程/开课、私有精确键、保留期限与清理责任人，以及 `assetId`、`bindingId`、`enrollmentId` 和学员身份。对象使用许可与应用内当前课程审批均须可追溯。 |
| W2（北京时间） | 待填精确起止、操作者、审批人、值守、资源及操作范围。建议先审批 `explicit-sql`、`private-storage-and-identity` 和 `backup-and-rollback` 中的初始备份/归档准备，只包含表述明确的动作。若需构建、登记、隔离部署、样本写入或修改对应网络设置，请在该窗口逐项圈定资源和权限；高影响共享资源动作另审。 |
| W3 / W4（北京时间） | 分别待定起止、操作者、审批人。W3 另审真实数据库/HTTPS、Worker 与指定会话注销；W4 另审触发条件、回退组合、恢复库/桶和清理键/版本。W2 即便完成，也须有同 SHA 的目标、迁移、全单元交付和探测证据及 W3 批准，才进入真实 I01。 |

当前拟定的库名、前缀和窗口分段仅供审核。尚未确认的值保留在 `i01Target` 草案，八项授权继续为 `NOT_GRANTED`。 [授权记录](./authorization-request.json)
