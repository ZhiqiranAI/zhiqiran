# L2-P01 准入交接

**准入 BLOCKED**。候选 `68c1c79` 的 G-I 已签收，候选、三个摘要和 G-I 原始回执的 SHA-256 已填入准入草案。草案 `stageAuthorization` 空置。P01 的 `--validate-only` 和实测均为 `NOT_RUN`，退出码留空。[准入草案](./admission.draft.json) · [授权待填](./authorization-pending.json) · [状态](./status.json) · [G-I 正式回执](../../L2-G-I/attempt-01/gate.json)

| 待签项目 | 执行范围 | 责任方与完成条件 |
| --- | --- | --- |
| 负载和身份 | 原开发 ECS 与 `zhiqiranxyztest`。20 个活跃学习会话，10 路带字幕 720p 视频，批准测试账号的读写和复测调度、受控故障及监控采集。 | 目标、身份与内容负责人确认账号、素材许可与版本、测试网络及窗口。I 阶段的两名冒烟账号授权只覆盖原用例。 |
| 百炼和预算 | `qwen4-max`，三批各 5 个不同合法工具用户发起父请求，正常合计 18 次模型派发。另计重试和故障样本。 | 模型及预算负责人批准金额上限、包含重试和故障的派发上限及停止条件，确认凭据托管引用。 |
| 隔离恢复 | 来源备份、最后可恢复写入、独立恢复库和存储、故障注入与恢复时窗和清理。实际 RPO ≤ 24 小时，RTO ≤ 4 小时，验证撤权、删除、进度、内容和复测计划。 | DBA 与存储负责人登记备份与隔离目的地，批准操作及窗口。 |

实测时预热 **5 分钟**，连续采样 **30 分钟**。冷启动至少 **100** 个样本、翻页 **200** 次、首帧 **30** 次、跨设备同步 **100** 次，核对正常及恢复后的复测调度。两个注册分组 `load`、`restore` 已执行 **0/2**。[PRD §13.3](../../../../ZhiqiranXYZ平台PRD.md#133-可重复的验收负载)

授权签出后，在准入文件的 `stageAuthorization` 填入批准文件的相对路径和实际 SHA-256，同目录保留原字节 `l2-g-i.json`。在批准窗口从干净候选的 `apps/learn` 执行，仅校验准入。

```bash
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P01 \
  --admission "$P01_ADMISSION" --validate-only
```

预期退出 `0`，结果为 `ADMISSION_VALIDATED_NOT_RUN`。
