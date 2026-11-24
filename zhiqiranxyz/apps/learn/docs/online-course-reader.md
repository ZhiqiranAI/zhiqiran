# Learn 课程大纲与单节阅读

课程大纲使用 `/courses/{courseId}`，单节使用 `/courses/{courseId}/lessons/{lessonId}`。课程排序和公开清单读取正式发布的当前快照。大纲只返回标题、简介和可展示的课节元数据，单节的正文和媒体映射只查询请求的课节。

[SQL 050](../db/initialization/050-online-course-reader.sql)核对当前发布、已批准的候选、offering 和仍有效的课节绑定。公开节允许匿名读取。付费节使用该 offering 的有效本人自学授权，再检查已有教学前置和必需输入。草稿返回 404，已撤下返回 410，均使用通用提示。新入口和旧的已登录正文、媒体、原件及任务入口共享当前发布边界。原件和任务继续调用原有审批和本人授权接口。

视频、字幕及封面使用同源的课节媒体 URL。每次授权重新读取当前版本，同时匹配已发布的素材摘要、课节学习清单和当前播放绑定。媒体支持 GET、HEAD、Range。页面、加载数据和媒体响应禁止共享缓存。目录及上、下一节导航使用原生链接，悬停时不会请求其他节。

## 本地复跑

从 `zhiqiranxyz/` 执行。专项使用 PGlite 与受控账号，以真实 Web DB 角色的权限调用 SQL。浏览器验证还需要工作区本地的 Playwright Chromium。

```sh
node apps/learn/scripts/run.mjs test:online-reader
node apps/learn/scripts/run.mjs build
node apps/learn/scripts/run.mjs test:online-reader:browser
```

手动体验使用 `LEARN_MARKDOWN_READER=1 node apps/learn/scripts/run.mjs dev`，访问本机 `/courses/prompt-basics`。该模式使用单独的本地数据库，以任务 1 的合成母稿构造正式状态夹具，并额外构造全公开、全付费、草稿和撤下场景。登录“本地学习账号”能验证已有权益和前置状态，“另一合成账号”用于未开通场景。

下一任务沿用 `prompt-basics`、自学 offering `prompt-basics.online` 和支付回跳 `/courses/prompt-basics/lessons/prompt-basics.model-demo`。第 3 节的个人任务仍为 `study.submit`。使用样课做端到端购买与播放测试时，需先为该账号完成受控任务结果或使用不带个人前置的发布样本。

2026-11-24 本地 F 专项与相关回归通过，共 8 个测试文件、80 项。Web 与 Worker 构建及类型检查通过。Chromium 验证了锁定 HTML、客户端加载和预取，以及原节登录回跳、匿名实播和各发布状态。SQL 在本地从 049 前向安装，并用 Web 运行角色复验。正式审核切换、真实 SSO 和对象存储、原生 PostgreSQL 目标验证、I、P 与正式发布均为 `NOT_RUN`。
