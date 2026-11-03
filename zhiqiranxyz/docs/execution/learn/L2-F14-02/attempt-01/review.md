# L2-F14-02 模考作答、交卷与判分

- 任务状态为 `DONE / PASS_F_CONTROLLED`。L2-F14 整包为 `IN_PROGRESS`，01/02 已完成，03 待执行。
- 源码 `eda73d50e4b0c961aca397a261176e996c6b9e05`。运行 ID 为 `955a68be-e8a4-4ae4-b0b9-4026ef883dd0`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树保留既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F14-02`。类型检查、680 项测试（75 文件）、Web/Worker 构建及本地 HTTP/Chromium 冒烟通过。部署检查为静态证据。
- 初次运行遇源码更新，runner 以 `SOURCE_CHANGED_DURING_RUN` 拒绝绑定。保留原回执，最终证据来自修正提交的独立运行。 [初次回执](./superseded-receipt.json)
- L21402-SAVE 验证 CSRF、本人隔离、末次请求重试、过时版本冲突、选项校验、未登录拒读，以及数据库重开后恢复答案和原截止。
- L21402-SUBMIT 验证不同分值、漏选零分、确认版本、重复交卷，以及数据库重开后手动、超时和后台交卷只固化一次。自然权益到期恰好等于截止时仍固化，到期改答被拒绝。
- L21402-ORDER 验证提前撤权中止、恢复后另开、账号停用同刻优先，以及中央身份事件在到期之后送达时先持有、再按可信生效时间恢复。迟到的同刻紧急阻断纠正已交卷有效性，保留原答案、原分数与三个时间。
- L21402-HOLD 验证未知事件持有和时间补录、试卷/题目修订紧急标记先于后台处理时立即阻断，以及 Web、Worker、身份角色的模考权限隔离。
- L21402-UI 验证保存响应丢失后的显式同请求重试、页面重开恢复，以及交卷后仅显示总分。继续回归 L21401-SNAPSHOT 和 L21401-ACCESS。
- 扫描 43 个浏览器 JS 文件，未发现合成答案、题面标记或私有 SQL 对象名。fixture 回执的真实云调用为 0。
- 浏览器只记最近一次试卷 ID。同一事务路径的顺序以 PGlite 受控复现，真实 PostgreSQL 多连接、锁等待与提交边界、Worker 时限和已验证外部事件接入留 I/P。历史报告与复盘留 03。
- L1-G-F PASS/READY 仅适用于原 `039cd733` 候选。其余八个 Gate 和 RELEASE 为 `NOT_RUN`。
- 下一可执行任务为 `L2-F14-03`。

## 变更文件

- `apps/learn/db/README.md`
- `apps/learn/db/initialization/039-mock-delivery.sql`
- `apps/learn/db/initialization/permissions.sql`
- `apps/learn/docs/mock-snapshots.md`
- `apps/learn/operations-runbook.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/src/mock-snapshot-panel.tsx`
- `apps/learn/src/server/mock-delivery-worker.server.ts`
- `apps/learn/src/server/mock-snapshot.server.ts`
- `apps/learn/src/server/operations.server.ts`
- `apps/learn/src/server/package-worker-entry.ts`
- `apps/learn/src/server/runtime.server.ts`
- `apps/learn/tests/platform-fixture.ts`
- `apps/learn/tests/question-bank.test.ts`
- `apps/learn/tests/ui/mock-delivery.test.tsx`
- 文档状态同步更新 `docs/README.md`、`docs/ZhiqiranXYZ学习应用开发实施计划.md`、`docs/ZhiqiranXYZ学习应用技术方案.md` 与 `docs/ZhiqiranXYZ实施计划覆盖与阶段复核记录.md`。
- 验收目录新增本报告、回执、初次回执、断言、源码清单、浏览器构建边界、原始日志压缩包和 SHA-256 清单。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [浏览器构建边界](./client-boundary.json) · [原始测试和日志](./raw-results.tar.gz)
