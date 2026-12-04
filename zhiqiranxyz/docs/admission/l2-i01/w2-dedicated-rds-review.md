# L2-I01 W2 上海独立非生产 RDS 送审

> 历史方案。后续准入的 RDS 基础服务采用 **PASS（人工验收）**，本方案的实例专项放行和预检从后续安排移除。 [基础服务验收](../aliyun-foundation-acceptance.md) · [现行开发范围](./README.md)

**送审 `DRAFT_NOT_AUTHORIZED` · 新目标待核实 · W2 变更 `NOT_RUN` · 真实 I01 `BLOCKED / NOT_RUN`**

本轮只复核本地文件与已有回执，未连接云或创建资源。

用户已接受旧共享实例 `NO_GO_SHARED_INSTANCE`，本稿按上海 `cn-shanghai` 独立非生产 RDS 重新准备。保留 `zhiqiranxyz_l2_i01_learn` 和 `zhiqiranxyz_l2_i01_tool` 两个候选空库名，以及上海私有 OSS 桶 `zhiqiranxyz` 的专用键范围。独立实例 ID、云账号、VPC、交换机、规格及费用、执行主机和审批人均待登记。旧实例的目录、地址、账号、白名单、授权和窗口仅供追溯。 [共享实例预检](./w2-readonly-preflight.json) · [旧窗口](./w2-execution-request.md)

## 已审 SQL 适用性

已按 `00ae01c427b250fb1481cb51d19f34f50384760e` 核对同 SHA L2-G-F `PASS / READY`（仅 F）、12 份送审 SQL、演练 runner 和 59 份候选 SQL。已审 SQL 清单 SHA-256 为 `9c2600bfc4e57461993e5708a038f2df9e06d112f39648a4c612dc8711fd8956`。原 PGlite 17.5 回执可证明本地脚本与空库演练，通过保留原摘要复用。独立实例尚无原生连接、ACL、模板或执行证据。 [同 SHA Gate](../../execution/learn/L2-G-F/attempt-05/gate.json) · [送审摘要](./w2-sql/review-sql.sha256) · [候选 SQL](./w2-candidate-sql.sha256) · [本地演练](./w2-sql/local-rehearsal.json)

| 已审脚本 | 在新目标的复用条件 |
| --- | --- |
| `01–03` 建角色、双库 | **有条件原样复用。** 脚本未写死 RDS ID 或域名，但依赖 `postgres` 入口、固定库名/角色名、`template0` 及 `CREATE DATABASE … ALLOW_CONNECTIONS false`。建议选 PostgreSQL 18 主版本以减少与旧实例原生 18.6 的差异。确认真实版本支持候选 SQL、`pg_auth_members` 成员选项和受管 RDS 的角色操作。核对名字无冲突、非生产实例无存量业务数据及目标库与角色未创建。 |
| `04–06` 隔离、开放、空库 | **原样保留检查。** `04` 只读，要求两库和 owner 已存在，并覆盖 `postgres` 和其他允许连接的非模板库。新实例首次目录盘点须先于 `01`。核实维护库 ACL 合格后才建角色和关闭状态的两库。`04` 和补充有效权限检查通过后才用 `05` 开迁移入口。`06` 会拒绝额外 schema、业务对象及 `plpgsql` 之外的扩展；RDS 模板如不符合，停下复审。 |
| `07–09` 与核验、关闭迁移身份、`10` 隔离 | **有条件原样复用。** Learn 按 `001–049` 后执行已审的 `07` 专用角色映射，保留 049、线上原件审批与下载。Tool 先装共享账本再装 `001–008`，应用 `08` 的 Web/Worker ACL 与租约 RLS。`verify-runtime.sql`、`04` 和有效角色路径复测通过后再按批准使用 `09`，运行登录保持 `NOLOGIN`。迁移身份用 `close-migrators.sql` 收口。若另批隔离止损，`10` 关闭两库与本轮登录，保留现行权限、数据和 049，回读残余会话。 |

已审脚本未包含维护库 ACL 初始化或实例开通。本稿把它们单列供审核，现有 SQL 字节和原审批摘要保持一致。若新目标要求改库名、角色映射或 SQL，先更新相应摘要并重新送审。候选代码本身如因 TLS 或 OSS 适配改变，须重新冻结并复审受影响 F 和同 SHA Gate。 [执行顺序](./w2-sql/README.md) · [空库检查](./w2-sql/06-empty-baseline.sql)

## 新实例准入条件

