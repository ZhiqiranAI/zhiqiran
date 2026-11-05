# L2-F08-01 修复 L2-GF-001

`L2-F08-01 DONE / PASS_F_CONTROLLED`。受测源码 `57b6d16fbffc3d392723f0e9bc01a920d578876c`，验收 ID `6e98ffe1-b114-4436-b3ec-a588b9336f73`，Node `v24.22.1`。本轮回执绑定 [3158131 的失败 Gate](../../L2-G-F/attempt-01/gate.json)，原失败证据保留。整包仍 `FIX_REQUIRED`，下一项 `L2-F08-03` 复验并冻结新候选。

- SQL046 从成果关联的目标读取权益来源。即使个人实践自身的科目与权益为空，旧 ADP 关联目标也无法创建实践，旧请求重放继续返回 403。探针检查拒绝后无成果和幂等回执。
- 历史成果详情及单条 ZIP 导出返回 403。分页先过滤再取上限，50 条被隔离的历史成果不会挤掉正常成果。账号 JSON 导出仅保留可读成果，复测待办也重检目标来源。重复应用 SQL046 后历史记录仍在原表。
- 普通无课目标通过实际服务端 HTTP 创建、保存、提交、列表、详情和两类导出。三类课节、自学允许清单、导师、旧模考关停及两工具额度保留全量回归。
- 完整命令 `LEARN_ADAPTER_MODE=fixture TOOL_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F08-01`。Learn 703/703（80 文件）、Tool 267/267（19 文件）、www 21/21。类型检查、构建及本机 HTTP/浏览器冒烟通过，真实云调用为 0。
- 受限预跑的原生隔离和文档转换用例失败，失败报告单独保留。允许本机进程隔离和回环服务的完整运行通过同类用例。 [预跑摘要](./preflight.json)
- 围栏以库中可追溯的目标权益关联为依据。正式数据、真实 PostgreSQL 前向迁移、角色与兼容回退仍待 I/P 验证。原候选 `3158131` 的 `L2-G-F` 继续为 `FAIL / BLOCKED`，修复源码的正式 Gate 待冻结后复审。I/P 和发布仍为 `NOT_RUN`。

## 变更文件

- `apps/learn/acceptance/first-batch-handoff.json`
- `apps/learn/db/README.md`
- `apps/learn/db/initialization/046-first-batch-attempt-provenance.sql`
- `apps/learn/docs/first-batch-admission.md`
- `apps/learn/scripts/fixture-bootstrap.mjs`
- `apps/learn/scripts/stage-policy.mjs`
- `apps/learn/scripts/verify.mjs`
- `apps/learn/tests/first-batch.test.ts`
- `apps/learn/tests/platform-fixture.ts`
- 同步文档导航、学习应用开发实施计划、技术方案、阶段复核记录及本目录证据。

[主回执](./receipt.json) · [专项断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始结果与日志](./raw-results.tar.gz)
