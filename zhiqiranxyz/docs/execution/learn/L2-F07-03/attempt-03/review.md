# ADP 01-01 素材核对与隔离复验

2026-11-24 核对基线为 `d6ccb74`。课节 `adp-fde.lesson.01-01`「AI、机器学习与生成式 AI：概念和关系」仍以大纲 v1.3 的图文课为基线。F07 清单的 40 个课号均能定位到源目录，已纳入 F07 全量库；在对应目录中未找到成片和最终 WebVTT，正式候选挂接待补齐。复查 01-01 的生产卡、图文教程、学员练习及命题记录，四件的 SHA-256 均与 F07-02 清单一致。[逐课清单](../attempt-01/follow-up.md) · [F07 全量清单](../../../../../apps/learn/content/fixtures/adp-fde-course/manifest.json)

| 01-01 核对项 | 现有材料 | 待交及责任角色 |
| --- | --- | --- |
| 试讲 | v0.2 讲稿和台本齐备。15 镜、720 秒预算，7 个停顿，S11 提问后 15 秒留屏。实际计时与观察表为空。 | 主讲与教学负责人完成连续试讲，登记七段实际计时、卡点和复跑结果。 |
| 视频 | 找到录制前样板，未见成片及录音文件。 | 媒体制作负责人交完整可审的 MP4 或 WebM、实测时长、录制日期和文件指纹。正式替换需另有获准版本。 |
| 字幕 | 116 条估时 SRT，末条止于 11:52。 | 媒体制作负责人按实际音轨交最终 UTF-8 WebVTT，提供图文定位，独立审核人核对全轨。 |
| 封面 | 目视核对 `00_课程封面.png`，课号和课名一致，1920×1080。 | 内容及媒体负责人确认三件候选所用封面版本并一并签收。 |
| 素材许可 | v0.2 登记为依据讲稿及虚构售后案例自制的图表、封面和卡片，来源记录无外部图片或客户资料。 | 内容负责人补齐实际使用素材及讲师音视频的许可记录，明确适用受众和用途。成片确定后由素材审核人按最终文件逐项复核。 |
| 独立复核 | 有录制前作者文档复审。T01–T06 的人员、试讲和最终成片审核记录未填写。 | 指定非作者技术与教学复核人，使用与上传编辑不同的审核账号，登记意见、素材指纹及审核结论。 |
| 适用操作 | 生产卡指向 B1-V01 和 B1-V06，两项均待验证。 | 账号、资料与费用负责人先确认获准环境、数据、最小权限和预算。操作负责人随后提供 B1-V01 的资料版本、输入、实际回答与引用、依据及失败记录。 |

已重新核对 v0.2 指纹清单的 **17/17** 项，包括 15 张 PNG、估时 SRT 和分镜台本。样板材料的指纹用于制作交接。正式候选仍需成片、对轴字幕、封面三件及对应的许可与审核记录。[v0.2 录制前审查](</Users/anray/Documents/知其然AI实验室/ADP-FDE认证备考课_01基础课/01-01_AI、机器学习与生成式AI：概念和关系/正式视频样板_v0.2/录制前审查记录_v0.2.md>) · [试讲、审核、挂接及回退表](</Users/anray/Documents/知其然AI实验室/ADP-FDE认证备考课_01基础课/01-01_AI、机器学习与生成式AI：概念和关系/正式视频样板_v0.2/试讲_审核_挂接与回退验收.md>) · [操作来源与待验证清单](</Users/anray/Documents/知其然AI实验室/ADP-FDE认证备考课_01基础课/来源与待验证清单.md>)

## 本地复验

复用 `/manage/courses/adp-fde/study` 和原 F07 夹具。在隔离库中分别使用编辑、独立审核和学员合成账号。两套 WebM、WebVTT、PNG 仅用于功能验证。[F07 编辑器回执](../attempt-02/report.md) · [浏览器脚本](../../../../../apps/learn/scripts/adp-study-video-browser.mjs) · [测评与历史保全用例](../../../../../apps/learn/tests/adp-fde-workflow.test.ts#L327)

在 `apps/learn` 使用 Node v24.22.1 复跑。

```sh
adp_check_id=$(node -p 'require("node:crypto").randomUUID()')
mkdir -p .artifacts/adp-0101-audit
node scripts/run.mjs build &&
LEARN_VERIFICATION_ID="$adp_check_id" node scripts/run.mjs test:adp-media &&
LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 \
  node --import ./scripts/fixture-guard.mjs ./node_modules/vitest/vitest.mjs run \
  --config vitest.config.ts tests/adp-fde-workflow.test.ts tests/first-batch.test.ts \
  --reporter=json --outputFile=".artifacts/adp-0101-audit/$adp_check_id.json"
```

- Learn Web 和 Worker 构建成功。Chromium **3/3** 组通过。两套测试素材各自上传、独立审核，学员播放 A，替换为 B 后旧 A 失效，回退 A 产生新链接。审核人撤回后，新链接也失效，学员继续图文。真实云调用、外网请求和页面错误均为 0。[浏览器回执](./browser.json)
- Vitest **8/8** 通过。其中 F07 3 项覆盖诊断、章节练习、错题、M1/M2、实践及导师关联。媒体变更前后与数据库重开后，比对阅读位置和草稿、章节报告、两套模考报告、补弱及实践证据，原记录一致。用例同时核对未审、自审、越权和旧修订拒绝，以及被撤回的版本不能回挂。[断言报告](./vitest.json)
- 首批范围回归 5 项通过，覆盖获准非 ADP 自学、旧 ADP 授权、直达课程与测评入口、题库写入、报名领取、旧原件下载、Worker 派发和个人导出。首批服务端判权及发布配置未改动。[首批封闭测试](../../../../../apps/learn/tests/first-batch.test.ts#L117) · [首批发布范围](../../../../release/first-batch.md)

浏览器首跑在读取回退版本时遇到本机连接重置。在新库复跑通过。首次定向 Vitest 调用缺少 `LEARN_LOCAL_FIXTURE=1`，F07 夹具拒绝启动，补齐启动标记后 8 项全部通过。两份通过回执使用验证标识 `adp-0101-e8395f5e-7bb0-4d5b-9490-545d65b2134b` 归档，其中浏览器回执内含该标识。

正式素材挂接受 `01-01` 材料缺项阻断。真实 ADP 操作、真实试讲与复核、正式私有存储、正式 I/P/发布均为 `NOT_RUN`。后续挂接可复用本轮记录和测试命令，以最终三件媒体及其 SHA-256、T01–T06 审核表和挂接前的学员记录为输入。真实操作继续按 B1-V01/B1-V06 留证。
