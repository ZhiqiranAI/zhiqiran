# L2-I01 隔离目标证据复核与待审核项

下文归档 W1 前的历史草案。后续准入的阿里云基础服务统一采用 **PASS（人工验收）**，历史基础服务预检与补验退出后续任务。 [基础服务验收](../aliyun-foundation-acceptance.md) · [现行开发范围](./README.md) · [W1 历史盘点](./w1-inventory.md)

2026-11-17（Asia/Shanghai）。候选 `00ae01c427b250fb1481cb51d19f34f50384760e` 的源输入、候选清单、F 回执以及同 SHA Gate 摘要已核对。L2-G-F 为 `PASS / READY`（仅 F），F 冻结回执为 `PASS_F_CONTROLLED`，921 项通过。真实 I01 准入为 `BLOCKED`，真实联调为 `NOT_RUN`。 [同 SHA Gate](../../execution/learn/L2-G-F/attempt-05/gate.json) · [i01Target 草案](./i01-target-draft.json) · [八项操作授权清单](./authorization-request.json)

## 本地证据回读

| 项目 | 已核对的本地证据 | 待审核或补齐 |
| --- | --- | --- |
| 隔离目标与部署 | 冻结候选登记 Learn Web、Learn Worker、Learn Converter、Tool Web、Tool Worker 和 www 六个单元。Flow 配方未启用。上海同 VPC 的 ECS 曾是 L1 候选拓扑，历史 ECS 专项为 `DEFERRED / NOT_RUN`，对应历史候选准入未签发。 | 确认复用现有非生产资源或选择新隔离目标，登记环境 ID、地域/VPC、ECS/Flow/私有 ACR、六单元映射、www 适配、中央 SSO 隔离租户，以及 Learn/Tool/SSO/www 四个不同的 HTTPS Origin、证书和回调。生成核实后的目标映射、当前部署和配置摘要。 |
| Learn / Tool 数据库基线 | F 的空库与混合 047 迁移覆盖通过，048、049 和当前授权的源码摘要已记录。历史上海非生产 RDS/OSS 曾用于 L1 RV06，回执记载该轮临时库、登录和样本对象已清理。旧正式库初始化记录仅覆盖当时 001–016 及原审批范围。 | 分别登记两个实际连接目标的 DB 指纹、CA、当前 schema/ACL、已装 SQL、前向迁移与备份标识。核实空库或既有库后确定 `baselineKind` 和 `schemaDigest`。Learn 空库按 001–049，既有库按已装 047/048/049 确定缺少的迁移，再复核当前权限。Tool 及共享账本按目标实况审查 forward/账本 SQL。旧正式库和历史临时资源均未登记为本轮目标。 |
| 角色与对象权限 | Learn 的 `learn_web_runtime` 等角色名称来自权限脚本。冻结回归验证旧 `learn_document_runtime` 的路径未恢复，线上下载、预览及转换继续有效。Tool Web/Worker 有独立入口，目标 SQL 角色实测为 `NOT_RUN`。 | 固定实际 Learn/Tool 探测登录及角色映射，分开登记迁移管理员、Web、Worker、预览/回收和备份身份。确认 TLS、非管理员用途及最小 SQL 权限、私有 OSS 前缀和 RAM/STS 角色。隔离转换器使用不持有 DB/OSS 凭据的运行方式。 |
| 测试账号 | F 清单为 `FIXTURE_ONLY`，`formalAudience` 为 0。已有临时会话、跨账号拒绝和注销正反例均为本地语义验证。 | 提供隔离 SSO 租户中的两个专用用户 ID、账号负责人和授权期限。一个拥有指定样本当前下载资格，另一个用于拒绝验证和注销，未获相同原件权限。临时会话值经批准后注入运行环境。 |
| 获准原件 | F 清单的 `formalContent` 为 0。候选自带合成 PDF 为 **16,301 字节**，已按 Git 原件计算 SHA-256，原件审批、撤权和 GET/HEAD/Range 回归通过。L1 RV04 的既有授权和待签材料保留原范围。 | 可审核并选择这份合成 PDF 或另给已获用途许可的样本。登记审批者和回执、私有对象引用、精确字节长和摘要、线上课程 `assetId/bindingId/enrollmentId`、批准用途、受众和有效期。样本绑定及两位账号 ID 随后进入同候选 `i01Execution`。 |

