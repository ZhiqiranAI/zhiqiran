# L2-F15-01 规则补弱与个人测评复测

- L2-F15-01 为 `DONE / PASS_F_CONTROLLED`。L2-F15 整包为 `IN_PROGRESS`，02/03 为 `NOT_STARTED`。
- 源码 `5bf1cc2558818955b3869342e488b9edb2085038`。运行 ID `75e691ab-a0bf-4a46-8c02-4d26e37ce315`，Node `v24.22.1`。核对 L2-F03、L2-F06、L2-F14 的源码绑定前序回执及本轮九个断言。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F15-01`。类型检查、687 项测试（77 文件）、Web/Worker 构建、本地 HTTP/Chromium 冒烟均通过。部署检查仅为静态证据。
- L21501-PLAN 从持久化模考错答聚合考点，并核对真实课节读取权限、受控文字步骤和已登记视频 1–3 秒定位。验证本人和 CSRF、明确创建备考目标、拒绝、重复请求、时区偏移、暂停、恢复、延期、题量不足及到期边界。用 238 道已见、2 道未见的练习池曝光验证选中 2 道未见题与 3 道已见题，实际完成复测后记录 5 分与 1201 秒间隔，无实践提交。
- L21501-CORRECT 复用已有同课程目标，验证迟到阻断使旧会话停止记录成绩，重启后保持待重排。使用另一份有效模考原地绑定同一计划与目标，拒绝重复建计划和旧修订，取消后到期也不能开始。覆盖账号隔离。
- L21501-UI 验证明确选择目标和时间才可确认，以及个人待办可操作同一计划。回归报告练习池隔离与 F06 真实实践提交、租约、延期围栏和成果对照。
- 扫描 48 个浏览器 JS 文件，未发现合成答案或私有 SQL 对象名。本轮真实云调用为 0。
- 当前来源为有效 M1/M2 报告。测评待办在同一个人入口按持久计划即时投影，首次组卷由本人到期打开触发。成绩治理、影响清单及完整生命周期留 02/03。真实数据库多连接、目标迁移、负载和教学成效仍待 I/P。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 和 RELEASE 为 `NOT_RUN`。
- 下一项 `L2-F15-02`（F）。

## 变更文件

- `apps/learn/db/README.md`
- `apps/learn/db/initialization/041-assessment-remediation.sql`
- `apps/learn/db/initialization/permissions.sql`
- `apps/learn/docs/assessment-remediation.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/smoke.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/src/assessment-remediation-panel.tsx`
- `apps/learn/src/mock-reports.tsx`
- `apps/learn/src/personal-attempts.tsx`
- `apps/learn/src/routeTree.gen.ts`
- `apps/learn/src/routes/api.learner.remediation.tsx`
- `apps/learn/src/server/assessment-remediation.server.ts`
- `apps/learn/src/server/runtime.server.ts`
- `apps/learn/tests/platform-fixture.ts`
- `apps/learn/tests/question-bank.test.ts`
- `apps/learn/tests/ui/assessment-remediation.test.tsx`
- `packages/core/src/courses/assessment-remediation.ts`
- `packages/core/src/courses/reviews.ts`
- 更新文档导航、学习应用开发实施计划、学习应用技术方案及实施计划覆盖与阶段复核记录。
- 验收目录新增报告、回执、断言、源码清单、浏览器构建边界、原始日志压缩包和 SHA-256 清单。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [构建边界](./client-boundary.json) · [原始测试和日志](./raw-results.tar.gz)
