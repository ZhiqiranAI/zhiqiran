# L2-P01 同候选准入校验

候选 `147c6756ce52d46f196f0fa7d725b0968405debc`，开发 ECS `i-uf6i1vsrq19akrpa10el` 与 `zhiqiranxyztest`。发布执行人为 Codex。[绑定摘要、命令及退出码](./status.json) · [同 SHA G-I](../../L2-G-I/attempt-02/gate.json)

| 项目 | 结果 |
| --- | --- |
| 同目标准入 | G-I 回执、SHA、镜像、配置和环境摘要已核对。runner 返回 `ADMISSION_VALIDATED_NOT_RUN`，退出 0。 |
| 目标资源 | 20 个专用账号、40 条工具权益已只读回读。恢复库通过 TLS 空库检查，恢复角色不能连接源库，应用角色不能连接恢复库。专用恢复 OSS 桶私有，对象数 0。 |
| 实测与预算 | 负载、实际备份及恢复均为 `NOT_RUN`，执行 0/2。模型派发 0，18 次正常派发预留，重试预算 0。 |
| 内容范围 | Markdown 和 PDF。视频和 DOCX 为 `NOT_RUN`。 |

在同 SHA 干净候选的 `apps/learn` 实际执行。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P01 --admission "$P01_ADMISSION" --validate-only
```

下一执行点为 P01 实际负载与隔离恢复。执行前重新核对获准窗口、账号有效期与派发预算。[负载及恢复验收口径](../../../../admission/l2-p/first-batch-p-readiness.md)
