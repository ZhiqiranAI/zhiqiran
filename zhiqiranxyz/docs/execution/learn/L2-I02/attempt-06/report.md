# L2-I02-01 开发目标课程联调回执

候选 `68c1c79e1dbc94f64c6365cd76e07e246e44bfa5` 在获准开发 ECS `i-uf6i1vsrq19akrpa10el` 和 `zhiqiranxyztest` 验证。执行人为 Codex，授权来自工作区对话。实际观测窗口为 `2026-11-29T10:49:44.785Z` 至 `2026-11-29T10:52:16.042Z`。[原始 G-F](../../L2-I01/attempt-13/same-sha-g-f.json) · [同 SHA I01 DONE](../../L2-I01/attempt-13/predecessor.json)

| 观测 | 实际结果 |
| --- | --- |
| 第一节 | 开发游客试读为 `ready`，按试用窗口开放合成文本。 |
| 第二节 | 未购为 `purchase_required`。指定学员临时获权后合成视频 GET 200、Range 206，字幕可读取。撤权后恢复 `purchase_required`，旧视频链接 403。 |
| 第三节 | 仅两名冒烟账号可见，游客和其他账号 404。跨会话续学、独立提交、导师反馈、到期复测和本人导出通过，非本人导出被拒。 |
| 私有原件 | 获权学员 GET 200、HEAD 200、Range 206。新版本换源独立审批，旧审批与撤权后访问均 403。原件恢复并核对活跃测试审批为 0。 |
| 关闭项 | 真实收款、模拟支付 API、ADP 的适用接口均拒绝访问。 |

实际命令从干净候选的 `apps/learn` 执行。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission "$I02_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission "$I02_ADMISSION"
```

正式 runner `PASS_I`，退出 0，实际 1/1，失败 0，未执行 0。验证 ID 为 `b3cd7158-091d-45c5-932f-a8b291476388`。邮件或推送提醒投递为 `NOT_RUN`。[Runner 回执](./native-receipt.json) · [断言](./native-vitest.json) · [目标观测](./course-observations.json) · [交接索引](./receipt.json)

| 摘要 | 值 |
| --- | --- |
| `imageDigest` | `sha256:243c1e527990125318e951024f140c9f26838605f7c66e6fe1e5b36b4d9f1292` |
| `configDigest` | `1c87a2c19a2195af29ab08bbf08f7b934f56f32f7f328b7be62a6ace6d1911e0` |
| `environmentDigest` | `c20ae3837e15d67512c69c03402d4eca918d5de007128b95a1689f94b8f26dfb` |
