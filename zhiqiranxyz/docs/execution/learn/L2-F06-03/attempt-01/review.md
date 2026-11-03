# L2-F06-03 持久待办与 L2-F06 整包

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F06 整包为 `DONE / PASS_F_CONTROLLED`。同一回执覆盖 01/02/03 的13个具名断言。
- 源码 `2cb860eaa9105f38e7a1c8599a3da29ae7f69eae`。运行 ID 为 `af597e43-9ac8-4fca-8ac3-b1051ff997d6`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F06`。类型检查、654 项测试（70 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- L20603-LEASE 假时钟覆盖到期前拒领、到期领取、PGlite 重开、旧租约失效、重领、重复投递拒绝、本人待办和跨人隔离。
- L20603-RECOVERY 假时钟覆盖旧积压跳过、近期有效计划领取、导师纠正、逾期不改判和隔离恢复后待重排。
- L20603-REVOKE 覆盖延期和撤权阻止旧租约投递，重新启用授权后旧排期不复活。
- L20603-EVIDENCE 覆盖实际草稿拒绝、正常提交、复测和迁移关联、同请求重放、越权及撤权过滤。
- L20603-UI 覆盖实际成果、文本差异、缺失提示、可见反馈和条件不同时的并列展示。
- Worker 用 60 秒租约及 24 小时补发窗口，绑定计划修订。真实 PostgreSQL 并发、目标迁移、独立灾备环境和 5/10 分钟服务时限留待 I/P；平行任务按学员声明关联，教学等价性与真实间隔留待试用。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 现行认证扩展计划下一可执行任务为 `L2-F12-01`。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
