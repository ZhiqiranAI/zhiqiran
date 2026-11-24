# 非 ADP 样课发布修订与旧链接

本次使用《提示词基础》的三节 Markdown 合成样课。课程权益键为 `prompt-basics.online`，大纲为 `/courses/prompt-basics`。第 3 节的永久地址是 `/courses/prompt-basics/lessons/prompt-basics.rewrite-a-prompt`。

## 发布与学习回执

| 检查 | 本地结果 |
| --- | --- |
| 编辑、预览和审核 | 将 Markdown 候选导入管理 API，使用草稿摘要提交修订。审核者打开固定候选，分别登记内容、安全、教学、视频和原件审核。初次发布前匿名直达返回 404，本地合成候选在真实运行模式被拒绝。 |
| 第 3 节从公开改付费 | 初版三种身份均可读、可播及取字幕。正式修订在同一事务切换正文、公开清单、媒体映射与任务图。原 URL 对游客和已登录未购返回锁定，对已购返回新正文。页面和媒体使用 `private, no-store`。旧版本的封面、字幕与视频链接均拒绝，新版本按当前身份返回。 |
| 发布失败 | 候选声明的字幕摘要与登记素材不符，发布返回 409。上一版摘要、正文、字幕、原件授权和续学记录仍有效。 |
| 已购续学与练习 | 原节保存 650 ms 及正文定位后，另一会话读回记录。保留原 `study.submit`，在测试副本中另接现有的 `study.rule`、`study.mentor` 及原依赖关系。提交、规则核对、导师反馈、受控时间到期复测、复测反馈及本人 ZIP 导出均通过。导师内部备注留在导师侧。 |
| 原件审批 | 第 3 节复用原发布登记的独立 PDF 下载审批。候选回执显示原下载审批复用，已购 GET、HEAD、Range 可取，未购直达被拒绝。 |
| Learn 老链接 | 旧整课地址进入大纲，当前节点及可解析锚点进入单节。被移除的节点回到含提示的大纲。正文锚点经登录回跳保留，课节权限随当前发布规则执行。 |

## WWW 试看映射待核对

有经审定的课节对应关系时，在公开目录给对应的试看登记 `learnLesson`，包含 `courseId`、`lessonId` 和映射审核引用，再配置已确认的 HTTPS `VITE_LEARN_PUBLIC_ORIGIN`。旧试看地址向 Learn 发出可重新验证的 302，课节正文和媒体由 Learn 按当前权限交付。

| 旧地址 | 当前证据 | 待核对 |
| --- | --- | --- |
| `/previews/sample-inquiry-welcome` | 《资料核对合成样课》的独立公开说明 | 内容负责人确认是否存在同内容及许可范围一致的 Learn 课节，并提供稳定 ID 和审核引用。 |
| `/previews/sample-planning-welcome` | 《项目计划合成样课》的独立公开说明 | 内容负责人确认是否存在同内容及许可范围一致的 Learn 课节，并提供稳定 ID 和审核引用。 |

两篇均未登记课节对应关系，继续提供原来获准公开的独立说明。WWW 测试以单独的合成映射验证跳转地址和配置校验。

## 复跑与下一任务输入

从 `zhiqiranxyz/` 执行以下命令。专项输出 `receipt.json`，内含初版与修订版数据库路径、三个候选摘要、本人订单和四次尝试的标识，并在同目录保存 `personal-evidence.zip`。

```sh
node apps/learn/scripts/run.mjs test:course-release
node apps/learn/scripts/run.mjs check
node apps/learn/scripts/run.mjs build
LEARN_RELEASE_RECEIPT='<上述输出的 receipt.json 绝对路径>' node apps/learn/scripts/run.mjs test:course-release:browser
```

浏览器命令启动两个版本的同一门课，输出 `browser-evidence.json`。已购测试账号为 `fixture-other`，已登录未购为 `fixture-learner`。从交接文件的 `database` 读取修订版，可用 `LEARN_TEST_CHECKOUT=1 LEARN_FIXTURE_DIRECTORY='<database>' node apps/learn/scripts/run.mjs start` 复用。

2026-11-24 本地组合专项 1 项、Learn 相关回归 139 项、WWW 目录与映射 3 项通过。Learn 和 WWW 类型检查及构建通过。课程修订专项、模拟支付补偿与单课节阅读共三条 Chromium 演练通过。

## 真实拟售内容状态

当前首批清单的 `formalContent`、`formalAudience` 为空。合成教材、视频、字幕、独立 PDF、受控导师和复测时钟只用于本次本地验证。

| 项目 | 状态 |
| --- | --- |
| 实际课程、母稿、原始视频、字幕及独立原件 | 待内容负责人提供拟售版本及实际使用清单。 |
| 使用许可、试看与付费范围、售价和试点受众 | 待权利人和课程负责人确认，未登记正式审核。 |
| 导师与正式授课 | 待指派实际导师、服务范围及有效时段。正式教学和实际间隔复测为 `NOT_RUN`。 |
| 阶段证据 | 当前为 F 本地样课。真实缓存分发、真实 I、P、正式发布及商户验证均为 `NOT_RUN`。 |
