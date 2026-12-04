# L2-I01 同 SHA 配置复验

为现有开发 ECS 的测试学员接入《提示词基础》第三节的一份私有合成正文。只重建 Learn Web，保持同一候选、镜像清单、数据库与环境目标。已记录相较前次的三个运行单元摘要差异并重新绑定当前实测摘要。[变更与回读](./course-source-config.json) · [前次 I01](../attempt-13/report.md)

从干净检出的 `apps/learn` 执行正式验收，退出 0，`PASS_I`，7/7。包括当前 HTTPS、原件 GET/HEAD/Range、跨账号拒绝、注销及数据库 TLS。原件审批和临时会话已撤销。[原始回执](./native-receipt.json) · [断言分母](./native-vitest.json) · [新前置签收](./predecessor.json) · [证据索引](./execution-summary.json)

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION" --validate-only
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L2-I01 --admission "$I01_ADMISSION"
```

| 绑定 | 实际值 |
| --- | --- |
| 候选 | `68c1c79e1dbc94f64c6365cd76e07e246e44bfa5` |
| `configDigest` | `ed55f34b897202c1fdc8241208c819912d91329c60300cb233d5023b01ace835` |
| `imageDigest` | `sha256:243c1e527990125318e951024f140c9f26838605f7c66e6fe1e5b36b4d9f1292` |
| `environmentDigest` | `c20ae3837e15d67512c69c03402d4eca918d5de007128b95a1689f94b8f26dfb` |
