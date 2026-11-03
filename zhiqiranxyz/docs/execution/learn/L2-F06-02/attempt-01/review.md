# L2-F06-02 首次复测排期与重排

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F06 整包为 `IN_PROGRESS`。L2-F05 整包沿用原受控验收。
- 源码 `05f76ea170b7cf722898084e5b1edc4ca18b1b1c`。运行 ID 为 `737053a0-5769-4780-afda-49c9c6918319`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F06-02`。类型检查、649 项测试（70 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- L20602-TIME 覆盖个人时区、UTC 落库、未知时区、偏移不符、过去日期、夏令时缺口与重叠、原评价标准及禁止直接照抄原说明。
- L20602-LIFECYCLE 覆盖延期、暂停、恢复、终态取消、过期修订拒绝及最近成功请求安全重试。
- L20602-REPLAN 覆盖导师纠正递增修订、原请求失效、本人 CSRF 和跨用户拒绝、同 ID 确认新场景及时间、数据库重开。
- L20602-UI 覆盖待重排提示、原评价标准及仅在显式提交后发送当前计划与反馈修订。
- 平行任务由学员提供新场景，系统保存原标准和辅助约束；教学上的等价性及保持效果仍待试用。本机 fixture 验证修订冲突，真实 PostgreSQL 迁移和多连接竞争留待 I。到期待办、恢复及实际复测记录由 L2-F06-03 交付。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 下一可执行任务为 `L2-F06-03`。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
