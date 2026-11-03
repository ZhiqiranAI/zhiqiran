# L2-F12-03 用途池、蓝图与整包验收

- 任务状态为 `DONE / PASS_F_CONTROLLED`，L2-F12 整包为 `DONE / PASS_F_CONTROLLED`。同一回执覆盖三个子任务的 13 个具名断言。
- 源码 `80c362d2f879a31e0001831695faa06f7a3c97d5`。运行 ID 为 `99daceca-8c67-4556-bece-7d220e727e48`，Node `v24.22.1`。源码清单逐文件对照 Git。工作树含既有文档草稿。
- 命令 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F12`。类型检查、667 项测试（73 文件）、Web/Worker 构建及本地 HTTP 冒烟全部通过。部署检查为静态证据。
- L21203-QUOTAS 验证 240 练习、20 诊断和两套各 60 题的固定清单，覆盖官方知识域权重对应的内部配额、题型和七行业。
- L21203-ISOLATION 验证重复题目 ID、归一化后重复题干、错误修订和跨用途均拒绝。
- L21203-SNAPSHOT 在本机数据库验证题量不足、授权与无答案元数据、普通编辑保留冻结引用、紧急退役暂停蓝图、已下架题目拒绝重新发布。
- 构建后的 43 个浏览器 JS 文件均未发现合成答案标记或私有题库 SQL 表名。
- 360 题为合成契约数据。真实题库、审题和教学效果由 F07/P 交付或验证；真实 PostgreSQL 多连接、目标角色及迁移留待 I，实际作答与纠正留待 F13—F15。
- 当前验收仅限 F。L1-G-F PASS/READY 仅绑定原 `039cd733` 候选，其余八个 Gate 及 RELEASE 为 `NOT_RUN`。没有真实云调用。
- 下一可执行任务为 `L2-F13-01`。

[回执](./receipt.json) · [断言](./assertions.json) · [源码清单](./source-inputs.json) · [原始测试和日志](./raw-results.tar.gz)
