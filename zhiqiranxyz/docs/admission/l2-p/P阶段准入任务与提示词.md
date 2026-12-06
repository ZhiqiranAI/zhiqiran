# 首批线上 L2 上线前准备与执行提示词

**2026-12-06 更新。** 候选 `f1d356a` 的 **L2-G-P 已签发 PASS**。L2-P01 与 L2-P02 沿用人工签收，任务 7 至 9 保留作历史参考。[G-P 签收](../../execution/learn/L2-G-P/signed-f1d356a-20261206/report.md) · [P01 签收](../../execution/learn/L2-P01/manual-pass-5e90486-20261205/report.md) · [P02 签收](../../execution/learn/L2-P02/manual-pass-f1d356a-20261205/report.md)

**截至 2026-11-25（Asia/Shanghai），首批 L2 生产上线为 NO-GO，可以开始上线前准备。** 当前开发提交为 `9b1afc5`。最近通过 L2-G-F 的是 `cfec82f`，950/950 项通过。此后合入了独立 F09 登记、工作坊版本链接、资料问答引用撤权和 I/P 验收入口，现行首批发布清单也有工作区修改。拟交付提交尚需同 SHA F08/G-F。真实 I01/I02、G-I、P01/P02、G-P 与 RELEASE 均为 `NOT_RUN`。旧授权草案的 8 项动作均为 `NOT_GRANTED`。已有人工通过汇总，实际目标、候选、窗口与逐项回执待绑定。[F Gate](../../execution/learn/L2-G-F/attempt-08/gate.json) · [目标授权草案](../l2-i01/authorization-request.json) · [人工确认](../l2-i01/manual-test-confirmation.md)

**2026-11-29 更新。** 开发目标 `68c1c79` 已有 G-I。视频后续采用阿里云流媒体，退出当前 Gate。变更后从任务 4 冻结并复核新候选，继续同候选 I 与 P 准入。P01 旧候选准备和素材清理已登记。[本轮回执](../../execution/learn/L2-P01/attempt-04/report.md)

**首发范围。** 平台收款关闭，生产禁用模拟支付，未购付费节保持锁定，ADP 保持服务端封闭。准备上线提示词工作坊、资料问答和已经获准的非 ADP 内容，先启用工作坊。课程材料、下载许可或适用辅导服务未齐的条目保持关闭。测试使用获准样课和角色账号。真实学员招募、导师签字和实际教学复测间隔已从平台发布条件移除。正式支付、ADP 开放和 L3 教练属于后续安排。[实施计划](../../ZhiqiranXYZ学习应用开发实施计划.md) · [首批范围](../../release/first-batch.md) · [非 ADP 材料核对](../../release/first-batch-non-adp-course.md)

| 顺序 | 工作与负责人 | 交给下一项的结果 |
| --- | --- | --- |
| 1、2 已完成 | 开发完成验收入口与本地角色课程回归 | 可复用的证据校验入口、可复跑的三节样课 |
| **3 现在开始** | 运维核对隔离目标、实际交付路径、原始证据采集与发布冒烟。开发整理候选变更，内容负责人同步核对开放材料 | 目标与授权草案、可用交付和核验路径、待补缺口、测试与公开条目清单 |
| **4 具备候选输入后** | 冻结当前交付所需的源码、测试、迁移和首批范围 | 新候选 SHA、完整 F08 回执及 L2-G-F。I 目标准备可并行，正式授权随候选和制品绑定 |
| 5 | 平台与联调人员绑定最终候选，执行 I01 | 真实目标 I01 回执及制品、配置、环境摘要 |
| 6 | Learn 与 Tool 开发完成 I02 | 课程与原件、两工具质量、费用与撤权恢复的真实证据 |
| **7** | 按实际测试结果复核 G-I 及 P 目标授权 | **同候选 G-I 通过，P01 准入检查通过，可开始 P** |
| 8 → 9 | P01 与 P02 已人工签收 | [L2-G-P 已签发](../../execution/learn/L2-G-P/signed-f1d356a-20261206/report.md) |
| **10 上线前最后签收** | 核对同候选门禁、生产目标和操作授权、兼容迁移及回退、冒烟与值守 | GO 或 NO-GO、发布单与生产开放清单。GO 后按单执行 L2-RELEASE |

## 可直接复制的提示词

各项在 `zhiqiranxyz/` 下工作，代码块注明的命令在 `apps/learn` 执行。交接记录候选、制品及配置和环境摘要、实际命令、分母与结果、未验项、责任人和证据路径。阿里云基础服务登记为 **PASS（人工验收）**，直接引用用户签收。应用实测项按实际结果登记，缺前置记 `BLOCKED`，未执行记 `NOT_RUN`。仓库保存脱敏证据引用，真实目标操作按获准资源、动作和时间窗进行。 [基础服务验收](../aliyun-foundation-acceptance.md)

