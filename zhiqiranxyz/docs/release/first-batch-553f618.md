# 首批线上 L2 候选冻结回执

后续完整功能验收发现 BFCache 恢复时短暂出现旧付费正文。修复后采用候选 `5e904861de4bd8c4c7a5cb76c0167ad01f16bea8`，同 SHA L2-G-F 已签收。下文保留步骤 1 的冻结记录。[新候选验收回执](../execution/learn/L2-G-F/attempt-11/report.md)

2026-12-04（北京时间）。拟发布候选为 `553f618a373ea52319d43f62c319ffca7f64a451`。本轮完成范围冻结和本地专项复验，生产结论为 **`NO-GO`**。冻结清单记录内容、关闭项和候选输入的 SHA-256。[冻结清单](./first-batch-553f618.json)

## 本地与远端 main

实施前，本地 `main`、本地跟踪引用 `origin/main` 与 `git ls-remote --exit-code origin refs/heads/main` 回读的 GitHub 主线均为 `553f618a373ea52319d43f62c319ffca7f64a451`。拟发布候选之后的主线新增提交为 0。回执提交以该 SHA 为父提交，实际取证仍须检出已冻结的候选 SHA。

## 相对 `c43ff1d` 的差异

比较基准为候选祖先 `c43ff1d97ba02f24f52d8e7064064fceb45e69f0`。两个提交的净差异为 223 个文件，含 5 个工作流、1 个应用验收脚本、191 个执行归档文件、25 个其他文档目录文件及根目录 `AGENTS.md`。

| 类别 | 净差异 | 对拟发布候选的影响 |
| --- | --- | --- |
| 运行代码、构建及依赖 | Learn、Tool、WWW、API、共享包、运行单元定义、构建配置和锁文件的净差异为 0。 | `c43ff1d` 的逐请求鉴权、只读课节正文路径及收费、ADP 围栏继续适用。历史运行回执保留原 SHA 和目标。 |
| SQL | 全仓 `*.sql` 的净差异为 0。Learn 源迁移止于 SQL057，另有权限文件。 | 实际环境仍须回读既有库、schema、迁移及 ACL。按获准子集应用适用文件，回退须保留首批、退役和试用隔离围栏。 |
| 验收脚本 | `course-release-browser.mjs` 启用 Chromium 历史缓存机制的测试条件，新增付费正文、切换未获权账号、浏览器后退及 `pageshow` 观察。其余活动 app 验收脚本、断言注册及交付入口相同。归档新增 B Worker 离线打包/校验脚本和历史证据查询工具。 | 新浏览器覆盖随 `553f618` 取证。归档脚本用于还原原轮次或读取证据。 |
| 工作流 | 新增 `i01-03-private-oci.yml`、`i01-private-oci-147c675.yml`、`i01-private-oci-b0e5a05.yml`、`i02-01-private-oci.yml`、`zhiqiranxyz-f08-mirror-repair.yml`。分别绑定专用分支及历史候选 `806971b`、`147c675`、`b0e5a05`、`68c1c79`、`22239a2`。 | 这五项的触发范围为各自专用分支。`553f618` 的六单元制品、中央 Auth 兼容性与运行摘要待登记。 |
| 内容清单 | Learn 夹具、原件指纹、WWW 公开目录、内容断言与交接 JSON 的净差异为 0。发布与准入文档登记视频后置、Markdown／PDF 范围及阿里云基础服务人工签收。 | 首批功能范围已冻结。逐条生产内容许可及受众清单保持空集，历史测试授权随原目标和时窗。 |

## 冻结范围及生产开关

