# 首批 L2 隔离目标、SQL 与授权清单

> 2026-11-27 已指定现有开发 ECS 与 RDS，专用双测试库隔离要求已取消。以本轮既有库盘点和候选部署回执为准。 [现状与下一步](../../execution/learn/L2-I01/attempt-04/report.md)

2026-11-25（Asia/Shanghai）。**任务 3 的仓库核对已完成。真实 I01 准入 `BLOCKED`，目标实测 `NOT_RUN`。** 核对源码为 `9b1afc5946592681492201656ee962fa2f549305`。最近归档 F Gate 绑定 `cfec82f24230351e6236d9a36e35c17a153f0bf2`，950/950 项通过。本轮复算该 Gate 的候选与回执两份引用摘要，均一致。拟交付候选 SHA、镜像/站点制品、真实配置和环境摘要待登记。现行首批范围工作区 SHA-256 为 `692e6a90a6856f9df2db5b6811fe7bdce8b6a94167b155dec1f972ef396a93a9`，HEAD 中同文件为 `a330202895192a0b6a15f1da5525b0284bdc40095b0f44ed89d9e90d49c6c091`。任务 4 核对并提交采用的版本。[F Gate](../../execution/learn/L2-G-F/attempt-08/gate.json) · [首批范围](../../release/first-batch.md)

## 目标及责任方

下列责任方按职能登记，实际负责人、操作者和审批人待具名。目标方通过受控渠道提供资产/工单引用及安全配置注入引用。仓库仅登记脱敏证据及摘要。

| 核对项 | 现状及证据 | 责任方与下一步 |
| --- | --- | --- |
| 阿里云基础服务 | **PASS（人工验收）**。ECS 与管理链路、RDS、OSS 等按用户签收引用。 | 后续准入省去独立云服务探针。 [基础服务验收](../aliyun-foundation-acceptance.md) |
| 开发部署环境 | 已指定上海 G 区 ECS `i-uf6i1vsrq19akrpa10el` 与既有 RDS `pgm-uf6hs61s4ln82yw1`。实际构建、制品登记、站点承载、目标映射和配置摘要待确认。 [ECS 与 RDS 证据](../../execution/learn/L2-I01/attempt-03/report.md) | 平台运维登记六单元映射、受控制品入口、当前运行版本、操作人与窗口。 |
| HTTPS 与中央 SSO | Learn、Tool、Auth、WWW 四个独立 HTTPS Origin 均待登记。中央 API/SSO 是这六个交付单元的外部依赖。[I01 目标说明](./README.md) · [目标校验器](../../../apps/learn/scripts/i01-policy.mjs) | 身份与域名运维提供隔离租户/API 版本、四个 Origin、证书、回调、Cookie/Origin 配置及脱敏引用。I01 实测登录回跳、跨站会话及注销传播。 |
| 两个专用身份及导师角色 | 正式草案的 `learner`、`logout` 为空。已有本地学员、未购和导师角色样本。真实测试账号、权益期和导师指派待批准。[目标草案](./i01-target-draft.json) · [测试资产清单](../../release/first-batch-content-checklist.md) | 身份及课程运维发放有指定原件权益的学员、无该原件权益的拒绝/注销账号，以及仅能处理分配任务的导师角色。另确认 P01 的 20 个负载账号与测试数据范围。 |
| Learn / Tool PostgreSQL | 开发部署候选为既有库 `zhiqiranxyztest`。本轮只读观测为旧 Learn 84 张表，Tool 和共享账本均为 0 张，现用角色未满足运行权限条件。 [本轮目录回执](../../execution/learn/L2-I01/attempt-04/rds-baselines.jsonl) | DBA 登记两应用的实际连接配置、运行角色、schema/ACL、已装迁移和备份点。Learn 与 Tool 可以复用同一既有库。 |
| 私有 OSS 与安全归档 | 历史 W1 曾回读候选桶 private。目标前缀、获准对象、短期凭据、归档卷及备份恢复目标未绑定。[W1 盘点](./w1-inventory.md) · [运维与恢复手册](../../../apps/learn/deploy/operations-runbook.md) | 存储/IAM 与备份负责人确认私有资源、确切对象、取流/预览/回收身份和权限，配置短期身份、共享安全归档与隔离恢复目标。样本对象摘要和许可按内容清单登记。 |
| 六个运行单元 | Learn Web、Learn Worker、Learn Converter、Tool Web、Tool Worker 和 WWW 已登记。本轮有六单元静态校验，真实制品、运行目标和实际健康未采集。[注册表](../../../apps/learn/deploy/units.json) · [交付取证清单](../l2-p/first-batch-delivery-checklist.md) | 交付运维按单元确认制品 SHA、运行入口、目标侧身份、配置和健康探针。转换器验证无 DB/OSS 运行凭据，Tool Worker 单独运行。 |
| 两工具模型、质量集与预算 | 已有工作坊 20 例及 4 个 A/B，资料问答 20 例。目标模型、供应商配置、实际价格与 I02/P01 额度为 `UNKNOWN`。[工作坊质量集](../../../apps/tool/quality/README.md) · [资料问答质量集](../../../apps/tool/acceptance/document-qa-quality.md) · [I 阶段登记](./first-batch-i-readiness.md) | Tool 负责人和预算审批人冻结模型及适配/模板版本、适用限额、单次及阶段预算、计费币种/价格版本，登记秘密注入引用。I02/P01 分别记录授权、实际派发、用量与费用。 |

