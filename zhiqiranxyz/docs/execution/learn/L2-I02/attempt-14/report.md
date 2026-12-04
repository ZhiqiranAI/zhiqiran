# L2-I02-01 Markdown 与 PDF 真实联调

`b0e5a05` 的开发 ECS 与 `zhiqiranxyztest` 上，I02-01 准入退出 `0`，Markdown／PDF 批准范围 10/10，`PASS_SCOPED`。同候选镜像、配置和环境摘要随回执归档。[I01 前置](../../L2-I01/attempt-16/predecessor.json) · [范围回执](./task-receipt.json)

| 责任方 | 实际结果 | 证据 |
| --- | --- | --- |
| 课程负责人、验收执行人 | 第一节仅在开发入口游客试读。遗留第二节保持 `purchase_required`，无播放权益。第三节为 Markdown 与私有 PDF，只有原获权学员和导师可见，游客与名单外账号返回 404。 | [锁定与课程流程](./evidence-index.json) |
| 学员和导师测试执行人 | 独立会话续学、提交、导师反馈、复测到期及独立复测、本人 ZIP 导出通过，跨账号拒绝。 | [业务证据索引](./evidence-index.json) |
| 原件审核负责人、开发目标负责人 | 两页原件与一页替换件均逐页审核，GET/HEAD/Range 为 200/200/206。换源及撤权后均为 403，原始 PDF 摘要已恢复，有效审批 0。新路径首次预览 409，已撤权并恢复原件。沿用原已验证专用 OSS 路径复验通过。 | [初次失败、恢复和复验](./evidence-index.json) |

从干净候选的 `apps/learn` 运行实际准入命令。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I02-01 --admission "$I02_01_ADMISSION" --validate-only
```

完整原生 `course` 套件仍包含视频获权后可读的判定，本次为 `NOT_RUN`。收款入口和 ADP 均实测拒绝。I02-01 的到期观测为业务回执，P01 的时效及中断恢复仍待独立实测。
