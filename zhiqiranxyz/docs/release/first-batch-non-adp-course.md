# 首批非 ADP 样板课核对

2026-11-24（Asia/Shanghai）核对基线为 `b398a65`。首批范围要求使用获准的非 ADP 自学条目，并签收内容、导师、许可和试点受众。本次核对 Learn 课程源目录、WWW 公开课程目录、首批 fixture 清单及冻结候选 `cfec82f`。`formalContent` 和 `formalAudience` 均为 0，权限标记为 `FIXTURE_ONLY`。正式课程接入状态为 **BLOCKED，待提交并签收真实材料**。[首批发布范围](./first-batch.md) · [首批清单](../../apps/learn/content/fixtures/first-batch.json) · [同 SHA F Gate](../execution/learn/L2-G-F/attempt-08/gate.json)

选择《提示词基础》作为拟报审方向和本地样板。WWW 的《资料核对合成样课》《项目计划合成样课》为独立公开试看，暂无经确认的正课映射。私有 FDE 原件与学员版材料按后续批次登记。[WWW 公开目录](../../apps/www/src/core/courses/public-catalog.json) · [FDE 原件来源登记](../../apps/learn/content/private/fde-samples/manifest.json)

## 母稿、课节和素材实查

课程母稿 `prompt-basics/course.md` 标记 `contentStatus: synthetic`，以 `prompt-basics.online` 作为测试权益键。母稿顺序为文章、视频、混合，初版公开清单为第 1、3 节。发布修订演练将第 3 节改为付费，仅第 1 节公开。两个版本的访问规则均有本地回执。[课程母稿](../../apps/learn/content/fixtures/prompt-basics/course.md) · [修订回执说明](../../apps/learn/docs/course-release-and-legacy-links.md)

| 课节 | 实际引用的本地素材 | 初版访问 |
| --- | --- | --- |
| 第 1 节「什么是提示词」 `prompt-basics.what-is-a-prompt` | Markdown 正文内的合成提示词示例。无图片、字幕和视频引用。 [课节母稿](../../apps/learn/content/fixtures/prompt-basics/lessons/what-is-a-prompt.md) | 公开 |
| 第 2 节「用同一组输入比较输出」 `prompt-basics.model-demo` | `segment-1.webm`（2000 ms）、`caption-1.vtt`、共享 `poster.png`。 [课节母稿](../../apps/learn/content/fixtures/prompt-basics/lessons/model-demo.md) | 付费测试 |
| 第 3 节「改写一条提示词」 `prompt-basics.rewrite-a-prompt` | Markdown 核对说明、`segment-2.webm`（2000 ms）、`caption-2.vtt`、共享 `poster.png`。正文引导学员保存同一份输入及两版输出。 [课节母稿](../../apps/learn/content/fixtures/prompt-basics/lessons/rewrite-a-prompt.md) | 公开 |

五个媒体文件的字节数和 SHA-256 与清单一致，并与 `study-media` 的对应合成素材逐字节相同。独立下载另走原件审批。样课母稿未挂独立下载，发布修订专项为第 3 节登记 `prompt-basics.original`，使用 `file-review/source.pdf`（16,301 字节，SHA-256 `7768077dceff9d2fce7d06139388720894764728082bda296a74a24791e98e02`），通过本地审批复用、已购 GET/HEAD/Range 与未购拒绝验证。[媒体清单](../../apps/learn/content/fixtures/prompt-basics/media/manifest.yml) · [原件字节清单](../../apps/learn/content/fixtures/file-review/objects.json) · [发布修订专项](../../apps/learn/tests/course-release.test.ts)

## 首接课节与任务

先接第 3 节「改写一条提示词」和 `study.submit`「提交核对记录」。课节永久地址为 `/courses/prompt-basics/lessons/prompt-basics.rewrite-a-prompt`。样课母稿已声明任务关联，能同时核对文章、媒体和本人提交。生成器将既有任务映射到第 3 节，要求输入 `prompt-basics.rewrite-a-prompt.body`，无其他任务前置。验收记录本人提交及其可追溯材料，任务结果为 `submitted`。正式教学另需导师确认其反馈与复测要求。[任务来源](../../apps/learn/content/fixtures/study-media/prerequisites.json) · [草稿生成及导入](../../apps/learn/docs/markdown-courses.md)

