# L2-F14-03 模考报告与 L2-F14 整包验收

- L2-F14-03 及 L2-F14 整包状态为 `DONE / PASS_F_CONTROLLED`。累计 20 包、60 个子任务 DONE。
- 源码 `0123ac6a1e4b905508a6e4e6400f59d4c3dcc4dc`。运行 ID `ce86274c-79d5-44a5-809d-c910f3da8445`，Node `v24.22.1`。继承 02 受控回执并回归 01/02/03 全部 11 个任务断言。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F14`。类型检查、684 项测试（76 文件）、Web/Worker 构建、本地 HTTP/Chromium 冒烟均通过。新增报告页面和本人 API 使用构建产物访问。部署检查仅为静态证据。
- L21403-SCORE 使用真实持久化作答验证全对 100、全错 0、单选和多选分值、空答、漏选、多选、域与题型配额、21 秒手动交卷和 5400 秒到期交卷。普通编辑后仍按冻结修订复盘，同卷复做独立标记。
- L21403-SCOPE 验证账号隔离、自然到期和撤权后仅保留有效摘要、再次激活课程也不恢复已阻断试卷的复盘、中止/待核对/失效时拒绝解析、迟到标记重检及账号停用拒读。
- L21403-REVIEW 验证真实模考错题的同考点练习只抽取练习池、重复请求只生成一个会话、F13 练习和题目收藏拒绝模考来源，以及合法课节收藏双向可见。L21403-UI 验证摘要单独加载、复盘触发、复习和收藏导航、焦点恢复时遮蔽失权解析。
- 浏览器构建 47 个 JS 文件通过合成答案与私有 SQL 对象名扫描。真实云调用为 0。
- 旧 SDK 链接指向已不存在的临时目录。通过仓库内忽略的本地目录从 npm 缓存离线恢复固定依赖，平台模块源码逐字节比对共享工作区，未修改共享工作区。 [离线工具链记录](./toolchain.json)
- 历史入口显示最近 100 条记录。课节收藏复用 F13，模考题仅在原报告复盘。真实 PostgreSQL 多连接、目标环境迁移、20 人负载及真实教学分别待 I/P。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。
- 下一项 `L2-F15-01`（F）。

## 变更文件

- `apps/learn/db/README.md`
- `apps/learn/db/initialization/040-mock-reports.sql`
- `apps/learn/db/initialization/permissions.sql`
- `apps/learn/docs/mock-snapshots.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/smoke.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/src/course-reader.tsx`
- `apps/learn/src/mock-reports.tsx`
- `apps/learn/src/mock-snapshot-panel.tsx`
- `apps/learn/src/practice-session-panel.tsx`
- `apps/learn/src/routeTree.gen.ts`
- `apps/learn/src/routes/api.learner.assessments.tsx`
- `apps/learn/src/routes/learn.assessments.$attemptId.report.tsx`
- `apps/learn/src/routes/learn.assessments.index.tsx`
- `apps/learn/src/routes/learn.courses.$subjectId.tsx`
- `apps/learn/src/self-courses.tsx`
- `apps/learn/src/server/mock-report.server.ts`
- `apps/learn/src/server/runtime.server.ts`
- `apps/learn/tests/platform-fixture.ts`
- `apps/learn/tests/question-bank.test.ts`
- `apps/learn/tests/ui/mock-report.test.tsx`
- 状态同步更新文档导航、学习应用开发实施计划、学习应用技术方案、实施计划覆盖与阶段复核记录。
- 本验收目录新增报告、回执、断言、源码清单、浏览器构建边界、离线工具链记录、原始测试日志和 SHA-256 清单。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [浏览器构建边界](./client-boundary.json) · [原始测试和日志](./raw-results.tar.gz)
