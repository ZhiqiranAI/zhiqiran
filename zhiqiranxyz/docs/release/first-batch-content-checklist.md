# 首批 L2 测试素材、账号与公开内容清单

2026-12-04 的首批内容范围与生产开关见[初始冻结清单](./first-batch-553f618.json)。当前候选 `5e90486` 的变更、覆盖和签收见[L2-G-F 回执](../execution/learn/L2-G-F/attempt-11/report.md)。下文保留原素材与账号核对的覆盖范围。

2026-11-25（Asia/Shanghai）。核对源码 `9b1afc5946592681492201656ee962fa2f549305`。首批 fixture 的 `formalContent=0`、`formalAudience=0`，用途为 `FIXTURE_ONLY`。**当前可点名的目标环境获准测试课、原件及账号为 0，正式 Learn 公开课程为 0。** WWW 有两条目录内已有公开审批记录的独立合成试看，正课和下载分别见下表。真实目标检查与生产开放 `NOT_RUN`。[首批 fixture](../../apps/learn/content/fixtures/first-batch.json) · [首批发布范围](./first-batch.md) · [非 ADP 样课原记录](./first-batch-non-adp-course.md)

## 隔离 I/P 测试资产登记

| 可提报的素材或角色 | 已有证据与状态 | 责任方及批准前待办 |
| --- | --- | --- |
| 《提示词基础》课节 1 `prompt-basics.what-is-a-prompt` | 合成文章，测试初版和修订版均可供游客阅读。隔离用途待批准，目标 `NOT_RUN`。[文章](../../apps/learn/content/fixtures/prompt-basics/lessons/what-is-a-prompt.md) | 课程运营登记本次测试用内容版本、课节 ID、目标、用途和有效期。 |
| 课节 2 `prompt-basics.model-demo` | 现有合成样课用于验证未购锁定与获权访问。隔离用途待批准，目标 `NOT_RUN`。[母稿](../../apps/learn/content/fixtures/prompt-basics/lessons/model-demo.md) · [媒体清单](../../apps/learn/content/fixtures/prompt-basics/media/manifest.yml) | 课程运营确认本轮许可和可见范围。视频接入阿里云流媒体另行安排。 |
| 课节 3 `prompt-basics.rewrite-a-prompt` | 合成文章加视频。初版公开，受控修订后付费锁定。关联 `study.submit`，本地角色场景另用 `study.mentor` 验证反馈与复测。隔离用途待批准，目标 `NOT_RUN`。[课节](../../apps/learn/content/fixtures/prompt-basics/lessons/rewrite-a-prompt.md) · [修订与学习证据](../../apps/learn/docs/course-release-and-legacy-links.md) | 课程运营锁定用于测试的初版/修订版、任务及访问规则，导师测试账号按分配范围授权。 |
| 合成 PDF `prompt-basics.original` | 本地合成 `file-review/source.pdf`，16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`。本地有独立审批、获权 GET/HEAD/Range 与未购拒绝证据。目标安装、许可和测试 `NOT_RUN`。[对象清单](../../apps/learn/content/fixtures/file-review/objects.json) · [本地课程专项](../../apps/learn/tests/course-release.test.ts) | 原件审核人与 OSS 负责人批准测试用途，登记对象及摘要、访问期和受众，绑定目标 `assetId/bindingId/enrollmentId` 与学员，I01/I02 验证取流、跨账号拒绝、换源和撤销。 |
| 学员、未购/注销账号、导师 | 本地课节专项使用 `fixture-other`（学员）、`fixture-learner`（未购）和 `teacher`（导师），游客通过匿名访问。本地身份仅有 fixture 证据。正式草案的两个专用身份为空，目标角色授权 `BLOCKED`。[角色用例](../../apps/learn/tests/course-release.test.ts) · [I01 目标草案](../admission/l2-i01/i01-target-draft.json) | SSO 与课程运维交付两个专用测试身份、可撤销的指定测试会话引用、导师账号或角色和任务范围。已获权学员与未获同一原件权益的账号分别签收。P01 另登记 20 个负载账号，P02 用获准角色账号演练。 |
| 两工具固定评测集 | 工作坊 20 例和 4 组 A/B，资料问答 20 例。已有固定数据集，真实模型、数据使用及预算授权待绑定，目标 `NOT_RUN`。[工作坊](../../apps/tool/quality/README.md) · [资料问答](../../apps/tool/acceptance/document-qa-quality.md) | Tool 与预算负责人签收数据用途、模型/模板版本、适用角色和费用上限。I02 归档实际原始运行、评分、用量和费用。 |

本轮在 `apps/learn` 使用 Node 读取媒体清单的文件名及摘要并用 `createHash("sha256")` 核对 5/5 个素材文件。用 Python `read_bytes()` 与 `hashlib.sha256` 核对 1/1 份合成 PDF，与追踪字节及已有登记一致。课节、角色和真实目标权限的结论来自上表范围内的仓库证据。

## 正式公开条目与关闭状态

| 项目 | 已有许可或登记 | 首发状态、责任方及下一步 |
| --- | --- | --- |
| WWW《资料核对合成样课》独立试看 | `sample-inquiry-welcome` 为 `approved_public`，本地目录记录 `F0301-SYNTHETIC-PUBLIC-SELF-REVIEW-20261029`。[公开目录](../../packages/core/src/courses/public-catalog.json) | 纳入 WWW 已审批独立试看核对。课程正文和新 Learn 映射关闭。内容运营及 WWW 负责人在首发目标复核内容修订与公开状态。 |
| WWW《项目计划合成样课》独立试看 | `sample-planning-welcome` 为 `approved_public`，本地目录记录同一审批引用。[公开目录](../../packages/core/src/courses/public-catalog.json) | 纳入 WWW 已审批独立试看核对。课程正文和新 Learn 映射关闭。若未来映射，先确认稳定课节 ID、审定引用和目标 Origin。 |
| 《提示词基础》与其他非 ADP Learn 正式课程 | 合成三节样课可供申请隔离验证。正式母稿、媒体许可、可公开课节和正式受众未登记。[正式接入缺项](./first-batch-non-adp-course.md#正式接入缺项与提供方) | **关闭。** 内容负责人按实际开放条目提供母稿、素材指纹与许可、目标版本、免费课节与受众，适用时安排辅导服务。平台可先开放已就绪功能。 |
| 独立原件下载 | 有本地合成 PDF 审批试验。首批正式原件及受众空。[原件审批与下载](./first-batch.md#首批线上准入) | **关闭未获许可条目。** 权利人和审批人逐件签收下载用途、独立审批、目标对象指纹、受众权益及期限。已获准条目随目标实测并逐项开放。 |
| 提示词工作坊、资料问答 | 首批功能清单列两项工具，本轮缺真实 I/P/RELEASE 发布回执。[发布顺序](./first-batch.md#首批线上准入) | 生产开放 `NOT_RUN`。发布负责人在 GO 及冒烟后先启用工作坊，再启用资料问答，按批准用户范围登记。 |
| ADP、收款与 L3 教练 | ADP 排后续批次，两个渠道获批后联调，L3 后续。[ADP 批次](./adp-opening-readiness.md) · [渠道启用](./first-batch.md#平台首发与上线后的收款启用) | 首发 ADP 保持服务端封闭，收款关闭、模拟 API 禁用，L3 教练排后续。发布负责人现场核对首批实际开关。 |

以上 WWW 记录仅能核对仓库审批和内容版本。目标侧的状态、角色和受众需由发布方在正式清单及冒烟回执中登记。使用 SQL 或对象命令所需的动作与时窗见[目标和授权清单](../admission/l2-i01/first-batch-target-checklist.md)。