| 范围 | 冻结口径 |
| --- | --- |
| 非 ADP Markdown | 开放资格限获准的 Markdown 正文。正式 Learn 课节和受众各 0。两条 WWW 独立试看 `sample-inquiry-welcome`、`sample-planning-welcome` 有既有公开审批，仅核对其独立内容，Learn 正课映射为空。 |
| 独立原件 | 只纳入有独立下载审批的 PDF。登记适用课节、对象及版本、SHA-256、审批、受众权益和期限。正式生产原件 0。合成 `prompt-basics.original` 的审批只覆盖夹具或获准的历史隔离目标。 |
| 个人学习 | 冻结个人权益、课节前置、续学、实践提交、分配导师反馈、成果、复测及迁移、本人导出和撤权。正式开放按获准课节和受众，旧课堂及旧线下交付继续受服务端限制。 |
| 两项独立工具 | 提示词工作坊 `prompt-optimizer` 先启用，资料问答实验台 `document-qa` 随后启用。各自按角色及获准受众开放，沿用共享用量及费用账本。 |
| 真实收款 | **关闭**。支付宝、微信支付的生产商户通道均保持关闭，未获权付费课节保持锁定。商户分别获批后另行联调。 |
| 模拟支付 API | **生产禁用**。候选的运行入口只在显式夹具收款模式注册模拟确认，并以服务端模式约束模拟运营入口。目标仍需核对接口拒绝及模拟权益无法创建。 |
| ADP | **服务端关闭**。核对目录、直达、授予及领取、题库和试卷写入、测评、报告、执行、原件、导出与旧委托路径。平台实发后再按获准内容分批开放。 |
| 后续 | 视频与阿里云流媒体接入、DOCX 预览、L3 学习教练排入后续批次。 |

收款、模拟支付和 ADP 是本候选的生产要求，生产实测状态为 `NOT_RUN`。[内容和授权登记](./first-batch-content-checklist.md) · [服务端收款模式](../../apps/learn/src/server/runtime.server.ts) · [ADP 与首批准入围栏](../../apps/learn/docs/first-batch-admission.md)

## 可引用的历史证据

| 证据 | 可引用结果与范围 |
| --- | --- |
| `c43ff1d` 同 SHA G-F 与获准的开发翻页专项 | G-F 941 项、24 条命令通过。私有回环获权翻页 220/220，P95 135.0 ms，4 次超过 200 ms，最大 421.7 ms；带 `private, no-store` 与 `Vary: Cookie`，越权 HTML/API 8/8 返回 404，模型派发、重试与费用均为 0。I01 仅取得 `ADMISSION_VALIDATED_NOT_RUN`，正式 I/P 待验。[专项与证据索引](../execution/learn/L2-P01/markdown-latency-c43ff1d-20261203/report.md) |
| `b0e5a05` 开发 G-F、I01 及 PDF | F08 936/936、24/24 命令，正式 I01 7/7。获权 PDF GET/HEAD/Range 为 200/200/206，撤权后均为 403，隔离会话注销成功。其 B Worker 修复仅离线 12/12，I02-03 正式 `NOT_RUN`、G-I `BLOCKED`。[I01](../execution/learn/L2-I01/attempt-16/report.md) · [I02-03 离线](../execution/learn/L2-I02/attempt-18/report.md) |
| `68c1c79`、`147c675` 的开发 G-I | 可引用各自的开发目标签收。`147c675` 的课程为 Markdown／PDF `PASS_SCOPED` 10/10，工作坊 57/60、变量和硬约束 60/60、A/B 4 组，资料问答可答 29/30、应拒 30/30。`68c1c79` 的开发末态实测收款、模拟支付及 ADP 为 404。相关制品、费用、样本及失败保留原绑定。[68c1c79](../execution/learn/L2-G-I/attempt-01/report.md) · [147c675](../execution/learn/L2-G-I/attempt-02/report.md) |
| 历史 P01、P02 及上线准备 | `147c675` 的 P01 有准入和部分恢复准备，正式 0/2、整体 `BLOCKED`。`b0e5a05` 私有双节 40/40 读取是样本准备，正式 P01 `NOT_RUN`。`001a9023` 的 P02 手册、十项冒烟和回退合同可作为演练输入，正式 0/2。历史生产判定保留 `NO-GO`。[P01](../execution/learn/L2-P01/attempt-06/report.md) · [双节样本](../execution/learn/L2-P01/attempt-08/report.md) · [P02](../execution/learn/L2-P02/readiness-001a9023-20261202/report.md) · [历史生产判定](../execution/learn/L2-RELEASE/attempt-01/go-no-go.md) |