[冻结证据](../../execution/learn/L2-G-F/attempt-05/f-evidence-check.json) · [交付单元](../../../apps/learn/deploy/units.json) · [历史 ECS 安排](https://github.com/ZhiqiranAI/zhiqiran/blob/a9c882c43dd8a7ecbb294c2d3566ad8a6a412d8b/zhiqiranxyz/docs/admission/l1-i02-02/ecs-integration-plan.md) · [历史 RV06 回执](https://github.com/ZhiqiranAI/zhiqiran/blob/a9c882c43dd8a7ecbb294c2d3566ad8a6a412d8b/zhiqiranxyz/docs/execution/learn/L1-I02-02/attempt-18/report.md) · [首批 fixture 清单](../../../apps/learn/content/fixtures/first-batch.json) · [原件回归](../../../apps/learn/tests/online-retirement.test.ts)

草案把目标、配置/环境摘要、实际角色、账号、批准引用和时间保留为空。登记数据库指纹时使用运行器的主机、端口和数据库名摘要。样本批准、执行配置、临时会话和账号信息分别由相应负责人核准。F 的 Git 输入摘要只用于源证据核对。

## 八项授权范围

| 操作 | 拟定窗口 | 送审时填写 |
| --- | --- | --- |
| `target-probe` | W3 | 批准的隔离域名、测试账号、样本，以及允许的 GET/HEAD/Range 和拒绝探测 |
| `test-session-logout` | W3 | 两个专用用户及唯一允许注销的测试会话 |
| `readonly-sql` | W1、W3 | 实际 DB、只读身份、可查对象及 TLS/ACL 证据范围 |
| `explicit-sql` | W2 | 独立管理员、目标库、逐文件摘要、迁移顺序及核验/停止条件 |
| `private-storage-and-identity` | W2、W3，或经单签的 W4 | 隔离 Bucket/前缀、样本键、各工作负载角色和允许动词，删除单列和单签 |
| `build-register-deploy` | W2 | 候选、基础镜像摘要、Flow/ACR/ECS/www、执行者、预算、停切和实际产物 |
| `worker-health` | W3 | 指定 Worker/转换目标、允许的健康验证及实际重启范围 |
| `backup-and-rollback` | W2 备份，W4 按需恢复 | 备份集、隔离恢复目标、兼容镜像与触发条件、清理负责人和停止时间 |

八项均为 `NOT_GRANTED`。审批时分别确认目标、操作者、审批者和证据引用。W2 的部署及写入、W4 的恢复和删除须明确授予对应动作。生产资源和模型供应商调用不在这个草案范围内。 [结构化清单](./authorization-request.json)

## 待确认执行窗口

| 窗口 | 入口与收口 | 待填写 |
| --- | --- | --- |
| W1 只读盘点 | 优先回读近期脱敏登记。若仍需连接实地目标，先单独授权只读盘点。结束时固定实际目标、空库或既有库基线、TLS 和角色。 | 日期、开始/结束、只读操作者及审批者 |
| W2 准备与切换 | 基线锁定后按获批项目处理备份、显式 SQL、样本和身份登记、镜像以及隔离部署。结束时提交同 SHA 的迁移、产物和运行摘要。 | 日期、开始/停止、变更/值守负责人、预算和失败停止点 |
| W3 I01 探测与注销 | 已有或新取得的同候选交付证据核对通过后，执行已授权的 HTTPS/SSO、原件、DB 只读和 Worker 探测。核对指定会话注销及留下的状态。 | 日期、开始/截止、两名样本账号可用时间、操作者和审批者 |
| W4 按需回退与清理 | 只在批准的触发条件和范围内执行。回读 049、当前授权、批准原件和清理终态。 | 触发人、回退/清理截止及资源清单 |

所有开始和结束时间均待确认，统一填带 `+08:00` 的 ISO 时间。正式 `authorization.startsAt/endsAt` 需覆盖实际执行的同 SHA prebuild 校验或 I01 runner。分开的时窗分别取得确认并使用有效的受审证据。

本轮只做本地证据核对。旧时窗和获准范围仍保留在原回执。真实云调用 0，未启动真实联调、推送或部署。
