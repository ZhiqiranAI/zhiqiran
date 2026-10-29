# L1-F04-03及包级变更文件

仅修改zhiqiranxyz/，根pnpm-lock.yaml和既有历史验收证据未改。

| 文件 | 状态 |
| --- | --- |
| [zhiqiranxyz/apps/learn/README.md](../../../../../apps/learn/README.md) | 修改 |
| [zhiqiranxyz/apps/learn/db/README.md](../../../../../apps/learn/db/README.md) | 修改 |
| [zhiqiranxyz/apps/learn/db/initialization/008-offline-facts.sql](../../../../../apps/learn/db/initialization/008-offline-facts.sql) | 新增 |
| [zhiqiranxyz/apps/learn/db/initialization/permissions.sql](../../../../../apps/learn/db/initialization/permissions.sql) | 修改 |
| [zhiqiranxyz/apps/learn/deploy/README.md](../../../../../apps/learn/deploy/README.md) | 修改 |
| [zhiqiranxyz/apps/learn/scripts/fixture-bootstrap.mjs](../../../../../apps/learn/scripts/fixture-bootstrap.mjs) | 修改 |
| [zhiqiranxyz/apps/learn/scripts/smoke.mjs](../../../../../apps/learn/scripts/smoke.mjs) | 修改 |
| [zhiqiranxyz/apps/learn/scripts/stage-policy.mjs](../../../../../apps/learn/scripts/stage-policy.mjs) | 修改 |
| [zhiqiranxyz/apps/learn/src/classroom.tsx](../../../../../apps/learn/src/classroom.tsx) | 修改 |
| [zhiqiranxyz/apps/learn/src/routes/learn.classes.$classId.sessions.$sessionId.tsx](../../../../../apps/learn/src/routes/learn.classes.$classId.sessions.$sessionId.tsx) | 修改 |
| [zhiqiranxyz/apps/learn/src/server/classroom.server.ts](../../../../../apps/learn/src/server/classroom.server.ts) | 修改 |
| [zhiqiranxyz/apps/learn/tests/classroom-flow.test.ts](../../../../../apps/learn/tests/classroom-flow.test.ts) | 新增 |
| [zhiqiranxyz/apps/learn/tests/platform-fixture.ts](../../../../../apps/learn/tests/platform-fixture.ts) | 修改 |
| [zhiqiranxyz/apps/learn/tests/runner.test.ts](../../../../../apps/learn/tests/runner.test.ts) | 修改 |
| [zhiqiranxyz/apps/learn/tests/ui/classroom-flow.test.tsx](../../../../../apps/learn/tests/ui/classroom-flow.test.tsx) | 新增 |
| [zhiqiranxyz/apps/learn/tests/ui/classroom.test.tsx](../../../../../apps/learn/tests/ui/classroom.test.tsx) | 修改 |
| [zhiqiranxyz/docs/README.md](../../../../README.md) | 修改 |
| [zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md](../../../../ZhiqiranXYZ学习应用开发实施计划.md) | 修改 |
| [zhiqiranxyz/docs/ZhiqiranXYZ学习应用技术方案.md](../../../../ZhiqiranXYZ学习应用技术方案.md) | 修改 |
| [zhiqiranxyz/docs/ZhiqiranXYZ实施计划覆盖与阶段复核记录.md](../../../../ZhiqiranXYZ实施计划覆盖与阶段复核记录.md) | 修改 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/changes.md](changes.md) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/final-local-review.json](final-local-review.json) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/fingerprints.md](fingerprints.md) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/handoffs.md](handoffs.md) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/meta-checks.json](meta-checks.json) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/preliminary/ui-selector-receipt.json](preliminary/ui-selector-receipt.json) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/preliminary/ui-selector.log](preliminary/ui-selector.log) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/review.md](review.md) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/build.log](runner/build.log) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/check.log](runner/check.log) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/http.log](runner/http.log) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/receipt.json](runner/receipt.json) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/test.log](runner/test.log) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/vitest.json](runner/vitest.json) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/www-vitest.json](runner/www-vitest.json) | 新增 |
| [zhiqiranxyz/docs/execution/learn/L1-F04-03/attempt-01/runner/www.log](runner/www.log) | 新增 |
| [zhiqiranxyz/packages/core/src/courses/classroom.ts](../../../../../packages/core/src/courses/classroom.ts) | 修改 |

代码覆盖独立线下事实SQL/受限入口/补记表单、原位刷新与失权清除；测试覆盖双角色/两班/新实例/重复/撤销/补记及目录重开、实际HTTP，文档同步F04整包DONE和后续移交。