1. **私网 `verify-full`。** 指定独立实例的私网 FQDN、5432、VPC/交换机、执行主机和最小白名单。控制面登记实例 SSL 及新实例 CA 摘要与有效期。获批后从拟执行的 VPC 主机对私网域名发起连接，使用 `PGSSLMODE=verify-full` 和登记 CA，在显式只读事务查询当前会话 `pg_stat_ssl`、角色和库名后回滚。保存 DNS 私有解析、来源、证书及会话的脱敏证据。域名不匹配、超时或验证不明即停止。双库初始化后，等运行登录的只读探测另获批准，再从实际进程网络核验 Learn 与 Tool Web/Worker 的运行时信任和私网数据库指纹。Tool 当前驱动要求证书验证，使用实际 Node 进程信任链，须另验其 CA 注入和主机名校验。 [Learn TLS](../../../apps/learn/scripts/i01-policy.mjs#L118) · [Tool TLS](../../../apps/tool/src/server/configured-persistence.server.ts#L28)
2. **维护库 `PUBLIC CONNECT`。** 先从获准的新实例维护会话回读 `pg_database`，用 `aclexplode(COALESCE(datacl, acldefault('d', datdba)))` 展开 ACL，检查 `postgres` 及每个允许连接的非模板库的有效 `PUBLIC CONNECT`。`datacl IS NULL` 也须展开。若新实例的 `postgres` 保留默认 `PUBLIC CONNECT`，在 `01` 前暂停。拟另批的初始收口只限新实例的 `postgres`，先确认指定管理员有独立 `CONNECT`，核对并保留必要的 RDS 服务连接，再由有权限的维护库 owner 或授权身份收回 `PUBLIC CONNECT`。用管理员新会话复核维护入口和 ACL。`01` 建角色后再核对 I01 角色的有效 `CONNECT=false`。其它库、`TEMPORARY` 和实例参数范围以实际回读另定。若托管规则不允许处理、无法保护服务所需连接，或其它可连接的非模板库仍开放 `PUBLIC CONNECT`，当前 SQL 包保持停用。 [04 跨库检查](./w2-sql/04-cross-db.sql#L31)
3. **管理员权限及有效角色路径。** 实例开通操作者、数据库执行账号、只读核查账号和两条迁移登录分别登记。SQL 执行账号须能经私网登录 `postgres`，有实际可用的 `CREATEDB`、`CREATEROLE` 及所建角色的必要 `ADMIN OPTION`，能 `SET ROLE` 到两个指定 owner 并在获批时关闭相应登录与库入口。维护库 ACL 的授权能力另核查。未建的角色权限先列为目标条件，`01` 后从目录复核，再执行 `02/03`。同一个已登记 SQL 管理会话身份执行 `04`，因为脚本对 `session_user` 有例外。新运行登录不得拥有管理选项、`BYPASSRLS` 或跨库权限。额外复核有效 `CONNECT` 及 `pg_has_role` 的 `MEMBER`、`USAGE`、`SET`，覆盖两库双向、新角色至维护库及已存在登录至新库。旧回执已出现过 `MEMBER=false` 同时 `SET=true`，须在新实例独立核验。列清受管内部账号例外，遇到未审角色路径停下。`close-migrators.sql` 关闭迁移登录，窗口末还要核对实例执行账号临时取得的 owner `SET`/角色管理边及另批撤销方式，保留已审核的隔离回退操作者路径。 [角色脚本](./w2-sql/01-roles.sql) · [迁移收口](./w2-sql/close-migrators.sql)
4. **OSS 专用前缀。** 保留 `learn/l2-i01/<environment-id>/originals/` 作为拟议原件键空间。审批时明确完整对象键、字节摘要、课程绑定、样本许可和 OIDC/STS 主体。候选固定 `LEARN_OSS_ROOT_PREFIX=learn/`，需证明启用的取流、预览、回收路径所用键均在批准范围，且现有身份与新身份互相不能越权。OSS 作为独立授权，RDS 审批不覆盖桶策略、对象写入或删除。用于恢复的物理对象目标仍需独立确认。 [候选对象适配器](../../../apps/learn/src/server/delivery-objects.server.ts#L145) · [恢复边界](../../../apps/learn/deploy/operations-runbook.md#L47)

## 拟议执行窗口

日期为 2026 年，均使用北京时间（UTC+08:00）。以下日期、操作者、审批人和授权单号待确认。窗口基于依赖顺序，前一步未通过或超窗则重新排期。

| 拟议时间 | 待审范围与放行条件 |
| --- | --- |
| **11 月 18 日 10:00–10:30** | 方案审核，确认云账号、实例规格/费用上限、VPC/交换机、运行与核查主机、备份和退订/保留责任。 |
| **11 月 19 日 09:30–11:00** | 实例开通候选窗口，需单独批准创建和费用，限定上海独立非生产 RDS、私网、SSL 与来源白名单；双库 DDL 另批。 |
| **11 月 20 日 10:00–11:00** | 新实例只读预检，绑定实际 ID、FQDN/CA、管理身份、维护库和其它可连接非模板库的 ACL、角色路径。 |
| **11 月 20 日 14:00–14:30** | 按需保留给独立审批的维护库 `CONNECT` 收口。先确认当前及变更后管理员/服务访问，再执行并复核。若已满足则跳过。 |
| **11 月 23 日 14:00–16:40** | W2 SQL 候选窗口。14:00–14:20 复核；14:20–14:40 执行 `01`、核对角色路径，再执行 `02/03`；14:40–15:40 执行 `04` 和有效路径检查，通过后执行 `05/06`，各库逐文件迁移，再应用 `07/08`；15:40–16:05 执行 `verify-runtime.sql`，经批准执行 `09`，复跑 `04` 并关闭迁移入口；16:05–16:25 为单批 OSS 专用键准备；16:25–16:40 汇总回执。若此前已经批准 `10`，可在当次窗口内触发隔离止损。 |

开通、只读预检、维护库 ACL、双库 SQL、OSS 和隔离止损按对应目标和动作各自签认。W3 的真实联调与 W4 的恢复/清理另定。`i01Target` 的实际环境、数据库指纹、角色、时窗和批准字段保留待定，八项操作授权保持 `NOT_GRANTED`。 [准入草案](./i01-target-draft.json) · [授权清单](./authorization-request.json)
