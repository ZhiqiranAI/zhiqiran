# L2-F12-01 认证规格与资源映射

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F12 整包为 `IN_PROGRESS`，02/03 待执行。
- 源码 `871962f564b9d5e8c041f7b829d5b5d2269d25a9`。运行 ID 为 `4bdf2732-6c14-4c2e-9faf-1933bfa92405`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F12-01`。类型检查、659 项测试（71 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- 规格 SHA-256 为 `e68d962e3c88d8aade97f3fddd1d75c9cc08ab4e9c918309dc7220b0798571a0`。记录七域权重、公开考试事实、25 个稳定考点和面向课程生产的资源 ID 映射。
- L21201-SOURCE / INVALID 验证规格摘要、来源日期、域权重总和、稳定考点、缺失引用和前置环。
- L21201-MAPPING / EXTENSION 验证当前课节、正文、步骤和实践任务的绑定及另一独立合成认证。
- L21201-AUTH 在本机数据库核对课程编辑权限、失效图和空课程的缺项响应。
- 当前资源映射是内容生产契约。正式课程资源、题库审核发布、实际 PostgreSQL/SSO 与教学验证分别留后续 F/I/P。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 下一可执行任务为 `L2-F12-02`。

[腾讯云官方考试指南](https://cloud.tencent.com/document/product/658/137832)（2026-11-03 复核，页面显示 2026-09-10 更新）。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
