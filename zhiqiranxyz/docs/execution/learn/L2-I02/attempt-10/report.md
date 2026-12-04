# L2-I02-03 单行修复及兼容回退复验

候选 `68c1c79e1dbc94f64c6365cd76e07e246e44bfa5` 在原开发 ECS `i-uf6i1vsrq19akrpa10el` 和 `zhiqiranxyztest` 通过。两次实测绑定同一镜像、配置和环境摘要。执行人为 Codex。[本次回执](./receipt.json) · [上次恢复实测](../attempt-09/report.md)

| 验收项 | 实测结果 |
| --- | --- |
| 原值与备份 | 备份并校验冒烟记录 `0b40a641-eb58-4532-adf0-2b6c2e001a31`。备份文件模式为 `0600`，原值 SHA-256 和关联摘要见证据。 |
| 定向修复 | 比对备份原值后仅更新 **1 行**的快照，JSONB 从字符串变为对象。原引擎摘要一致，其他请求字段、运行、步骤和 **2 条账本记录**保持原值。ECS 原生历史读取通过。 |
| 历史兼容 | 原生控制端逐条读取 **66/66**，不可读 **0**。预检事务回滚后原引擎仍可派发。 |
| 实际切换和回退 | 从 `po-01170aaa4bde-c0e3934b3cea` 切到 `po-controlled-b-70f3791b2c1f5af7` 后提交 B，再切回 A。两次事务均有原生审计，两个控制版本各递增 2，最终配置摘要与切换前相同。 |
| 在途队列 | B 请求跨回退保持相同 ID、快照摘要和队列截止，回退核验时仍在队列、零派发。回退后现有 A Worker 处理新 A 请求，临时 B Worker 处理旧 B 请求。两条均成功，历史按各自版本可读。B Worker 已移除。 |
| 服务收尾 | 临时 evaluation 配额回到原留档值，默认配额原值保留。真实收款、模拟支付和 ADP 的最终回读均为 `404`。 |

首次修复的返回值断言使事务回滚，确认原值和账本一致后重试成功。首次引擎控制连接超时，尚未执行 SQL。重连后完成实际切换和回退。[定向修复](./repair-evidence.json) · [兼容回退](./rollback-evidence.json)

本轮新增百炼物理派发 **2 次、310 Token**。新增已知应用账本金额 **¥0.00410**。百炼 qwen4-max 该日税前应付回读 **¥0.00**。重启、旧委托拒绝、引用撤权、真实晚回包和重复凭证复用同摘要实际证据。原始日志、备份及命令的摘要见回执。[用量](./usage-and-cost.json) · [恢复观测](./recovery-observations.json)

在同 SHA 干净检出的 `apps/learn` 重跑正式 runner，退出 `0`，`PASS_I`，**1/1**。L2-I02-03 已完成。L2-G-I 保持 `NOT_RUN`。[runner 原始回执](./native-receipt.json) · [断言分母](./native-vitest.json)

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I02_ADMISSION"
```
