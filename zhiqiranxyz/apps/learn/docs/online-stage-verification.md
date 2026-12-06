# 首批 I02、P01、P02 和生产发布验收

视频后续接入阿里云流媒体。L2 F runner 将后置的视频和 DOCX 断言留在原始报告中并标记为跳过，F Gate 分母只计算实际执行的断言。首批 Markdown 和 PDF 验收使用 Poppler 与 macOS 隔离环境；DOCX 预览可在装有 LibreOffice 的开发环境单独回归。I/P 课程观测校验权益和获准原件，P01 采样仅包括页面与同步。

在 `apps/learn` 执行。开发时运行一条命令，可在本地数据库复现《提示词基础》的公开与受限课节，使用未购、已授权和导师角色完成提交、反馈、到期复测及 ZIP 导出。课程专项打印本次 `receipt.json` 的路径。此命令还测试阶段执行器的输入校验。

```sh
node scripts/run.mjs test:online-stages
```

## 验证已获准目标的运行记录

使用同候选的干净检出，将目标采集的脱敏观测及准入文件放在检出目录之外。以下入口读取目标归档，校验期间没有模型调用、数据库写入或支付。目标方实际操作并保留原始日志，验收方通过受控渠道核对授权、来源及摘要。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02 --admission "$I02_ADMISSION"
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P01 --admission "$P01_ADMISSION"
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P02 --admission "$P02_ADMISSION"
LEARN_ADAPTER_MODE=real node scripts/verify.mjs RELEASE --phase L2 --admission "$L2_RELEASE_ADMISSION"
```

加 `--validate-only` 可在授权窗口内核对前置与套件，成功输出 `ADMISSION_VALIDATED_NOT_RUN`。正式复核接受已在授权窗口内完成的历史运行。成功时输出本次验证目录，内含 Vitest 报告、运行日志、结果和输入摘要。P01 另写 `predecessor.json`，P02 可将其作为 `receipts["L2-P01"].evidence`，并填写文件摘要。

| 任务 | 前置 | stageEvidence 的键 |
| --- | --- | --- |
| L2-I02 | L2-G-F、L2-I01 | course、quality、recovery |
| L2-I02-01／02／03 | 同 I02，各使用对应子任务的准入文件 | 依次为 course、quality、recovery，各一组 |
| L2-P01 | L2-G-I | load、restore |
| L2-P02 | L2-G-I、L2-P01 | course、rehearsal |
| L2-RELEASE | L2-G-F、L2-G-I、L2-G-P | release |

准入 JSON 沿用 `version: 1`、`stage`、`task`、`candidateSha`、`imageDigest`、`environmentDigest`、`configDigest`、`releaseScope` 和 `receipts`。Gate 回执为 PASS，任务前置为 DONE。前置证据内的 id、result、sha 和引用必须一致；I01、G-I 和 P01 证据还须匹配制品、环境及配置摘要。新增两项：

- `stageAuthorization` 引用授权文件。引用格式为 `{"file":"相对路径","sha256":"文件的64位小写十六进制 SHA-256"}`。授权正文包括相同的阶段、任务、SHA、三个摘要及范围，另含 `result: "APPROVED"`、approvedBy、targetId、groups、startsAt、endsAt。I/P 使用 `isolation: "non-production"`，RELEASE 使用 `isolation: "production"`。
- `stageEvidence` 按上表逐组引用目标产生的 JSON。每份含同一组绑定字段、授权的 targetId、group、`mode: "real"`、带时区的 startedAt 与 endedAt，以及 observations。使用每次真实运行的记录；测试中的内存样例仅用于本地校验代码。

生产准入从已签 G-I、G-P 核对同候选整包和六单元摘要。发布手册作为可选操作参考。实际迁移、启动、冒烟和开放结果使用带摘要的原始运行记录。

| 观测组 | 采集与校验 |
| --- | --- |
| course | 第一节游客读 Markdown，第三节对游客和无权账号返回 404、对指定学员返回 200。串联续学、提交、导师反馈、复测、本人导出，以及同一已批准 PDF 的字节核对、换源和撤权。 |
| quality | 从冻结质量集取每例三个独立 run，保留工作坊输出、变量、事实、硬约束和可用性结果以及四组 A/B 输入、模型及参数。资料问答使用现有 verifyQaCase 核对持久化结果、引用位置、派发数和拒绝。 |
| recovery | 对比 Worker 重启前后实例、供应商交易与唯一账本记录的用量、金额、币种，核对未知结果重发次数、引用和委托撤权及晚到响应。 |
| load | 记录预热及采样起止、浏览器和网络。20 个账号分别提供读取与保存时间序列。三批真实请求保留父 ID、派发 ID、账号、受理及执行耗时。cold/page/sync 每样本提供 id、at、ms。由原始样本计算分位并核对复测调度时限。 |
| restore | 记录备份 ID、最后可恢复写入、故障、开始恢复、恢复可用四个时间点。对比恢复基准和恢复后的权限、删除、进度、内容及复测摘要。 |
| rehearsal | 在隔离目标记录实际执行步骤、受限启动冒烟、回退标识与回退后冒烟。 |
| release | 归档生产变更号、受审迁移、实际启动的制品、冒烟、开放顺序和交接。 |

课程角色、原件、发布步骤、证据归档和责任人见[验收修复与执行单](../../../docs/admission/l2-p/first-batch-acceptance-repair.md)。各组字段、单位及样例见[开发验证用例](../tests/online-stage-policy.test.ts)和[实际校验器](../scripts/online-stage-evidence.mjs)。
