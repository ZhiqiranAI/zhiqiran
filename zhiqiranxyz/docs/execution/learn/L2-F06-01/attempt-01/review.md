# L2-F06-01 首次复测确认

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F06 整包为 `IN_PROGRESS`。L2-F05 整包沿用原受控验收。
- 源码 `ba8cdee9c9a53e1603d439705ec175ef6686a552`。运行 ID 为 `1c7b915c-e04a-4ee0-b9cf-04065fd44524`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F06-01`。类型检查、645 项测试（70 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- L20601-OWNER 覆盖本人反馈 API、同源 CSRF、匿名及越权请求、重复确认、同一确认时间和数据库重开。
- L20601-FINAL 覆盖草稿或导师待评无入口、导师型任务模拟初评不满足、空公开反馈不满足、实际人工结论可确认。
- L20601-STALE 覆盖纠正前的过期修订被拒、纠正后已建计划进入待核对投影、拒绝替代首次计划和课程撤权。
- L20601-UI 覆盖按钮只在可确认状态显示、显式点击才写入、请求绑定展示的反馈修订和成功后的已确认提示。
- 未决范围包括 PostgreSQL 多连接竞争与真实目标库迁移、平行任务和时间修订、调度与恢复。首次确认的重开证据来自本机 PGlite；当前记录没有到期时间、作业或实际复测结果。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 下一可执行任务为 `L2-F06-02`。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
