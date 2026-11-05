# L2-F08-01 首批自学、导师反馈、工具额度与 ADP 隔离

- `L2-F08-01 DONE / PASS_F_CONTROLLED`，L2-F08 整包 `IN_PROGRESS`，02/03 待执行。
- 源码 `9ff85d97dd64ece11d918ecea30d1eb02f2f3f6b`，验证 ID `7acc261c-0eec-49a5-9535-4727383419e3`，Node `v24.22.1`。首批范围摘要及全部源码清单与提交核对。
- 命令 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F08-01`。learn 699 项/80 文件，tool 267 项/19 文件，www 21 项，类型检查、构建及本机 HTTP/Chromium 冒烟通过。部署检查为静态证据。真实云调用为 0。
- 前两次全量运行分别在旧夹具结构检查及旧迁移回放检查失败。修复后用新源码完整重跑，前次结果独立保留在 [前次回执摘要](./prior-runs.json)。
- L20801-SELF 使用登记了来源摘要的合成内容与受众，贯通本人权益、三类课节、导师队列与最终可见反馈、本人确认复测。验证无名单账号及内容摘要变化拒绝，运营按个人起点与复测分母汇总。
- L20801-CLOSED 通过同源服务端入口验证匿名、旧权益和课程编辑的边界，覆盖课程、认证、题库/蓝图、模考、补弱和下载。ADP 本人导出无受限记录，资料问答来源代数重检拒绝旧权益。
- L20801-OLD-MOCK 验证关停后已有模考不能复盘、已到期卷不由 Worker 结算，原成绩和作答状态保留。L20801-ROLES 验证运行身份不能访问审批表或调用前置函数，恢复需重新登记。
- L20801-TOOL-ORDER 验证提示词先于资料问答发布，失败操作无审计成功记录。共享额度回归覆盖同类并发、频率、成功及派发额度与费用保留。两个工具仍有独立入口。
- 正式自学内容、受众及权利证明待核对。真实 PostgreSQL 的前向迁移、权限、并发与兼容回退留 I/P。旧客户端仍须通过 SQL044，兼容回退须保留数据库围栏。历史首次学习无回填。L2-G-F 与其余待验 Gate 及 RELEASE 为 `NOT_RUN`，L1-G-F 保留原 `039cd733` 候选结论。
- 下一项 `L2-F08-02`（F），执行首批双身份、双模式、跨应用完整受控回归。

## 变更文件

- `apps/learn/content/fixtures/first-batch.json`
- `apps/learn/db/README.md`
- `apps/learn/db/initialization/017-self-entitlements.sql`
- `apps/learn/db/initialization/018-study-media.sql`
- `apps/learn/db/initialization/019-personal-prerequisites.sql`
- `apps/learn/db/initialization/020-personal-goal-plans.sql`
- `apps/learn/db/initialization/021-account-continuation.sql`
- `apps/learn/db/initialization/022-continuation-recovery.sql`
- `apps/learn/db/initialization/024-evidence-reviews.sql`
- `apps/learn/db/initialization/025-attempt-transitions.sql`
- `apps/learn/db/initialization/044-first-batch.sql`
- `apps/learn/db/initialization/permissions.sql`
- `apps/learn/docs/first-batch-admission.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/fixture-schema.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/src/operations-panel.tsx`
- `apps/learn/src/server/operations.server.ts`
- `apps/learn/tests/first-batch.test.ts`
- `apps/learn/tests/platform-fixture.ts`
- `apps/learn/tests/question-bank.test.ts`
- `apps/tool/src/server/management.server.ts`
- `apps/tool/tests/control.test.ts`
- 同步文档导航、开发实施计划、学习应用技术方案、覆盖与阶段复核记录，以及本目录证据。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [客户端边界](./client-boundary.json) · [原始测试和日志](./raw-results.tar.gz)
