# L2-I02-02 百炼真实质量评测

`68c1c79e1dbc94f64c6365cd76e07e246e44bfa5`，开发 ECS `i-uf6i1vsrq19akrpa10el` 与 `zhiqiranxyztest`。执行人为 Codex。私有课程来源接入后重新绑定配置摘要 `ed55f34b897202c1fdc8241208c819912d91329c60300cb233d5023b01ace835`。镜像摘要与环境摘要保持前次目标绑定。新增判据实测前，I01 7/7、I02-01 1/1 已在当前配置重新跑通。[同 SHA G-F](../../L2-I01/attempt-14/same-sha-g-f.json) · [I01](../../L2-I01/attempt-14/report.md) · [I02-01](../attempt-07/report.md)

| 项目 | 实际结果 |
| --- | --- |
| 提示词工作坊 | 60/60 可用，变量、事实和硬约束均保留。`coding-05/1` 首次 JSON 无效，按原适配器规则做了一次结构修复。原输出与修复均保留。 |
| 同条件 A/B | 4/4 对，共 8 次真实回答。两组研究题的改写更贴合结构，两组写作题仍出现原输入未证实的功能细节。第二位独立人工评审 `NOT_RUN`。 |
| 资料问答可回答 | 28/30。`QA-08/3`、`QA-10/1` 因输出结构无效被 Worker 拒绝。保留派发与计量回执，Worker 未保留被拒原文。 |
| 资料不足、冲突、越权 | 30/30。QA-18/19 各三次拒绝且无任务或派发。QA-20 三次先返回 202，再撤权，终态均为 `QA_SOURCE_CHANGED`，派发与物理尝试均为 0。每轮恢复原学员权限。 |

工作坊与 A/B 通过目标 Worker 镜像的同版适配器执行冻结输入。QA-01～17 通过 Tool 入队并由活动 Worker 处理和持久化。首次 51 次入队均被数据库权限检查阻止，账本确认零派发后，沿用原申请标识由具备正常入队权限的角色补齐。QA-18 走实际 HTTP 权限检查。上述样本不引用课程来源，复用配置变更前的原始证据。QA-19、QA-20 在补齐新配置前置后于原目标执行。QA-20 第 2 轮首次只读空闲查询连接超时，确认尚未入队后恢复至第 2 轮。[逐样本结果](./quality-observations.json) · [拒绝和撤权](./qa-denial-evidence.json)

百炼实际派发 120 次，输入 24,779、输出 27,065 Token，其中缓存命中 5,376。按当前北京目录价测算约 ¥1.0087，百炼当日该模型推理账单税前应付 ¥0.00。资料问答共享账本合计 ¥0.11865。21 笔带缓存的工作坊调用未记应用端金额，百炼计量均有原始记录。临时 `evaluation` 配额已缩回留档最小值，默认配额未改。收款、模拟支付 API 和 ADP 已实测拒绝。[逐笔计量](./usage-and-cost.json) · [账单回读](./bailian-billing-proof.json) · [配额回读](./evaluation-close.json) · [百炼价格](https://help.aliyun.com/zh/model-studio/qwen4-max)

从干净检出的 `apps/learn` 执行正式 runner，退出 0，`PASS_I`，1/1。[原始回执](./native-receipt.json) · [断言分母](./native-vitest.json) · [原始证据索引](./receipt.json)

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-02 --admission "$I02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-02 --admission "$I02_ADMISSION"
```