历史回执保留候选、制品、配置、角色、环境和原始分母。路径迁移后的原件可以按旧路径及摘要在本机归档中取回。[历史归档说明](../execution/learn/maintenance/20261204-historical-checkouts/README.md)

## 本轮验证与待验项

本轮从 `553f618` 本地运行。Learn 构建退出 0。夹具专项 26/26，含课程修订及私有试用 4/4、Markdown 4/4、课节阅读 4/4、订单及真实模式围栏 9/9、首批与 ADP 围栏 5/5。课程修订组合夹具包含既有合成视频断言，视频目标验收维持后置。本轮目标部署、SQL 写入及真实模型派发均为 0。

浏览器首轮在受限运行环境报 `Learn not ready`。改用获准的本机回环后，Chromium 回执为 `PASS_COURSE_RELEASE_BROWSER_FIXTURE`。换成未获权账号后通过历史返回付费课节，`pageshow.persisted=false`、事件时及加载后均未显示受限正文，实际 BFCache 恢复路径为 `NOT_RUN`。本机原始回执相对仓库根目录为 `zhiqiranxyz/apps/learn/.artifacts/course-release-Wbuo1s/browser-evidence.json`，SHA-256 `6d71f5aa16f68a64113167296feb97d0101871c14590af4abddd814df0ce2265`，发布夹具 `receipt.json` 摘要为 `3a88f8414154ccd2dc0dce56a84014372369be4f6b87dfc094914501fb1d1c24`。

| 待验项 | 本候选状态与取证要求 |
| --- | --- |
| 阿里云基础服务 | **PASS（人工验收）**，来源为「用户人工签收」。后续各阶段直接引用。[签收记录](../admission/aliyun-foundation-acceptance.md) |
| F08／G-F | `NOT_RUN`。从干净的 `553f618` 取完整 F08 和同 SHA Gate，覆盖四应用与共享包，并保留浏览器后退结果及 BFCache 实际恢复观察。 |
| I01 | `NOT_RUN`。冻结六单元 `linux/amd64` 制品、中央 Auth 依赖、目标配置、应用运行角色和环境摘要。按新授权完成准入，核对应用 HTTPS/SSO、退役围栏、兼容 SQL、原件独立审批、取流及撤权。 |
| I02／G-I | I02-01/02/03 `NOT_RUN`，G-I `BLOCKED`。核对课程角色、付费锁定、模拟 API 与 ADP 实际拒绝。按获准模型、数据和费用窗口复验两工具质量、账本、故障恢复及在途回退，再签 G-I。 |
| P01 | `NOT_RUN`。同 SHA G-I 后跑正式组合负载和恢复。20 个学习会话，三批 15 个工具父请求、正常 18 次派发，重试逐笔记录。采集冷启动、至少 200 次有效翻页、跨设备同步、复测调度及实际 RPO≤24 小时、RTO≤4 小时。 |
| P02／G-P | P02 `NOT_RUN`，G-P `BLOCKED`。按获准角色和真实交付路径完成个人学习链路、前向 SQL、停切、兼容回退、原件权限与双工具冒烟、告警和值守签收。 |
| 正式条目／L2-RELEASE | 正式条目与受众待逐项批准。发布及生产冒烟 `NOT_RUN`。同 SHA G-F、G-I、G-P 齐备后，另行核对生产授权窗口、不可变制品、SQL 计划、备份、值守及三项生产关闭要求。 |

应用阶段继续按冻结候选核对实际运行 SHA、制品、配置、权限和业务链路。真实部署、派发、重试与费用使用各阶段的批准及实际账本。[候选交接项目](../../apps/learn/acceptance/first-batch-handoff.json) · [首批正式前置](./first-batch.md#首批线上准入)