本次复跑已验证三节候选可生成、可导入本地管理草稿，第 3 节任务可走实际提交入口。课程修订专项中的导师反馈和复测另用测试任务 `study.mentor`，其账户与演练记录只覆盖本地验证。首接的正式课程 ID、课节 ID 与任务版本待课程负责人确认。[同 SHA 断言登记](../execution/learn/L2-G-F/attempt-08/course-assertions.json)

## 正式接入缺项与提供方

| 核对项 | 当前状态 | 所需提供方及交接内容 |
| --- | --- | --- |
| 拟开课程与母稿 | 待确认拟开课程，本次核对的非 ADP 母稿为合成样课 | 课程负责人确定首批课程、稳定课程与课节 ID。作者交付首接节和任务的定稿、版本、来源与审核记录，并列明后续课节。 |
| 三种课节的实际素材 | 本地文章、两段短视频、字幕和封面已核对。正式版本待提供 | 作者交付文章及引用示例。视频制作与字幕负责人交付两种视频课所用成片、字幕、封面和实际使用的截图或其他素材。每份登记来源、使用课节、版本、文件摘要和时长（如适用）。 |
| 使用许可 | 已有记录为 `FIXTURE_ONLY`。正式许可待提交及审核 | 权利人或授权负责人提供逐项许可证据，标明允许的试看、受限试点、商业播放、改编与字幕用途，以及下载用途和有效期（如适用）。 |
| 免费范围 | 本地初版第 1、3 节公开，修订版第 1 节公开。正式清单待签收 | 课程负责人及内容运营给出按课节 ID 的公开清单、版本和发布审核记录。已设 WWW 对应关系时同时登记映射依据。 |
| 拟售价格 | 测试销售为 CNY 19.90。正式价格待签收 | 产品或销售负责人提供实际售卖范围、金额、币种和生效版本。首发收款关闭按发布清单执行。 [测试价来源](../../apps/learn/scripts/online-course-fixture.ts) |
| 导师与评价 | 本地专项使用 `teacher`，正式导师尚未登记 | 教学负责人指派实际导师和备份联系人，提供任务范围、可服务时段、反馈标准以及适用复测安排。 |
| 正式受众 | `formalAudience` 为空。已有账号为测试账号 | 试点负责人提供获准的受众、课程权益和授权期限。正式 I/P 按批准的目标登记受控账号及试点日期，实际受众名单经受控渠道交接。 |
| 独立审批原件 | 本地 PDF 有测试审批。正式附件、下载用途和审批均待确认 | 附件所有人提供需下载的原始文件、字节摘要和分发许可，课程负责人确认适用课节、受众及是否必需，原件审核人登记单独审批回执。无原件的课节由课程负责人确认。 |

先用签收的首节和一个任务导入正式工作稿，逐项关联素材版本、使用许可、课节访问规则及所需原件审批。内容、安全和教学审核通过后，在对应获准阶段核对本人取流、任务提交与反馈，再逐节扩充并登记各课节证据。技术开发继续使用原三节 fixture。正式 I、P 与上线均为 `NOT_RUN`。

## 本次复跑

从 `zhiqiranxyz/` 执行。

```sh
node apps/learn/scripts/run.mjs test:markdown-course
node apps/learn/scripts/run.mjs test:course-release
```

Markdown 生成与管理草稿导入 4/4 通过，课程发布修订与任务组合专项 1/1 通过。导出的本地草稿 JSON SHA-256 为 `e290c492fb0490f952418bade7352be50b815ff967cb59a93b4b1de743382fe0`，与既有回执一致。复用的本地输入为原母稿、媒体清单和 `study.submit` 任务图，正式下一步输入见上表。
