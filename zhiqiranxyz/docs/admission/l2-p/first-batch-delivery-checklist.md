# 首批 L2 交付、取证与发布演练清单

课程观测和生产发布 runner 的现行处理见[验收修复与执行单](./first-batch-acceptance-repair.md)。下表保留 2026-11-25 的核对结果。

2026-11-25（Asia/Shanghai）。核对源码 `9b1afc5946592681492201656ee962fa2f549305`。**本地交付契约已核对。实际交付路径和真实制品待目标方确认，I01/I02、P01/P02 和正式发布均为 `NOT_RUN`。** 现行发布为 NO-GO。最近完整 F 回执绑定 `cfec82f`，拟交付 SHA、制品集合、配置及环境摘要待绑定。[F Gate](../../execution/learn/L2-G-F/attempt-08/gate.json) · [目标与授权清单](../l2-i01/first-batch-target-checklist.md)

## 交付入口与待验证项

| 核对项 | 已核实的入口和状态 | 责任方与下一步 |
| --- | --- | --- |
| 阿里云基础服务 | **PASS（人工验收）**。复用用户对计算、管理链路、制品仓、存储、数据库及模型服务基础可用性的签收。 | 交付验收核对实际候选制品、目标配置及应用运行结果。 [基础服务验收](../aliyun-foundation-acceptance.md) |
| 构建与基础制品 | Learn Web/Worker 复用 Learn Dockerfile，转换器走独立 Dockerfile。Tool Web/Worker 为两个构建目标。WWW 有单独站点构建，部署映射未登记。已有本地静态校验。实际镜像/站点制品 `NOT_RUN`。[Learn 交付注册表](../../../apps/learn/deploy/units.json) · [Tool 构建目标](../../../apps/tool/deploy/Dockerfile) · [WWW 构建入口](../../../apps/www/package.json) | 交付工程确认现用构建服务、源分支/候选、安装锁和基座不可变摘要，覆盖 Learn Node 22、Tool Node 24.22.1 和转换器。I01 记录构建 run、实际产物、配置及源码摘要。 |
| 私有仓登记 | Flow 契约定义唯一 `<sha>-<run>` tag、按 digest 推广和登记占位步骤，实际私仓工单、tag→digest 及签收回执 `UNKNOWN`。[Flow 契约](../../../apps/learn/deploy/flow-contract.json) | 发布/仓库负责人提供现行私仓、服务身份、构建登记和读取证据的入口。I01 以受信仓库回读实际 digest，绑定六单元组合与当前目标。 |
| 隔离部署及并发控制 | Learn Flow 和 Tool pipeline 均关闭。交付 CLI 可本地校验 scope、清单与兼容关系，交付状态是本地参考协调器。仓库内未找到可确认的目标部署执行路径或有效部署单。[交付手册](../../../apps/learn/deploy/delivery-runbook.md) · [Tool pipeline](../../../apps/tool/deploy/pipeline.json) | 目标运维优先提供现行可复用的 Flow/ECS 或受控交付入口，包括六单元映射、授权、持久协调、当前部署基线和失败处置。缺项按实际目标补齐。I01 实测已验 digest 的部署、重检、并发及未知发布单恢复。 |
| Learn GitHub CI | 现行 fixture workflow 调用 `L1-F02`。本轮原命令返回 `L1_RETIRED`，退出 1。生产部署路径另待确认。[当前 workflow](../../../../.github/workflows/zhiqiranxyz-learn-ci.yml) | 仓库维护者将仍在使用的检查切至适用的 L2 任务，并核对依赖、触发范围及产物。若该变更进入候选，在任务 4 冻结前提交并留回执。 |
| 健康检查 | 现有六单元健康注册表、真实 I01 runner、交付证据校验。实际 `post-deploy`、资产和运行观测 `NOT_RUN`。[注册表](../../../apps/learn/deploy/units.json) · [I01 证据规则](../../../apps/learn/scripts/i01-policy.mjs) | 平台/身份/存储与应用负责人确认如何从目标采集 Learn SSR/API、HTTPS/SSO 和私有文件，WWW SSR/课程发现，Tool SSR/委托/取回，Worker 租约、优雅停机及转换隔离。输出绑定制品组合的 `post-deploy` 和各项原始观测。 |
| I02/P01/P02 原始观测 | 已有证据校验入口和字段格式。仓库回执仅含受控样例或历史开发测试。目标采集路径与记录 `UNKNOWN / NOT_RUN`。[证据契约](../../../apps/learn/docs/online-stage-verification.md) | Learn/Tool、性能及 DBA 分组确认采集人、脚本或手动流程、原始日志位置及脱敏交接方式。复用现有目标工具，缺组时只补需要的采集或转换。 |
| 正式冒烟与推广 | 通用 runner 查询 L2 正式 suite 返回 `MISSING_STAGE_ASSERTIONS:L2-RELEASE`。发布清单和交付校验均存在，生产执行及冒烟回执 `NOT_RUN`。[发布清单](../../release/first-batch.md#首批线上准入) · [阶段断言注册](../../../apps/learn/scripts/stage-policy.mjs) | 发布负责人确认可受控复用的发布单、探针及证据归档路径。如果目标选用通用 runner，补 L2 RELEASE 套件及可核对的实际观测入口。P02 用实际计划交付路径演练，生产授权后受限启动。通过正式冒烟后先开工作坊，再开资料问答及获准内容。 |
| 兼容回退、备份和值守 | 本地有回退策略校验、独立备份与隔离恢复入口。目标侧兼容制品、当前 schema/jobs/auth/permissions、回退调用顺序、实测恢复和告警为 `UNKNOWN / NOT_RUN`。[兼容回退](../../../apps/learn/deploy/delivery-runbook.md#兼容回滚) · [运维手册](../../../apps/learn/deploy/operations-runbook.md) | SRE/DBA 准备备份点、隔离恢复目标、当前与上一可兼容组合、回退触发及负责人。I02 记录中断恢复、晚回包与未知成本终态。P01 测 RPO/RTO，P02 演练回退后复测现行授权、旧作业围栏和 ADP 封闭。正式回退按审批并重做冒烟。 |

## 证据交接与任务 4 前待办

| 阶段 | 采集及交接物 | 当前结论 |
| --- | --- | --- |
| I01 | 同候选 G-F、批准的 `i01Target`、`L2-target-baseline`、`i01Execution`、迁移及六单元 `post-deploy`，附真实样本绑定。 | 准入 `BLOCKED`，实测 `NOT_RUN`。目标和动作见授权清单。 |
| I02 | `course` 保存身份、课节和原件、角色提交至导出。 `quality` 保存工作坊 20×3 + 4 组 A/B、问答 20×3 的原始观察和费用。 `recovery` 保存 Worker 进程、唯一账本/凭证、撤权、重启和晚回包。 | 3 组入口已注册。真实三组 `NOT_RUN`，同候选 G-I 待签。 |
| P01 | `load` 保存 20 学习会话和三批共 15 个工具父请求，以及 PRD 采样。 `restore` 保存备份 ID、最后可恢复写入到恢复可用的时点及权限/进度核验。通过后留 `predecessor.json`。 | 准入 `BLOCKED`，原始负载和实际恢复 `NOT_RUN`。 |
| P02 | 引用 G-I 和 P01 的 `predecessor.json`。交付同目标 `course`、`rehearsal`、迁移及回退记录，签出 G-P 和已演练的生产发布单。 | 目标业务回归及发布演练 `NOT_RUN`。 |
| RELEASE | 同候选 G-F/G-I/G-P、生产变更单、六单元不可变制品、迁移及回退、受限启动、生产冒烟、上线开关与监控值守。冒烟覆盖收款关闭、模拟 API 禁用、ADP 封闭和获准原件。 | `NOT_RUN`。 |

任务 4 前由交付负责人确认真实执行与证据的来源。若复用目标侧已有入口，登记负责人、受审操作和回执格式。若入口缺失，优先补齐候选依赖的构建/部署声明、探测/取证及生产回执接入，并处置实际采用的 CI 缺口。候选变更随任务 4 固定。真实构建、私仓、部署、联调和演练按获准阶段执行。[执行顺序](./P阶段准入任务与提示词.md) · [P 阶段登记](./first-batch-p-readiness.md)

每次交接带候选、制品或组合摘要、配置和环境摘要、实际命令、运行时间、分母、通过/失败及未验项、负责人、原始证据引用。I02/P01/P02 各组观测由目标侧实际执行采集，再用相应 runner 校验来源绑定、摘要、分母和阈值。[实际字段与命令](../../../apps/learn/docs/online-stage-verification.md)

## 本轮本地核验记录

| 实际命令或调用（从 `apps/learn`） | 结果及口径 | 证据来源 |
| --- | --- | --- |
| `node scripts/deployment-check.mjs` | 退出 0，`PASS_STATIC_ONLY`，六单元注册均存在。输出 `imageBuilt:false`、`cloudCalls:0`。 | [静态校验入口](../../../apps/learn/scripts/deployment-check.mjs) |
| 用 Node 导入 `./scripts/stage-policy.mjs` 后调用 `selectSuite(stage, task)` | 4 个真实任务有注册。I01 为 3 文件/7 断言，I02 为 3/3，P01 为 2/2，P02 为 2/2。第 5 个查询 L2-RELEASE 返回 `MISSING_STAGE_ASSERTIONS:L2-RELEASE`。以上为注册数。 | [套件表](../../../apps/learn/scripts/stage-policy.mjs) |
| `env -i PATH="$PATH" LEARN_ADAPTER_MODE=real node scripts/verify.mjs <I或P> --task <L2-I01、L2-I02、L2-P01或L2-P02> --validate-only` | 4/4 次均按预期退出 1，`MISSING_ADMISSION`，无目标回执。目标准入 `BLOCKED`。 | [离线检查入口](../../../apps/learn/scripts/real-admission.mjs) |
| `env LEARN_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L1-F02` | 1/1 次执行复现现行 CI 入口退出 1，`L1_RETIRED`。 | [CI 配置](../../../../.github/workflows/zhiqiranxyz-learn-ci.yml) · [Learn runner](../../../apps/learn/scripts/verify.mjs) |

本轮核对人记录为 Codex，仓库核验 4 类。实际目标操作者、批准人及窗口待登记。正式构建、私有仓、云目标、备份、生产及流量切换均为 `NOT_RUN`。
