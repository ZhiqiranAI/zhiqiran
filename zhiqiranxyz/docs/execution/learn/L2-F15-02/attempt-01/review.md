# L2-F15-02 题目纠错、影响清单与生命周期重检

- L2-F15-02 为 `DONE / PASS_F_CONTROLLED`。L2-F15 整包为 `IN_PROGRESS`，01/02 完成，03 待执行。
- 源码 `5106d724c4f79370d1fdcd3b5956510f3c4b6adf`。运行 ID `bcaadc7f-2423-421a-9379-9d7349346d74`，Node `v24.22.1`。前序回执及本轮九项任务断言均经核对。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F15-02`。类型检查、692 项测试（78 文件）、Web/Worker 构建、本地 HTTP/Chromium 冒烟均通过。部署检查为静态证据。
- L21502-CORRECTION 验证普通修订保留在途快照，只有具备授权的独立复核人可以确认纠错，重复请求不新增记录。影响清单省略答卷、成绩和学员身份。紧急下架中止在途卷，已到期卷按原截止固化并追加失效，保留原答案和分数。受影响蓝图暂停，替换修订经双审、独立审题和蓝图校验后可重新开卷。
- L21502-LIFECYCLE 验证本人导出隔离、自然到期、目标和账号删除及恢复。恢复后旧复测及题目复盘权限不复活，擦除清理测评和个人练习记录。
- L21502-RECOVERY 用实际 PGlite 数据目录备份还原纠错前的数据库，重复重放归档中的精确退役修订与纠错，验证账号确认和新授权均不会复活旧题或旧成绩资格。
- L21502-PRACTICE 验证练习修订被退役时补弱计划待重排，旧复测不能继续，未受影响的模考仍有效。新计划修订仅选取当前可用的练习题。
- L21502-UI 验证在确认前展示影响，明确填写复核理由后执行。前序回归覆盖模考时间顺序、权限边界、蓝图冻结及补弱重排。
- 扫描 48 个浏览器 JS 文件，未发现合成答案、私有原因或 SQL 对象标记。真实云调用为 0。
- 影响明细每类最多 100 条。归档保存原因及复核人摘要，早于纠错的恢复点依赖业务备份保留原文。真实 PostgreSQL 并发、独立安全归档恢复、目标迁移及容量留 I/P。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 和 RELEASE 为 `NOT_RUN`。
- 下一项 `L2-F15-03`（F）。

## 变更文件

- `apps/learn/db/README.md`
- `apps/learn/db/initialization/042-question-corrections.sql`
- `apps/learn/db/initialization/permissions.sql`
- `apps/learn/docs/mock-snapshots.md`
- `apps/learn/docs/question-corrections.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/operations-smoke.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/src/question-bank-manager.tsx`
- `apps/learn/src/server/operations.server.ts`
- `apps/learn/src/server/question-bank.server.ts`
- `apps/learn/src/server/runtime.server.ts`
- `apps/learn/tests/platform-fixture.ts`
- `apps/learn/tests/question-bank.test.ts`
- `apps/learn/tests/ui/question-corrections.test.tsx`
- `packages/core/src/courses/question-blueprint.ts`
- 更新文档导航、学习应用开发实施计划、学习应用技术方案及实施计划覆盖与阶段复核记录。
- 验收目录新增报告、回执、断言、源码清单、浏览器构建边界、原始测试日志和 SHA-256 清单。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [构建边界](./client-boundary.json) · [原始测试和日志](./raw-results.tar.gz)
