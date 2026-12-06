# L2-RELEASE 放行核对 · f1d356a

**NO-GO**。候选 `f1d356a84dc847dd60aaf1f2ea93fc7e0cbde18d`，生产发布 `NOT_RUN`。同 SHA G-F（941/941）、G-I、G-P 均为 PASS。P01、P02 沿用用户人工签收。阿里云基础服务沿用用户人工签收 PASS。[决策记录](decision.json) · [本地证据核验](local-evidence.json)

## 发布手册与制品

| 核对项 | 结果 |
| --- | --- |
| 旧 P02 发布手册 | 实际文件可复算，SHA-256 `ca06b43b69fa90ae54678a73eb0f04f107c3a863f409a584e8fbc9674c39dda2`。它绑定 `5e90486`，与当前制品的六个逻辑单元 digest **0/6 相同**。旧演练的工作坊冒烟失败，开关和交接未执行，P02 原始结果 `FAIL_P` 1/2。[手册](../../L2-P02/formal-5e90486-20261205/admission/execution-runbook.md) · [原始演练](../../L2-P02/formal-5e90486-20261205/admission/rehearsal.json) |
| 同 SHA I02-03 | 可引用主动撤权、Worker 及 A/B 回退、开发部署与运行摘要。其正式回执为 `PASS_I` 1/1，观测中缺发布手册摘要和整条发布演练绑定。[恢复观测](../../L2-I02/recovery-f1d356a-20261206/admission/recovery-observations.json) |
| RELEASE 对手册的绑定 | 冻结验收器要求批准单手册的文件摘要等于 G-P 的 `runbookDigest`，并要求批准单、G-I 与 G-P 的整包一致以及 G-P 与批准单的六逻辑单元一致。目前 G-P 记录手册演练待补，缺可引用的 `runbookDigest`。[G-P 回执](../../L2-G-P/signed-f1d356a-20261206/L2-G-P.json) · [冻结准入合同](../../../../../apps/learn/scripts/online-stage-evidence.mjs) |
| 现有制品的生产适配 | 开发整包 `846199bd9e90cfbb67b79ecf9b97fef775b9647f17c12d77b22279de502672be` 的六个 `linux/amd64` 制品已核验，中央 Auth 为 0.1.0。WWW 在构建时把 `auth-dev`、`learn-dev`、`tool-dev` 的地址传给 Vite，登录等身份入口、课程试看跳转和工具链接消费这些地址。替换 WWW 会改变镜像和整包摘要。待取得生产入口兼容制品与私仓推广引用，并让同 SHA G-I、G-P 和实际演练绑定最终推广整包。[制品清单](../../L2-G-P/fleet-f1d356a-20261205/manifest.json) · [WWW 构建定义](../../../../../apps/learn/deploy/Dockerfile) |

## 生产目标、授权与 SQL

| 事项 | 已有依据 | 放行前真正缺项 |
| --- | --- | --- |
| 生产目标与交付入口 | 现有目标和运行指纹来自上海 G 区开发 ECS、`zhiqiranxyztest`。当前仓库工作流绑定开发环境，Flow 契约关闭。 | 交付负责人需登记生产环境及入口 ID、四 HTTPS 到服务和运行单元的映射、当前部署与生产配置/环境摘要、Learn/Tool/Auth 数据目标、私有 OSS 及安全引用、实际生产交付命令。 |
| 变更授权 | 本轮可引用的 I/P 窗口均为开发目标。 | 发布负责人需提供 `changeId`、审批人、操作者与复核人、北京时间起止，明确备份、停切、SQL、受限启动、冒烟、按序开放和回退权限。生产两工具实际冒烟另登记模型、价版、正常派发、两类重试和费用额度。 |
| 适用 SQL | 已按构建规则从冻结源码复算 72 项 SQL 的输入清单摘要 `217c82732b9cf2370732938b974700299a614dd8dc7b839b71e49b6d02846e1a`，与制品一致。开发基线已核对，前向 SQL 执行 0 条。 | DBA 需回读生产 Learn、Tool／共享账本和 Auth 的库型、已装迁移及 schema/ACL，据此签收逐文件前向子集或空计划，登记实际执行摘要和独立迁移角色。测试课与试用专用 SQL055–057 留在开发范围。 |

[开发目标原件](../../L2-I01/formal-f1d356a-20261205/admission/i01-target.json) · [SQL 原件](../../L2-I01/formal-f1d356a-20261205/admission/migration.json) · [交付与回退规则](../../../../../apps/learn/deploy/delivery-runbook.md)

## 回退、冒烟与值守

| 事项 | 可复用证据 | 尚缺生产证据 |
| --- | --- | --- |
| 回退点 | I02-03 开发回退恢复原指针、八个进程及四入口。旧 P02 有开发备份与停切记录。 | DBA、存储及发布负责人需登记生产 DB 和对象备份 ID、恢复点、可恢复校验、确切前版制品及路由指针、当前 schema/ACL 兼容性、停领及旧租约清零检查、回退顺序及复验人。 |
| 冒烟与开放 | I01、I02 提供开发角色、课程、PDF、工具和恢复证据。冻结生产冒烟定义已在候选注册。 | 缺批准的生产探测身份、生产课程及 PDF 版本/审批/受众、工具试跑授权和实际开放清单。受限启动后生产十组冒烟逐项留证，通过后依次开放工作坊、资料问答及已批准内容。 |
| 值守 | 仓库有交接模板和维护规则。 | 缺当班、替补及回退负责人，监控引用、告警路由、升级联系路径、上线观察窗口和交接签收。 |

生产冒烟 **0/10，全部 `NOT_RUN`**。正式分组为 HTTPS/SSO 与注销、课程角色、私有原件、本人导出、Worker/转换器、工作坊、资料问答、退役入口、ADP 服务端封闭、真实收款关闭与模拟支付 API 禁用。两工具各留独立成功 run ID。真实收款、视频、DOCX 预览、ADP 和 L3 不属于本批拟开放范围。[开发回退原件](../../L2-I02/recovery-f1d356a-20261206/restoration.log) · [生产冒烟及交接合同](../../../../../apps/learn/scripts/release-evidence.mjs) · [首批范围](../../../../release/first-batch.md)

## 本地验证

冻结候选已注册 `L2-TARGET-RELEASE`。在原工作区以无准入包方式执行本地 `--validate-only` 探针，退出 1，返回 `FAIL_CLOSED / MISSING_ADMISSION`。生产准入和正式验收均 `NOT_RUN`。本轮无生产访问、模型派发、P01/P02 补跑、推送或发布。[离线探针原始输出](preflight.log)
