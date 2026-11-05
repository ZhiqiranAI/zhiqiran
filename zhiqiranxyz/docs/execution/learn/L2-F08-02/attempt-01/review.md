# L2-F08-02 首批双班、双模式及跨应用回归

- `L2-F08-02 DONE / PASS_F_CONTROLLED`。整包 `IN_PROGRESS`，03 待执行。源码 `09d38739967138761356e6080a01de44abf2100e`，验证 ID `34a26afb-6b1f-41f9-b446-eb796efe2670`，Node `v24.22.1`。源码输入逐项与提交核对，首批范围摘要与 L2-F08-01 回执一致。
- 命令 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F08-02`。Learn 701 项/80 文件、Tool 267 项/19 文件、www 21 项通过。类型检查、构建及本机 HTTP/Chromium 冒烟通过。真实云调用为 0。
- L20802-JOURNEY 在同一组持久化夹具用两个学员各自的线下班与无班自学权益，调用 Learn 与 Tool 服务端 HTTP 处理器。验证未发放、本班、跨班、跨本人及线下提交不会满足线上前置。第二名学员可独立提交自学作答，并用自己的文本运行问答。
- 两工具真实本机共享账本拒绝跨工具并发和超额请求。固定首版及人工修订、导师委托、反馈、本人确认、持久待办、时钟推进、重复交付拒绝、复测入比较视图及本人导出贯通。相关复测断言补充旧租约及模式隔离。
- L20802-RECOVERY 验证撤销并重加受众、显式重新授予权益、删除并恢复目标、恢复隔离与持久数据库重开。新权限可产生新问答，旧问答引用及导师委托保持失效。跨应用身份撤销与成果原件保留由独立断言覆盖。
- ADP FDE 仍关闭。关停回归验证匿名、普通学员、课程编辑、旧权益及数据库重开后的课程、题库/蓝图、模考/报告、下载/导出和后台结算。已保存答案及成绩保留。
- 独立回环 Chromium 跑通 Learn 资料来源至 Tool 问答 Worker，5 项检查和 2 次模拟提供方调用。提示词 A/B 在 3 个本机进程阶段中模拟一次强制中断，核对重开后的保存结果、状态、额度和费用，只有 3 次回环模拟提供方调用。
- 业务主链路用进程内 HTTP 处理器和合成数据，浏览器及重启证据分别出具。恢复结论限本机夹具。正式内容、受众与许可、真实 PostgreSQL 前向迁移、并发及兼容回退、实际联调和发布仍待后续阶段。L2-G-F 及其余未验 Gate 和发布为 `NOT_RUN`，L1-G-F 保留原 `039cd733` 候选结论。
- 下一项 `L2-F08-03`（F），冻结同候选、完整断言与 I/P 移交清单。

## 变更文件

- `apps/learn/db/README.md`
- `apps/learn/db/initialization/045-first-batch-revocation.sql`
- `apps/learn/docs/first-batch-admission.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/tests/platform-fixture.ts`
- `apps/learn/tests/tool-evidence.test.ts`
- 同步文档导航、学习应用开发实施计划、学习应用技术方案、覆盖与阶段复核记录，以及本目录证据。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [跨应用浏览器](./cross-app-browser.json) · [提示词重启](./prompt-comparison-process.json) · [客户端边界](./client-boundary.json) · [原始测试和日志](./raw-results.tar.gz)
