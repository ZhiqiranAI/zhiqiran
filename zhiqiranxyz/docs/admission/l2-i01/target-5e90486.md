# 5e90486 I 阶段开发目标与授权表

2026-12-04（北京时间）。候选 `5e904861de4bd8c4c7a5cb76c0167ad01f16bea8` 的 L2-G-F 已签收。开发目标沿用上海 G 区既有 ECS、`zhiqiranxyztest` 和现有私有 OSS。**编制本表时的 I 阶段操作授权为 `NOT_GRANTED`，I01/I02 为 `NOT_RUN`。** 12 月 4 日的实际目标回读可用于填写本表。新候选的制品、目标配置和业务结果仍须按对应窗口绑定。阿里云基础服务为 **PASS（人工验收）**，来源为用户人工签收。[同 SHA G-F](../../execution/learn/L2-G-F/attempt-11/gate.json) · [阿里云人工签收](../aliyun-foundation-acceptance.md)

> 本表记录 2026 年 12 月 4 日的准入准备。该候选随后取得正式 I01 `DONE`（7/7），三个 I02 分项通过，L2-G-I 于 12 月 5 日签收。本表的拟议窗口和预算均按编制时点留档，实际操作范围和结果以正式回执为准。[I01 正式回执](../../execution/learn/L2-I01/formal-5e90486-20261204/L2-I01-DONE.json) · [G-I 签收](../../execution/learn/L2-G-I/signed-5e90486-20261205/report.md)

## 开发目标

