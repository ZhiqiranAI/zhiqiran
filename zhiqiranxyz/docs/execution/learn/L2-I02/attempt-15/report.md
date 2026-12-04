# L2-I02-02 两工具质量实测

在开发 ECS 与 `zhiqiranxyztest` 上完成 `b0e5a05` 同候选实测。正式 runner 退出 `0`，断言 1/1，`PASS_I`。[正式回执](./native-receipt.json) · [测试结果](./native-vitest.json)

- 工作坊 20×3，56/60 可用，变量、硬约束及事实均 60/60。三次引擎结构检查失败，一次格式评分未满。四组同条件 A/B 均取得真实双侧结果。 [评分与原始证据](./evidence-index.json)
- 资料问答 20×3，可回答 28/30，资料不足 12/12、冲突 9/9、三类拒绝用例 9/9。QA-08、QA-09 各一轮供应商失败，沿用实际分母。三次 QA-20 最终均以 `QA_SOURCE_CHANGED` 拒绝且零派发，另记录两次控制入队超时后的 `DISPATCH_QUOTA` 和若干未到派发的连接失败。独立读回确认相关权益、Worker 和 evaluation 配额已恢复。 [评分](./score-summary.json) · [失败及恢复](./evidence-index.json)
- 百炼正常派发 119 次，物理重试 0。已知应用金额 ¥0.790800，按实际 token 和登记价估算共 ¥0.984820。实际账单付款额为 `NOT_RUN`。P01 前置和采样使用独立额度。 [计量与账本](./evidence-index.json)

从干净候选的 `apps/learn` 执行。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-02 --admission "$I02_02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-02 --admission "$I02_02_ADMISSION"
```

验收执行人负责质量评分与账本回查，开发目标负责人负责临时服务和权益恢复。收款与 ADP 继续关闭。
