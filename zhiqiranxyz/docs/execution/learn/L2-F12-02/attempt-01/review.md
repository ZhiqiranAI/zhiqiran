# L2-F12-02 题库导入、审核与可见性

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F12 整包为 `IN_PROGRESS`，03 待执行。
- 源码 `709e80ea46dde8c3ff9257c14bc2ec6c3e2e9882`。运行 ID 为 `8f858a1f-2651-4b36-8f29-a017dacb6d15`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F12-02`。类型检查、664 项测试（73 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- L21202-IMPORT 覆盖重复 ID、题干、缺失来源、错误答案和无效考点的行级错误；预检不写入，数据库冲突时整批回滚。
- L21202-REVIEW 覆盖作者自审拒绝、独立技术与教学角色记录、模考附加独立审题、退回和修改后旧审核失效。
- L21202-VISIBILITY 覆盖当前已发布练习题安全投影、模考隔离、撤销审核席位阻断发布、下架、管理详情与跨人拒绝。
- 构建后的 43 个浏览器 JS 文件均未发现合成答案标记或私有题库 SQL 表名。
- L21202-HTTP / UI 覆盖同源 CSRF、跨课程拒绝、无缓存管理详情、学员 HTTP 无答案，以及粘贴表格的行错误。
- 学员作答与解析揭示由 F13/F14 交付，题池蓝图待 F12-03。真实 PostgreSQL 并发、目标角色和迁移待 I，实际题目与双审质量待内容交付及 P。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 下一可执行任务为 `L2-F12-03`。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
