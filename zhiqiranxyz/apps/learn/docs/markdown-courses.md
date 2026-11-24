# 从 Markdown 生成 Learn 课程草稿

以下命令从 `zhiqiranxyz/` 运行。工作区依赖安装后，一条命令可复验生成和导入。

```sh
node apps/learn/scripts/run.mjs test:markdown-course
```

生成可交给管理端的 JSON。

```sh
mkdir -p apps/learn/.artifacts/markdown-course
(
  cd apps/learn &&
  node --import tsx scripts/markdown-course.ts content/fixtures/prompt-basics \
    --tasks content/fixtures/study-media/prerequisites.json \
    > .artifacts/markdown-course/prompt-basics.json
)
```

在 Learn 的 `/manage/courses` 导入 JSON 并保存工作稿。更新已有草稿时，先在该页读取同一课程的工作稿，页面会带上当前 `draftDigest`。脚本将校验错误写入 stderr，并以非零状态退出。

## 母稿约定

- [course.md](../content/fixtures/prompt-basics/course.md) 的 YAML front matter 包含稳定课程 ID、标题、简介所需的元数据、课节顺序和公开清单。正文作为简介。三种模式分别使用 `public`（全部显式列为公开）、`paid`（明确填 `[]`）和 `mixed`（至少一节公开、一节付费）。
- [lessons/](../content/fixtures/prompt-basics/lessons/) 内每个 Markdown 文件用 front matter 声明稳定 ID、课节形式和 Learn 的九项 `unit` 字段。课节、内容块、目录节点和学习步骤的 ID 从显式标识计算。文件名和排序只影响来源记录和目录位置。
- [media/manifest.yml](../content/fixtures/prompt-basics/media/manifest.yml) 声明媒体 ID、MIME、字节数、SHA-256 和视频时长。每节视频配置一个视频、一个字幕和一张封面。本地文件从 `media/` 读取并核对大小和 SHA-256，再校验本地字幕时间范围。已有资产 ID 可省略 `file`，版本元数据随候选交接，Learn 审核阶段再核对实际注册和就绪状态。
- 课节的 `taskId` 从 `--tasks` 提供的已有个人前置图解析。生成的任务图保留已有任务 ID、类型和标准，把入口课节及所需正文块映射到新课程。样课任务为 `study.submit`，源自 [现有本地任务图](../content/fixtures/study-media/prerequisites.json)。候选中的任务图用于后续接入既有任务入口。

生成产物是管理端可直接导入的 Learn `schemaVersion: 1` JSON。`lessons` 和 `nodes` 分别承载学员正文和有序大纲。`markdownSource` 随工作稿保存，包含来源摘要、显式公开节、媒体映射、现有 `lesson-study-v1` 学习清单及可选任务图。候选含完整正文，存放在作者本机或内部存储。样课、视频、字幕和封面均为合成测试内容，视频和配套媒体沿用既有两秒功能测试片段。

## 下一任务的输入

课程 ID 为 `prompt-basics`，大纲约定为 `/courses/prompt-basics`。课程权益对接沿用 Learn 的自学 offering 键 `prompt-basics.online`，对应 `markdownSource.offeringId`。下表是后续任务使用的地址约定。

| 顺序与开放方式     | 稳定课节 ID                      | 单节地址                                                        |
| ------------------ | -------------------------------- | --------------------------------------------------------------- |
| 1 · 公开文章       | `prompt-basics.what-is-a-prompt` | `/courses/prompt-basics/lessons/prompt-basics.what-is-a-prompt` |
| 2 · 付费视频       | `prompt-basics.model-demo`       | `/courses/prompt-basics/lessons/prompt-basics.model-demo`       |
| 3 · 公开视频＋文章 | `prompt-basics.rewrite-a-prompt` | `/courses/prompt-basics/lessons/prompt-basics.rewrite-a-prompt` |

付费节是购课回跳用例。第 3 节保留任务 `study.submit`，输入为 `prompt-basics.rewrite-a-prompt.body`。两节视频各有独立片段与字幕，共用测试封面。公开节依据 ID 清单判定。

## 本地 F 回执

2026-11-24 在本地 Node.js 与 PGlite 中，以 fixture 管理员会话、同源请求及 CSRF 令牌执行。候选 JSON 的 SHA-256 为 `e290c492fb0490f952418bade7352be50b815ff967cb59a93b4b1de743382fe0`。

| 断言                                                                                                       | 结果 |
| ---------------------------------------------------------------------------------------------------------- | ---- |
| 两次独立生成逐字节一致，包含三种课节和已有任务                                                             | PASS |
| 调序并改名后课程、课节、目录、正文块、媒体、学习步骤和任务 ID 保持一致                                     | PASS |
| 错误的公开节、视频、任务引用及素材版本可定位源文件                                                         | PASS |
| 管理 API 导入及带版本重导入成功，旧版本冲突返回 409，匿名读草稿返回 401，发布上下文为 `draft` 且无审核候选 | PASS |

Learn 和 Core 类型检查通过。课程服务、管理界面与线上退役回归合计 21/21 通过。其中 PDF 回归首轮因外层执行沙箱拦截 `/bin/ps` 返回 `DOCUMENT_CONVERSION_BLOCKED`，在保留本地 fixture 守卫和转换沙箱的情况下复跑通过。

匿名与付费判权、单节路由、媒体注册与播放、任务提交、审核和发布切换为 `NOT_RUN`。I、P、正式发布与真实支付均为 `NOT_RUN`。

同一合成课程的发布修订、权限、旧链接与学习链路，见[本地发布验证](./course-release-and-legacy-links.md)。
