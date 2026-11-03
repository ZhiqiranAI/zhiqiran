# L2-F14-01 固定模考试卷

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F14 整包为 `IN_PROGRESS`，02/03 待执行。
- 源码 `e78b93e1738293ca42e54fb510483bbd4e0a1953`。运行 ID 为 `d31e7cf1-2560-48ba-bb00-1f881961a33f`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F14-01`。类型检查、675 项测试（74 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- L21401-SNAPSHOT 验证两卷固定修订、各 60 题和 100 分、40 单选与 20 多选、七域配额及行业覆盖、已见题、重复请求、普通编辑及紧急退役。进行中仅返回题面。
- L21401-ACCESS 验证 89 分 59 秒拒绝、恰好 90 分钟允许、截止后隐藏题面，以及本机事务中撤权先提交时拒绝开考。
- 构建后的 43 个浏览器 JS 文件未发现合成答案标记或模考私有 SQL 对象名。
- 验收使用合成蓝图。真实 PostgreSQL 多连接竞态及目标迁移待 I，真实题库和测评效果待 F07/P，作答和交卷待 02。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 下一可执行任务为 `L2-F14-02`。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
