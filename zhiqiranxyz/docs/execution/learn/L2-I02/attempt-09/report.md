# L2-I02-03 真实 Worker 恢复与兼容回退

同 SHA `68c1c79e1dbc94f64c6365cd76e07e246e44bfa5`，开发 ECS `i-uf6i1vsrq19akrpa10el`，RDS 数据库 `zhiqiranxyztest`。执行为 Codex，授权及四项前置均已核验。实测开始前后回读部署摘要，Docker 挂载列表排序经核对可还原到已封存配置。[正式回执](./receipt.json)

| 项目 | 结果 |
| --- | --- |
| 引用撤权和旧委托 | 已完成问答的引用从 `200` 变为 `403`。新签发委托注销前 `200`，注销后 65 毫秒内 `403`，早于委托自然过期。 |
| 中断和重启 | 常驻 QA Worker 从 PID 1398905 重启到 1521870。真实模型完整回包暂缓交付，旧租约过期后任务为 `uncertain / LEASE_EXPIRED_WITH_PROVIDER`，一次物理派发，零自动重发。 |
| 晚回包与账本 | 撤权后释放实际回包，应用保留计量且不展示结果。原任务引用返回 `404`。同一凭证重复对账两次，供应商记录仍为一条。共计 255 Token，账本 ¥0.00371，保留席位与预留释放，成功计数为 0。 |
| 恢复 | 还原学员权益及原有效期。重启后新 QA 请求成功，引用返回 `200`。临时 evaluation 配额归还至原留档最小值。 |
| 兼容回退 | 兼容预检读取 66 条历史，1 条不可读，原生控制端返回 `BLOCKED_UNREADABLE_HISTORY`。该部署冒烟记录 `0b40a641-eb58-4532-adf0-2b6c2e001a31` 的快照在 JSONB 中是字符串。只读解码一层后历史读取通过，并匹配当前引擎摘要。预检事务已回滚，常驻引擎和两个策略版本保持原值且可派发。实际切换和回退均为 `NOT_RUN`。 |
| 收款和 ADP | 正式收款、模拟支付和 ADP 的三项探测均为 `404`。 |

准备阶段两次因 ECS Python/Compose 版本差异退出。随后默认配额尝试返回 `409`，均未派发。本轮复用 evaluation 执行实际目标用例。迟到回包已对账，首次证据打包遗漏可选文件，随后从同一任务回收原件。撤权脚本首次将 JSON null 当成有结果，修正判定后对同一任务完成撤权及恢复。首次兼容预检在无提交事务中返回 `57014`。[原始记录索引](./receipt.json) · [Worker 与撤权](./worker-recovery.json) · [回退记录](./rollback-evidence.json)

活动范围内共 3 次物理模型派发。3 次从账本可读出完整 Token 明细，共 687 Token。已知账本计量合计 ¥0.00975，百炼该模型当日发票税前应付回读为 ¥0.00。[用量及账本](./usage-and-cost.json) · [百炼账单](./bailian-billing-proof.json)

从同 SHA 的干净检出执行正式 runner，退出 `0`，`PASS_I`，断言 1/1。整项状态 `BLOCKED`。正式发布制品回退、`L2-G-I` 为 `NOT_RUN`。下一次复核条件是 Tool 与数据库维护方确认旧冒烟写入来源、审定兼容读取或定向前向修复，并在保留历史和账本的条件下使预检全量可读，再实测切换、回退及待处理请求。[断言分母](./native-vitest.json) · [runner 原始回执](./native-receipt.json)

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-03 --admission "$I02_ADMISSION"
```
