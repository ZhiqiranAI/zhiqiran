# L2-F15-03 认证反馈与运营及 L2-F15 整包验收

- L2-F15-03 与 L2-F15 整包均为 `DONE / PASS_F_CONTROLLED`。整包含 01、02、03，共 11 项具名断言，核对五份前序回执。
- 源码 `a1195ead253fd051ed1a8a365c4b26adcabb69da`，运行 ID `1c24bbb5-0cbe-4076-b495-3d6e866171fe`，Node `v24.22.1`。源码清单逐文件核对该提交。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F15`。类型检查、695 项测试（79 文件）、Web/Worker 构建、本地 HTTP/Chromium 冒烟均通过。构建部署检查为静态证据。
- L21503-FLOW 在同一个合成课程和账号下完成 20 题诊断、课节和步骤阅读、练习、错题筛选、复练、收藏、模考和报告。由基线模考生成补弱清单，本人确认后复测，5 题全部来自 240 题练习池，随后复做。AI 教练关闭。合成题库含两个 60 题试卷。
- 同一流程验证答案未开放时禁止反馈、CSRF、跨账号隔离、反馈重复和审核修订冲突、失权后的重新认领。独立纠错使已交卷报告失效、在途卷中止，保留原分并使补弱计划待重排。另一条反馈以复核未发现问题关闭。已纠错报告仍可查本人反馈状态，管理默认列表、收藏和个人导出均省略受限作答和解析。账号擦除清理反馈及个人运营事件。
- L21503-METRICS 在本地模拟分类输入，区分测试、学员与未分类记录，按首次完成诊断的起点分组并给出明确分子分母。旧会话只有后续事件时不混入分母。模考和实践分别使用自身证据。
- L21503-UI 用组件测试验证本人开放题号选择、默认队列的正文遮蔽、详情认领与关闭、题目撤权后查询本人状态。Chromium 运行既有平台冒烟。扫描 49 个浏览器 JS 文件，未发现合成答案、私有反馈/审核文本或受限 SQL 标记。
- 真实云调用为 0。真实 40 节/40 篇/360 题、教学观察和实践成果留 F07/F08 与 I/P；真实 PostgreSQL 并发、目标迁移与恢复留 I/P。运营队列最多 100 条，SQL043 从安装后采集，早于反馈的恢复点依赖业务备份保存反馈正文及关闭状态。SQL042 纠错围栏按现有恢复契约处理。
- L1-G-F PASS/READY 只绑定原 `039cd733` 候选。L2-G-F 和其余 Gate、RELEASE 均为 `NOT_RUN`。
- 下一项 `L2-F07-01`（F），按内容准入接收样板素材、来源、许可与双审记录。

## 变更文件

- `apps/learn/db/README.md`
- `apps/learn/db/initialization/043-certification-operations.sql`
- `apps/learn/db/initialization/permissions.sql`
- `apps/learn/docs/certification-operations.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/src/certification-feedback.tsx`
- `apps/learn/src/mock-reports.tsx`
- `apps/learn/src/practice-session-panel.tsx`
- `apps/learn/src/question-bank-manager.tsx`
- `apps/learn/src/server/certification-operations.server.ts`
- `apps/learn/src/server/mock-report.server.ts`
- `apps/learn/src/server/practice-session.server.ts`
- `apps/learn/src/server/runtime.server.ts`
- `apps/learn/tests/platform-fixture.ts`
- `apps/learn/tests/question-bank.test.ts`
- `apps/learn/tests/ui/certification-feedback.test.tsx`
- `packages/core/src/courses/certification-operations.ts`
- 文档导航、学习应用开发实施计划、学习应用技术方案及实施计划覆盖与阶段复核记录。
- 本目录内报告、回执、断言、源码清单、客户端边界、原始测试日志和 SHA-256 清单。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [构建边界](./client-boundary.json) · [原始测试和日志](./raw-results.tar.gz)
