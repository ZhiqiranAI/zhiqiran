# D16 验收汇总与 L1-G-I 剩余输入

2026-11-14（Asia/Shanghai）。D16 岩汀谷预制基线的三班原件下载、教师隔离、ZIP 及 ZIP 撤权均已有非生产实测证据。三班旧原件撤权现均有十件拒绝证据，第一在课班由 `9e2ba96` 的独立非生产切片补齐，D16 岩汀谷基线的非生产验收按登记范围收口。L1-I02-03 和 L1-I02 保持 `IN_PROGRESS`，L1-G-I 保持 `NOT_RUN / NOT_ASSESSED`。

## D16 逐班证据

固定基线为 `D16-C01-Yanting-Prebuilt-v1`，摘要 `a6102f0ca916570eceeaa3f4b93bf7ed7ed7dec59e92cfe909999b454767a6dc`。十件学员材料含 2 PDF、2 DOCX、6 TXT，保留 Q01–Q10 题证映射。教师题证表限教师读取。Anray 的授权限已登记的非生产用途，Howell 的独立材料签认由 Anray 转达。已离线复核成品和源稿哈希、审批目标及十轮回执引用的证据摘要。ZIP 复验使用相同的十一件材料，班级按各自窗口的批准身份执行。材料与题证清单（归档 `./attempt-03/baseline/manifest.json`） · 用途授权（归档 `../../../admission/l1-i02-03/d16/owner-authorization.json`） · 签认绑定（归档 `./attempt-08/review-binding.json`）