## 正式操作授权草案

既有八项均为 `NOT_GRANTED`。W1 是原候选、原目标的历史只读盘点。W2 准备与切换、W3 联调、W4 回退与清理均只有拟议阶段，实际起止时间和具名审批均未确定。用户曾汇总确认八项人工测试通过，待回填逐项原始结果、候选/制品、实际环境、时间与操作者。本轮目标操作实绩为 `NOT_RUN)。[授权原表](./authorization-request.json) · [人工确认及缺项](./manual-test-confirmation.md)

| 待批准动作 | 拟议时点 | 责任方、边界及待登记证据 |
| --- | --- | --- |
| `target-probe` | W3 | 平台/身份运维登记四个 Origin、获准 GET/HEAD/Range、测试身份和对象。留响应、错误及摘要。 |
| `test-session-logout` | W3 | 身份运维指定允许注销的唯一测试会话、复核者和有效期。留跨站失效记录。 |
| `readonly-sql` | 草案无现行窗口 | DBA 与平台负责人对正式 I01 的应用库基线、只读身份、允许的查询和窗口送审。仓库正式 I01 校验器要求该 scope 与探测、注销同时有效。 [正式 I01 校验器](../../../apps/learn/scripts/i01-policy.mjs) |
| `explicit-sql` | W2 | DBA 逐库审批适用文件及执行摘要、角色、备份点与停步条件。SQL 变更独立登记执行与退出状态。 |
| `private-storage-and-identity` | W2/W3，W4 按需 | 存储/IAM 负责人按角色和对象键核准 STS、读取、安装及适用删除。发生对象变更时留回读与操作记录。 |
| `build-register-deploy` | W2 | 交付运维分别列构建、私有仓登记、ECS/站点部署动作及制品和预算范围。留受信登记、真实部署单和运行摘要。 |
| `worker-health` | W3 | Learn/Tool 运维确认进程、探测及允许停切/重启范围。留实例、健康、租约和终态。 |
| `backup-and-rollback` | W2/W4 按动作 | DBA/备份和交付运维登记备份集、恢复目标、兼容组合和触发条件。回退与清理使用对应审批。 |
| I02 模型及故障场景 | I02，I01 验收后 | Tool/平台运维登记 `course/quality/recovery`，包括测试样本、真实派发预算、撤权与中断重启的批准动作及时间。 |
| P01 负载与恢复、P02 演练 | 同候选 G-I 后执行 P01，P01 通过后执行 P02 | 性能/运维、DBA 与预算负责人分别审批组合负载、故障注入、备份及隔离恢复、前向迁移与兼容回退演练。留 `load/restore` 与 `course/rehearsal` 授权。 |
| 正式推广与切换 | G-F/G-I/G-P 通过后 | 发布负责人绑定实际生产目标、制品组合、迁移、冒烟、内容开关、值守与回退窗口。 |

授权成文时绑定候选 SHA、适用制品及配置、环境和范围摘要、批准人/操作者、起止时刻和证据引用。I02/P01/P02 用各阶段的 `stageAuthorization` 与 `stageEvidence`。[交付边界](../../../apps/learn/deploy/delivery-runbook.md) · [真实证据格式](../../../apps/learn/docs/online-stage-verification.md)

## 空库与既有库的 SQL 选择

| 库型 | 源码链及适用条件 | 目标证据 |
| --- | --- | --- |
| Learn 空库 | 核实空库后，独立管理身份按 `001–054 → permissions.sql`。若目标角色要求受审的派生 ACL，绑定现行源文件和实际执行文件两个摘要。 | 当前库型 `UNKNOWN`。待空 schema、owner/ACL、应用日志与安装后基线。 |
| Learn 既有库 | 依据已安装台账补齐缺失前向链。确认已到 047 时用 `048–054` 的缺项，确认已到 049 时用 `050–054` 的缺项。更早基线先审完整缺项。最后核对当前权限、历史审批与进度、048/049 退役围栏。051–053 的测试业务入口在生产禁用。 | 当前已装链 `UNKNOWN`。待前后 schema/ACL、执行文件摘要、行数/状态、数据保全和旧授权拒绝。 |
| Tool 空库 | 同一 Tool 库先共享账本 SQL `001-execution`，再 Tool `001–008`，随后按目标身份审定最小角色权限。 | 待双角色、共享账本/Tool 表及运行 ACL/RLS 的实际核对。 |
| Tool 既有库 | 先核对现有共享账本 schema/权限和 Tool 已装迁移，逐项应用欠缺或获准的兼容前向 SQL。 | 待目标库清单、锁与事务、运行权限、历史与在途兼容。 |

历史 W2 的 Learn 07 角色映射基于当时权限脚本，Tool 08 是当时目标角色草案。正式准备时按当前版本和实际目标复核派生 ACL，当前应用源码或历史 W2 摘要均不能代填执行摘要。中央 Auth 若另改，由该服务负责人核对目标基线和纯增量迁移；当前 F 候选记录了 API 审计 SQL 字节。[Learn SQL 手册](../../../apps/learn/db/README.md) · [Tool SQL 手册](../../../apps/tool/db/README.md) · [历史 W2 SQL 包](./w2-sql/README.md)

### 源码摘要

从 `apps/learn` 读取 `git show HEAD:<仓库根相对路径>` 的原始文件字节，使用 SHA-256，与历史候选逐文件对照。**65/65 个冻结 SQL 条目一致**，其中 Learn 55、Tool 8、共享账本 1、API 1。全量逐文件摘要见候选的 `sql.learn/tool/execution/api`。下面的链摘要按执行顺序取“文件 SHA-256、两个空格、仓库根相对路径、LF”拼接后计算。[逐文件摘要](../../execution/learn/L2-G-F/attempt-08/candidate.json)

| 源码集合 | 文件数 | SHA-256 |
| --- | ---: | --- |
| Learn 001–054 与当前 permissions | 55 | `03deccafd01d4519606b75942cb454fd852d1560a7187e307b04531e063fd8de` |
| 共享账本 + Tool 001–008 | 9 | `e14d408ef80ea4d363ec146b7adef8c008c28e4b739e048d9ca0b6181210555a` |

| Learn 重点前向文件 | SHA-256 |
| --- | --- |
| 048-retire-offline-teaching.sql | `13bf843d652500eb31c86ff16bff02dd1d5b725bb47c17594e8c695eb14c25f3` |
| 049-online-retirement-fence.sql | `a30ed8806c14dba8218298ae96b37068bdc7efda90e661f862182035f12ef470` |
| 050-online-course-reader.sql | `b54caff9dc32b8b26390c3073b4a5a6383648b9047fa56e9c795fcb5dde45cdf` |
| 051-course-test-orders.sql | `bc175dd8b55733d6851231a3543a22f62f09e866383d41552f1dcde4294eae6e` |
| 052-course-test-payments.sql | `47dfb9d3248bce6e317cb20b9d5e3c04251145c967dd9df9ace59a46d5dda74f` |
| 053-course-payment-reconciliation.sql | `d272605b2da52b3cb100ae49b3ae46b9a297ecfc55b29f850a13bf5d515b9496` |
| 054-markdown-course-release.sql | `527c794f972a6f7fff903b08ad081d6f3ae2779cfec7ed6ad013f04327eec622` |
| permissions.sql | `f4cea1819b63dfe76ce0908b578514113f546469ccb914da714bea4d0423fe3d` |