| 项目 | 核对值和状态 |
| --- | --- |
| ECS 与运行基线 | 上海 G 区 `cn-shanghai-g`，ECS `i-uf6i1vsrq19akrpa10el`，环境 `ecs-development-i02-course-trial`。12 月 4 日只读回执中的运行指针为 `001a9023ed4a5e9ff0bb0c98e7a3d1682f80001a`。`5e90486` 的六个 `linux/amd64` 制品及当前运行单元、配置和环境摘要待新窗口归档。 |
| 已有 PostgreSQL | RDS `pgm-uf6hs61s4ln82yw1`，既有库 `zhiqiranxyztest`。两应用指向同一库指纹。12 月 4 日两项运行身份的只读、TLS、低权限，以及 SQL055–057 和试用名单 RLS 均有回读。候选前向 SQL 与 `553f618` 同字节。DBA 核对实际迁移台账和 ACL 后确定空执行计划或逐项报批差异。 |
| 四个 HTTPS Origin | WWW `https://www-dev.zhiqiran.xyz`、Learn `https://learn-dev.zhiqiran.xyz`、Tool `https://tool-dev.zhiqiran.xyz`、Auth `https://auth-dev.zhiqiran.xyz`。历史实际验证使用开发隔离入口。待本候选受限启动后，核对 WWW 导流、Learn/Tool SSO、跨账号拒绝和指定会话失效。 |
| 实际数据库运行角色 | Learn Web `zrdev_learn_web`、Tool Web `zrdev_tool_web`，均来自 12 月 4 日在跑容器配置和数据库只读回查。Learn preview/collector 与 Tool prompt/QA Workers 的服务存在及配置摘要已回读，独立数据库登录角色待由运维现场确认。 |
| 私有业务 OSS | `oss://zhiqiranxyz/learn/ecs-development/`。开发 RAM 角色 `zhiqiran-learn-ecs-development` 仅使用该对象前缀。逻辑 `learn/` 键映射至该前缀。Learn Web 和需读写对象的 Worker 使用受控短期 STS。样本对象键、临时替换和恢复绑定在对应操作批准中登记。 |
| 私有交付 OSS | `oss://zhiqiranxyz/platform-delivery/ecs-development/`。开发制品登记和 ECS 读取使用既有角色及私网路径。新候选归档须记录候选 SHA、镜像架构、制品和运行摘要。 |
| 验证原件 | 合成私有 PDF `prompt-basics.original`，16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`。资产状态 `ready`，有效下载审批 0。旧 `bindingId` 和 `enrollmentId` 可在受控回执定位，执行前重新绑定获准的资产、课节、用途与受众。 |

[12 月 4 日运行回读](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261204-c43ff1d-i01-fleet/target-runtime-r2.stdout) · [运行角色原始回读](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261204-c43ff1d-i01-fleet/target-database-roles.stdout) · [既有 RDS 与 I01 回执](../../execution/learn/L2-I01/attempt-16/report.md) · [私有 OSS 与部署配置](../../../apps/learn/deploy/github-ecs.md) · [测试素材登记](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261204-c43ff1d-i01-fleet/preflight/test-fixtures.json)

## 测试身份与安全引用

| 用途 | 已有账号引用 | 本候选需绑定 |
| --- | --- | --- |
| 测试学员 | `bc07ea25-c8b0-482f-8b73-2032cc07d2dc` | 对 `prompt-basics` 指定私有 Markdown、任务与 PDF 发临时权益，登记有效期，执行期内实测续学和 PDF 取流。 |
| 无权益账号 | `815f798d-81f8-42b4-953e-898fae7cd2d3` | 用短期测试会话核对未购锁定、旧链接、跨账号导出或下载拒绝。按用例核对有效课节权益为 0。 |
| 导师 | `f3179469-af2a-4e2f-914d-6e9f2604e198` | 按任务分配导师权限，覆盖实际提交、导师反馈与复测。会话与注销用会话分别签发。 |
| 可注销会话 | 历史 I01 允许注销归属 `f3179469-af2a-4e2f-914d-6e9f2604e198` 的一份指定会话 | 本轮由身份运维发放一份独立、短期、可撤销会话，交接安全引用、到期时间和适用 Origin。只注销指定会话并验证失效。 |
| PDF 审核身份 | 历史由 `815f798d-81f8-42b4-953e-898fae7cd2d3` 临时取得 `artifact_review`，独立于学员与发布者 | 本轮确认账号仍可用并签收指定 PDF 的审核用途。若复用该身份，分别安排无权益用例与 PDF 审核时段，收尾回读临时审核权限及审批的撤销。 |

12 月 4 日登记的两名专用测试账号仍在名册，当前临时试读权益为 0，原登记最晚到期时间为 11 月 30 日 21:09:46（北京时间）。会话、数据库密码、模型密钥和 STS 只保留安全注入引用。数据库引用采用受控运行配置中的 `DATABASE_URL`、`TOOL_DATABASE_URL` 和 `DB_SSL_CA_FILE`，OSS 采用 `LEARN_OSS_STS_CREDENTIAL_FILE`。身份与模型负责人提供本轮一次性密封交接引用及销毁回执。[12 月 4 日目标及账号](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261204-c43ff1d-i01-fleet/preflight/i01-target.json) · [历史账号与课程角色](../../execution/learn/L2-I02/course-001a9023-20261202/i02-01-authorization.json) · [PDF 原件审核与注销回执](../../execution/learn/L2-I01/archive-recovery-001a9023-20261202/report.md)

## 已有授权及拟操作

有效授权须绑定本候选、目标、允许动作、操作者、审批人及起止时间。下表时间均为北京时间。

| 范围 | 已有授权与窗口 | `5e90486` 的拟操作、操作者及缺项 |
| --- | --- | --- |
| I01 制品准备及构建前准入 | `c43ff1d` 由用户批准，`codex` 执行。12 月 4 日 11:06:36–20:00，`target-probe`、`readonly-sql`、`test-session-logout` 为 `validate-only` 的登记范围，实际注销另行放行。旧候选已完成原开发 ECS 制品打包和零派发预检。 | `NOT_GRANTED`。拟由 Codex 执行，平台运维、DBA 和身份运维分别复核。待签新 SHA 的同目标制品构建与私有登记、隔离 HTTPS 业务探测、应用库及运行角色的只读核对，以及指定账号/会话用途。起止待批。 |
| I01 正式运行 | `001a9023` 正式操作窗口 12 月 2 日 12:49:10–20:00，由用户批准，Codex 执行。独立回环、Worker 回执和指定账号权限按原证据封存。 | `NOT_GRANTED`。拟由 Codex 与目标运维执行受限启动、Worker 停切及兼容回退，身份运维签发并允许指定会话注销，DBA 和课程运维办理临时课程/原件授权。起止待批。只有核对发现迁移或权限缺项时，才审批实际 SQL 文件、执行者与回退点。 |
| I02-01 课程与 PDF | `001a9023` 由用户批准，Codex 执行。12 月 2 日 16:20:02–20:00。覆盖既有测试身份、私有合成 Markdown/PDF、样本换源和原件撤权，零模型派发。 | `NOT_GRANTED`。拟由 Codex、课程运维、导师和 PDF 审核人按本轮身份及素材范围实测。待批准试读及临时角色、原件独立审批、样本换源、撤权和恢复的对象边界与窗口。起止待批。 |
| I02-02 两工具质量 | `001a9023` 由用户批准，Codex 执行。12 月 2 日 17:01:21–12 月 3 日 00:00。补采的单次正常派发有独立批准，原采集失败已入账。 | `NOT_GRANTED`。拟由 Codex 执行，工具和预算负责人签收模型、模板/评测集、价格版本和三项预算。待审核资料来源用途及短时评估配额；起止待批。 |
| I02-03 撤权与故障恢复 | `001a9023` 由用户批准，Codex 执行。12 月 2 日 19:56:05–12 月 3 日 00:00。B 单次复验独立授权从 12 月 2 日 20:13:24 起，到同一时点结束。 | `NOT_GRANTED`。拟由 Codex 与 Tool Worker 运维执行。待批白名单请求、在途核账、撤权、Worker 停启、A→B→A 回退及 B 入队次数，单列模型预算和失败停步条件。起止待批。 |

[12 月 4 日预检授权](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261204-c43ff1d-i01-fleet/preflight/preflight-authorization.json) · [12 月 2 日 I01 授权](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261202-formal-i01/approval.json) · [I02-01 授权](../../execution/learn/L2-I02/course-001a9023-20261202/i02-01-authorization.json) · [I02-02 正式回执](../../execution/learn/L2-I02/quality-001a9023-20261202/result.md) · [I02-03 授权](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261202-i02-03-recovery/admission/i02-03-authorization.json) · [B 追加授权](../../../../.artifacts/i02-01-candidate-20261129/001a9023-ecs-20261201/20261202-i02-03-recovery-attempt-02/admission/b-only-requeue-approval.json)

## 模型派发与金额

下列为本候选拟议限额，待用户批准后才生效。目前可用批准额度为正常派发 0、重试 0、金额 ¥0。历史参考供应商为百炼，`qwen4-max` 和历史价格版本需随本候选重新核对。

| 阶段 | 正常物理派发拟上限 | 物理重试拟上限 | 费用拟上限 | 依据 |
| --- | ---: | ---: | ---: | --- |
| I01 准入与 I02-01 课程 | 0 | 0 | ¥0 | 只读准入及课程、原件功能无需模型派发。 |
| I01 正式工具冒烟 | 2 | 0 | ¥1 | 工作坊和资料问答各 1 次，串行并按现行单次预留校验上限。若预算或预留冲突，在派发前停步并报批。 |
| I02-02 质量 | 119 | 0 | ¥5 | 工坊 60、4 组 A/B 共 8、问答 51，拒绝用例按零派发验证。历史 120 的第 120 次为单独批准的补采。 |
| I02-03 故障恢复 | 4 | 0 | ¥5 | 3 次设置/观测、1 次 B，B 单次入队。未知结果只查账。 |

逐笔分别登记实际正常派发、重试、供应商回执、Token、应用账本和云侧结算。P01 后续 18 次正常派发需按其独立阶段批准。[I01 历史冒烟](../../execution/learn/L2-I01/formal-001a9023-20261202/report.md) · [I02-02 授权与补采结果](../../execution/learn/L2-I02/quality-001a9023-20261202/result.md) · [历史 I02-03 计量](../../execution/learn/L2-G-I/signed-001a9023-20261202/report.md)

## 需补的批准

1. 签本 SHA 在现有开发目标的首张零派发准入单，填写批准人、实际操作者、开始与结束时间，登记构建、私有制品登记和只读业务核对边界。
2. 签正式 I01 受限部署、Worker 停切/回退、账号和指定会话、试读权益及 PDF 审核和下载窗口。若旧库基线确认适用 SQL 已全部安装，登记空执行计划。需要改变 SQL、ACL 或删除对象时，单列实际文件、角色或对象键后再签。
3. I01 同 SHA `DONE` 后签 I02-01 的课程/原件操作和 I02-02/03 的模型与故障授权。每个模型阶段分别批准正常派发、重试、金额，并绑定实测目标、模型/模板和安全注入引用。