### 1、2. 可复用的开发准备

已按 `9b1afc5` 复跑 `node scripts/run.mjs test:online-stages`，10/10 项通过。测试覆盖 I02 三组及 P01/P02 的证据校验，与三节合成样课的阅读、锁定、角色提交、反馈、到期复测和导出。I02、P01、P02 的入口读取已采集的目标观测。真实执行、计时及日志采集由目标侧完成。[验收入口与证据格式](../../../apps/learn/docs/online-stage-verification.md) · [本地复跑结果](../../ZhiqiranXYZ学习应用开发实施计划.md#online-scope)

### 3. 确认目标、交付路径及准备缺口

2026-11-25 已完成仓库侧核对。隔离目标、授权与目标方交付入口待确认，真实操作为 `NOT_RUN)。[隔离目标、SQL 与授权](../l2-i01/first-batch-target-checklist.md) · [交付、取证与发布演练](./first-batch-delivery-checklist.md) · [测试素材、账号与公开内容](../../release/first-batch-content-checklist.md)

> 核对首批范围、I01 目标草案、交付手册和 I02/P01/P02 证据格式。输出三份清单。第一份列隔离目标、环境负责人、HTTPS/SSO、两个专用身份和导师角色、Learn/Tool PostgreSQL、私有 OSS、六个交付单元、模型配置与预算，以及每项授权动作、时窗和缺项。区分空库与既有库，列出适用前向 SQL 与摘要。本阶段先整理授权草案，候选和制品确定后完成绑定。第二份核实实际使用的构建、私有仓登记、隔离部署、健康检查、目标证据采集、生产冒烟和兼容回退入口。仓库 Flow 契约为 `enabled: false`，Learn 通用 `RELEASE` runner 尚无 L2 suite。先确认目标方可复用的交付与发布证据路径。缺失时列出必要的实现或接入工作，以及需要在 I/P 实测的项目。涉及候选输入的补齐在任务 4 前完成。第三份分别登记获准测试用样课、原件及账号，以及有许可的正式公开条目。缺材料的课程标记为关闭。输出每项现状、负责方、证据路径和下一步。先从现有资料和获准的只读来源核对，待批准的目标操作登记到授权清单。

[交付与回退手册](../../../apps/learn/deploy/delivery-runbook.md) · [运行单元](../../../apps/learn/deploy/units.json) · [L2-I01 目标草案](../l2-i01/README.md) · [验收入口](../../../apps/learn/docs/online-stage-verification.md) · [阶段断言注册](../../../apps/learn/scripts/stage-policy.mjs)

### 4. 冻结首批候选并取得新的 L2-G-F

> 核对工作区和 Git 提交，保留已有修改，只将本次确认的交付输入纳入候选。尤其核对首批发布清单的工作区版本和提交版本。用干净的候选检出，在 apps/learn 执行下方 F08 命令，按本次输出运行证据复核。覆盖后续 Tool 修复、I/P 入口、课程与模拟支付、迁移和退役回归。交付候选 SHA、清单与 SQL 摘要、实际断言分母、失败或未执行项、原始回执与同 SHA G-F。950 项用于历史比较。F 的 FIXTURE_ONLY 清单继续用于测试，目标内容授权随正式准入资料交接。

```sh
LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node scripts/verify.mjs F --task L2-F08
node scripts/review-first-batch.mjs '<本次 F08 回执目录>'
```

### 5. 在获准目标执行 L2-I01

当前先交隔离目标与主机、现有安全配置引用及操作许可。本地已准备好同 SHA 预检组装。见[放行依赖与 I01 最少交接](../l2-i01/next-admission.md)。

> 读取任务 4 的同 SHA G-F 和任务 3 的目标资料。把获准动作绑定实际候选和隔离目标，先用 I01 `--validate-only` 核对构建前准入。按实际授权分别完成构建登记、SQL 变更和隔离部署，固定不可变制品摘要、配置、环境和运行单元组合。核对 HTTPS、SSO 登录回跳与注销、双库低权限和适用迁移、私有 OSS 当前授权取流、Worker 和转换器健康，以及旧作业停切。实测无商户凭据时平台能启动，模拟渠道关闭，ADP 封闭。归档实际交付、迁移、目标探测和 I01 runner 结果，提供 I02 可引用的同目标 I01 回执。
>
> 阿里云基础服务直接登记为 **PASS（人工验收）**。目标资料中的数据库及私有存储用于绑定应用配置、运行角色及获准原件。服务本身的独立探针从准入待办移除。 [基础服务验收](../aliyun-foundation-acceptance.md)

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 \
  --admission "$I01_PREBUILD_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 \
  --admission "$I01_ADMISSION"
```

第一份准入引用批准目标。第二份还须带实际制品和 `i01Execution`，在目标运行配置到位后使用。[I01 目标规则](../../../apps/learn/scripts/i01-policy.mjs) · [部署入口](../../../apps/learn/deploy/README.md)

### 6. 完成真实 L2-I02 三组验证

> 读取同 SHA 的 G-F 和 I01。I02-01 用独立测试身份及导师角色验证获准非 ADP 样课、续学、提交、反馈、成果和复测，覆盖游客免费节、未购付费节、已授权学员和获准原件 GET/HEAD/Range、换源及撤销。I02-02 跑提示词工作坊 20×3，至少 54/60 可用，全部保留变量和硬约束，另做至少 4 个真实 A/B。再跑资料问答 20×3，可回答至少 27/30，资料不足、冲突、越权合计 30/30。I02-03 核对真实用量、费用和共享账本，验证引用撤权、Worker 中断重启、晚回包、重复凭证、回退与旧授权拒绝。保持平台收款关闭及 ADP 封闭。归档三组真实观测和原始记录，用 I02 入口校验绑定与结果，输出失败、费用及恢复回执。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02 --admission "$I02_ADMISSION"
```

### 7. 复核 L2-G-I，签出 P01 准入

> 逐项核对 I01/I02 原始证据、授权、分母、未解问题和适用范围。通过后按实际 SHA 提交 L2-G-I。为 L2-P01 准备真实 admission 文件，核对 G-I 原始回执及其摘要、候选 SHA、imageDigest、configDigest、environmentDigest，确认任务 3 所列 P 操作与预算已获准。从同一干净候选的 apps/learn 运行下方命令。交付退出码、准入结果和仍待实测的 P 项；仅在授权和校验都通过后交给 P01 执行人。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P01 \
  --admission "$P01_ADMISSION" --validate-only
```

`P01_ADMISSION` 指向本次获准目标的准入文件。预期通过输出为 `ADMISSION_VALIDATED_NOT_RUN`。当前无该文件的历史检查结果为 `MISSING_ADMISSION`。[准入规则](../../../apps/learn/scripts/stage-policy.mjs) · [执行入口](../../../apps/learn/scripts/verify.mjs)

### 8. 准入后执行 P01 性能与恢复

> 按 PRD §13.3 使用任务 7 的候选及获准目标。预热 5 分钟后采样 30 分钟，同时运行 20 个学习会话及三批 15 个工具父请求，登记实际派发与费用。按 PRD 分别收齐至少 100 个冷启动、200 次翻页、100 次跨设备同步样本，核对时延及复测调度。实际执行隔离恢复，按时间戳核算 RPO≤24 小时、RTO≤4 小时，复核撤权、删除、进度和计划。交付原始分母、失败及重试、P95、恢复记录和 P01 结果。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P01 --admission "$P01_ADMISSION"
```

正式运行时，在准入文件中加入实际的 `load`、`restore` 观测。P01 通过后保存 `predecessor.json` 及摘要供 P02 引用。[性能与恢复分母](./first-batch-p-readiness.md#p01-组合负载与恢复) · [证据格式](../../../apps/learn/docs/online-stage-verification.md)

### 9. P02 业务回归与发布演练历史流程

> 绑定同候选 G-I 和 P01 回执。在获准目标用角色测试账号跑课程任务、反馈、复测调度和迁移成果，以及两个独立工具。复用目标上已通过的同候选证据，补测变更与缺口。按第 3 项确定的实际交付路径演练收款关闭、公开与受限课节访问、前向迁移、受限启动、兼容回退、原件撤权、旧路径拒绝、ADP 封闭与值守。保存实际运行结果和遗留故障，校验 `course`、`rehearsal` 观测，通过适用项后提交 L2-G-P，并交付演练过的生产发布单草案。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P02 --admission "$P02_ADMISSION"
```

### 10. 做生产上线前的 GO / NO-GO 核对

> 从任务 9 的发布单草案开始，逐项核对同候选 G-F/G-I/G-P、I/P 已验制品组合和正式目标的变更授权。按目标基线确认各单元版本和配置、前向 SQL 和摘要、备份与恢复点、旧作业停切、兼容回退顺序、切换窗口、监控和值守。确认各应用受限启动后要跑的生产冒烟，包括 HTTPS/SSO 与注销、课程和获准原件、本人导出、Worker、两个工具、退役路径拒绝、ADP 封闭、真实收款关闭及模拟 API 禁用。逐条登记首批内容和受众，明确启用顺序及停止条件。交付生产发布单、条件与证据的逐项对照，以及 GO 或 NO-GO。GO 后在批准窗口执行 L2-RELEASE，冒烟通过再按序开放提示词工作坊、资料问答和获准内容，归档实际发布及值守交接。若任何必需条件未齐，返回责任人、缺项、现有证据和下次复核条件。

[正式发布与开放清单](../../release/first-batch.md#首批线上准入) · [迁移、冒烟与回退规则](../../../apps/learn/deploy/delivery-runbook.md)
