# L2-F13-01 个人诊断与练习会话

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F13 整包为 `IN_PROGRESS`，02/03 待执行。
- 源码 `af47b4370c2b8aa95117278d1006cb6fb4e368bc`。运行 ID 为 `5fac8f82-e560-4588-9ce6-375805aa1b44`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F13-01`。类型检查、671 项测试（74 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- L21301-RESUME 覆盖诊断题序与规则冻结、普通编辑保留旧题、乱序和旧设备拒绝、同请求去重、数据库重开及多选全对判分。
- L21301-MODES 覆盖随机、课节、专项、题量不足、模考拒绝及练习逐题揭示。
- L21301-ACCESS 覆盖真实 API 无缓存、CSRF、同课程不同账号隔离、紧急退役和撤权后旧授权拒绝。
- 构建后的 43 个浏览器 JS 文件均未发现合成答案标记或私有会话 SQL 表名。
- L21301-UI 模拟提交响应丢失，确认前不增加已保存数，重试沿用原请求。
- 验收采用合成蓝图。真实 PostgreSQL 并发、目标环境迁移与会话同步时延留待 I/P，个人报告及错题收藏留待 02/03，完整历史纠正和个人数据生命周期留待 F15。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 下一可执行任务为 `L2-F13-02`。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
