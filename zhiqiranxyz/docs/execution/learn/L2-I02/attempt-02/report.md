# L2-I02-03 Worker 重启后的在途请求回归

2026-11-18（北京时间），在 `50feee5209cbcafa3badd68f04149a87de1eb1b2` 上补跑 1 项组合场景，结果为 **`PASS_I02_LOCAL_REGRESSION`**。沿用同 SHA Gate、I01 开发回执和 I02 前次回执。 [L2-G-F](../../L2-G-F/attempt-07/gate.json) · [I01 开发回执](../../L2-G-F/attempt-07/development/receipt.json) · [I02 前次回执](../attempt-01/receipt.json) · [本轮回执](./receipt.json)

本地资料问答传输替身发出 `sent` 后暂停响应。此时请求为 `running`，本地共享账本已有 1 条派发意图，结果待确认。撤销课程来源授权并推进测试时钟至旧租约过期，在同一个 PGlite 数据库上重建 Worker 和持久层实例。

| 验收点 | 实测结果 |
| --- | --- |
| 在途请求不重发 | 重启 Worker 扫描后旧请求为 `uncertain`，Worker 返回 `IDLE`。旧请求始终只有 1 次物理派发。 |
| 晚到响应与可见性 | 释放晚到的完整响应后，旧 Worker 重新核对并拒绝来源。旧请求仍为 `uncertain`，成果字段和内容摘要继续为空，引用接口返回 404。 |
| 共享账本幂等 | 将同一晚到凭证重复对账 2 次，旧请求账本行不变。替身凭证费用 7 只入账一次，旧请求成功额度扣记为 0。两条请求合计 10 条账本记录，10 个凭证键均唯一。 |
| 正常新请求 | 重启 Worker 派发新请求 1 次并成功完成，引用接口返回 200，成功额度扣记 1 次。 |

用例由候选的 `apps/tool/tests/document-qa.test.ts` 和本轮附加断言构成。仅选择 `L2I0203-RESTART` 执行，随后移除临时测试副本。重启使用本地实例重建模拟。真实进程重启、RDS 专项、真实供应商及账单、真实联调和 L2-G-I 均为 `NOT_RUN`。 [附加断言](./worker-probe.ts) · [测试报告](./vitest.json) · [运行日志](./run.log)