| 班级 | 原件下载和教师隔离，候选 `c9ea5a6` | 旧原件撤权及候选 | ZIP 和撤权，候选 `9e2ba96` |
| --- | --- | --- | --- |
| 第一在课班 | 十件原件哈希均通过。学员下载及打包教师件被拒，教师账号取得题证表。[attempt-04](./attempt-04/report.md#正式结果) | `9e2ba96`。M01–M10 使用相同学员会话、资产、绑定和课次参数，撤权前均为 200，撤权后均为 403／`ACCESS_DENIED`。[attempt-10](./attempt-10/receipt.json) | ZIP 十件哈希和 CRC 通过，排除教师件。撤权后旧 ZIP 下载、新打包均 403。[attempt-08](./attempt-08/receipt.json) |
| 第二在课班 | M01–M05、M06–M10 分两轮取得，合计 10/10 匹配。教师件不出现在课次目录，经教师与学员两种授权入口读取均拒绝。[attempt-05](./attempt-05/receipt.json) · [attempt-06](./attempt-06/receipt.json) | `c9ea5a6`。相同资产、绑定和课次参数的十次旧原件读取均为 `ACCESS_DENIED`。[attempt-06](./attempt-06/receipt.json) | ZIP 十件哈希和 CRC 通过，排除教师件。撤权后旧 ZIP 下载、新打包均 403。[attempt-08](./attempt-08/receipt.json) |
| 获准结课班 | M01–M10 全部匹配。教师件不出现在课次目录，经教师与学员两种授权入口读取均拒绝。[attempt-06](./attempt-06/receipt.json) | `c9ea5a6`。相同资产、绑定和课次参数的十次旧原件读取均为 `ACCESS_DENIED`。[attempt-06](./attempt-06/receipt.json) | ZIP 十件哈希和 CRC 通过，排除教师件。撤权后旧 ZIP 下载、新打包均 403。[attempt-08](./attempt-08/receipt.json) |

`attempt-06` 续验通过候选的服务端下载授权和响应服务，使用真实 RDS 与私有 OSS。目标浏览器及真实 SSO 的端到端覆盖仍待首部署。三份 ZIP 分别绑定各自的 RDS 输出摘要与 OSS 读回，撤权后三个作业均为 `canceled`、代次 1、尝试 1 次，转换任务为零。新候选直接继承原候选，差异仅在 ZIP Worker 和定向测试。旧原件证据继续按原 SHA、班级和入口引用。新候选 F Gate 的签发范围为 `L1-I02-03/D16_PREBUILT`。[原件执行入口说明](./attempt-06/report.md) · [ZIP 实测](./attempt-08/report.md) · RDS 读回（归档 `./attempt-08/job-readback.json`） · [同 SHA F Gate](./attempt-08/f-gate.json)

### 清理与历史回执

| 执行窗口 | 业务原结果 | 清理 |
| --- | --- | --- |
| `attempt-04`，`c9ea5a6` | `FAIL_D16_ZIP`，保留已取得的第一在课班原件与隔离证据。 | 14 个 OSS 键读回不存在，RDS、RAM、短期凭据拒绝和本地清理通过。[回执](./attempt-04/receipt.json) |
| `attempt-05`，`c9ea5a6` | `INCOMPLETE`，保留第二在课班五件和教师下载正例。 | 14 个 OSS 键读回不存在，RDS、RAM、短期凭据拒绝和本地清理通过。[回执](./attempt-05/receipt.json) |
| `attempt-06`，`c9ea5a6` | `PASS`，第二在课班及结课班的原件切片。 | 11 个原件 OSS 键读回不存在，RDS、RAM、短期凭据拒绝和本地清理通过。[回执](./attempt-06/receipt.json) |
| `attempt-07`，`c9ea5a6` | `FAIL_ZIP`，保留单作业超时和只读回查。 | 14 个 OSS 键、RDS、本地清理以及补充的 RAM 读回通过。原 STS 拒绝取证为 `OPEN`，历史探测返回 404，凭据已到期并移除。[回执](./attempt-07/receipt.json) · [清理说明](./attempt-07/report.md#清理) |
| `attempt-08`，`9e2ba96` | `PASS`，三班 ZIP 和 ZIP 撤权切片。 | 14 个键删除后逐键读回不存在，RDS、RAM 与本地清理通过，四组本轮 STS 清理后均返回 403。[回执](./attempt-08/receipt.json) · [清理说明](./attempt-08/report.md#清理) |
| `attempt-09`，`9e2ba96` | `NOT_RUN`，执行器身份数量校验在业务请求前中止。 | 十个 OSS 键读回不存在，RDS、RAM、短期凭据拒绝及本地清理通过。[回执](./attempt-09/receipt.json) |
| `attempt-10`，`9e2ba96` | `PASS`，第一在课班 M01–M10 旧原件撤权。 | 十个 OSS 键删除后读回不存在，RDS、RAM、本地清理通过，三组 STS 返回 403。[回执](./attempt-10/receipt.json) · [清理说明](./attempt-10/report.md) |

## L1-I02-03 逐项核对

| 任务输入 | 已有证据及范围 | 仍缺输入 |
| --- | --- | --- |
| 三样章文件哈希和格式 | `c9ea5a6` 核对 67 件源文件、62 件交付资产、93 条用途绑定及 204 件手稿。D16 替代件另有十一件成品和源摘要、签认及正式非生产交付证据。三样章盘点（归档 `./attempt-01/content-inventory.json`） · [D16 许可原件复核](./attempt-02/d16-materials.md) | 冻结 D02/D06/D16 实际首批清单，逐件绑定成品与源哈希、分发许可、独立审批、学员或教师受众、课次、断网包及签收范围，并验证实际采用材料的授权交付。D16 原四件 PDF/DOCX 维持原许可状态，可按正式清单采用获准替代件。已完成历史受控条目与替代件逐件对账。[三样章首批实际交付核对](../../../admission/l1-i02-03/first-batch-delivery-audit.md) |
| 初始材料、阶段发放及教师原件隔离 | `c9ea5a6` 本地确认 D02 的 G-V0 与显式发放、D06 的 X01/R01 与其他分支隔离、D16 的初始发放及三章教师原件边界。D16 岩汀谷替代件有三班正式非生产下载、隔离和旧原件撤权证据。[阶段与隔离](./attempt-01/stage-validation.json) · [第一在课班撤权](./attempt-10/receipt.json) | 目标环境按实际 D02/D06/D16 材料和课次复核初始／阶段发放、D06 分支、教师隔离和浏览器访问。 |
| 停用、旧会话和旧委托 | `c9ea5a6` 使用合成认证传输和真实 RDS／OSS。旧会话由 200 转 403，active 事件无权恢复，原 lease 读被拒，迟到完成为 `STALE_LEASE`，委托终态为 `canceled`。[生命周期回执](./attempt-01/receipt.json) | 真实 SSO/HTTPS 注销、停用及会话切换，与目标独立 Worker 停启后的领取、撤权和结果恢复，随目标首部署取证。 |
| 本人导出、到期清理与样本构造 | `c9ea5a6` 本人导出正例及跨身份拒绝、到期前保留、到期物理删除、RDS `deleted`、去标识和墓碑均有证据。样本为三件合成 TXT，构造及哈希已归档。原 runner `FAIL` 保留，独立只读复核补齐了此前误判的去标识残留。[数据生命周期](./attempt-01/report.md#非生产数据生命周期) · 数据库只读回查（归档 `./attempt-01/database-readback.json`） | 本次合成样本覆盖已齐。按最终候选与目标身份核对适用性，目标长期调度、日志／备份保留以及涉及变化的身份权限按实际部署补证。 |
| 原生恢复与目标持久性 | `c9ea5a6` 已用独立源／目标 RDS、私有 OSS 验证原生快照、TOC、单事务恢复、停用／删除重放、旧权限不复活及清理。原 runner `FAIL` 保留，独立读回和正确角色补充验证覆盖已登记断言。[恢复报告](./attempt-02/report.md#原生恢复结果) · [综合回执](./attempt-02/receipt.json) | 目标独立安全归档与备份／恢复身份，真实共享持久卷跨进程和实例的协调及崩溃恢复，含 mkdir／rename／fsync、未知提交人工核对和确认前保持拒绝。真实时限交 P 阶段。 |
| 目标部署与移交 | 现有非生产结果保留原阶段、候选和资源范围。[实施计划](../../../ZhiqiranXYZ学习应用开发实施计划.md#task-l1-i02-03) | 已购目标主机首次部署时核验私网 RDS TLS、私有 OSS、SSO/HTTPS、Web／Worker／回收及运维身份、独立 Worker 重启、镜像和兼容回滚。当前 `DEFERRED / NOT_RUN`。[目标部署安排](../../../admission/l1-i02-02/ecs-integration-plan.md#ecs-execution) |

`c9ea5a6` 已补本机归档跨进程故障实测。正常确认后另一进程可获锁，确认前强制终止后保留 `pending.json` 和 `writer.lock`，重启后变更与恢复仍拒绝，`inspect` 只读且 `head` 不变，清理通过。目标共享卷、跨实例及真实未知提交人工核对仍为 `NOT_RUN`。[attempt-11 实测与清理](./attempt-11/report.md)

## L1-G-I 输入核对

| Gate 输入 | 可引用的历史证据 | 剩余工作 |
| --- | --- | --- |
| L1-I01 资源准入、L1-I02-01 业务基线 | `884a85b` 资源 11/11、`23f1dfd` 业务 2/2 均为 `PASS_I`。原 SAE RRSA 只覆盖原目标。[I01](../L1-I01-03/attempt-01/report.md) · [I02-01](../L1-I02-01/attempt-10/report.md) | 按最终候选和实际目标核对可沿用条目。实测兼容前向 SQL、最小权限、已有数据保全、私网 TLS 和工作负载／运维短期身份与刷新。 |
| L1-I02-02 RV01/RV02 | A 批整体 `FAIL_I` 保留，`0f8698f` 等原候选的两个子项有历史通过。[A 批原结果](../L1-I02-02/attempt-10/report.md) | 只补实际首批配置上的真实 SSO、浏览器 Server Function、CSRF、SSR/hydration/cache、导出和 D06 分支隔离。 |
| L1-I02-02 RV03／RV05／RV06／RV08／RV09 | `1822acc` 的 N-B RV03/RV05 通过，N-C 的 RV08/RV09 已验子项通过、该轮整体 `FAIL`。RV06 另有同 SHA 专项事务、OSS 保留／删除和终态通过证据。[N-B](../L1-I02-02/attempt-15/report.md) · [N-C](../L1-I02-02/attempt-14/report.md) · [RV06 专项](../L1-I02-02/attempt-18/report.md) | 核对最终候选和配置差异，只补实际缺口。RV08 尚需目标实时身份和独立 Worker 重启，RV09 尚需实际签名触发、部署协调、探测及兼容回退。 |
| L1-I02-02 RV04／RV07 | `c9ea5a6` 获准非生产 A′、B′ 和教师探针的两个独立切片均为 `PASS_I_SLICE`。保留实际 OSS 安全、旧件和待批拒绝、预览关闭与零派发范围。[正式切片索引](../../../admission/l1-i02-02/document-boundaries/README.md#正式结果) | 按实际首批材料和目标配置复核换源、审批、撤权、旧预览／原件拒绝及零转换派发。原 B 成品和嵌入字体的分发凭据仍缺，若实际清单采用其他材料，按其独立授权和审批取证。 |
| L1-I02-03 内容、生命周期和恢复 | 见上表。三班 D16 旧原件和 ZIP 撤权均有非生产通过证据。 | 补首批实际材料与课次、目标 SSO／身份／持久卷和故障覆盖。 |
| 最终候选与实际部署 | `9e2ba96` 有 D16 同 SHA F Gate 和 ZIP 实测。 | 冻结最终首批运行 SHA、适用范围的同 SHA F Gate、配置和 SQL 摘要、Web/Worker 镜像 tag 与 digest。首部署归档 GitHub/Flow 签名触发、失败闭锁、ACR/ECS 运行 digest、HTTPS/SSO、受限身份、部署探测、重启与兼容回滚，以及同候选 I 结果和清理记录。 |

本次仅实测第一在课班旧原件撤权。其余两班、ZIP 和 A 批沿用原回执。ECS、在线转换和 D1-0 继续后置。性能／时效、真实教学试点与正式发布仍使用各自阶段的验收标准。[首批范围](../../../release/first-batch.md#l1-document-scope) · [历史 Gate 输入](./attempt-01/gate-inputs.md) · [恢复后的输入变化](./attempt-02/gate-delta.md)
