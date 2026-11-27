# L2-G-I 证据复核与 L2-P01 准入

2026-11-25（Asia/Shanghai）。候选 `b80397520477bf18463015dc94f112c019faa431` 的 **G-I 未提交，P01 准入 `BLOCKED`，实测 `NOT_RUN`**。在同一干净候选的 `apps/learn` 执行无准入文件的离线预检，退出 **1**，返回 `FAIL_CLOSED / MISSING_ADMISSION`，`receiptDirectory` 为 `null`。部署和供应商请求均为 0，P01 执行交接未签发。[实际命令及原始输出](./preflight.log) · [结构化复核记录](./preflight-check.json)

## G-I 证据逐项复核

| 项目 | 核对结果 | 仍待交付 |
| --- | --- | --- |
| 同 SHA G-F | `PASS / READY`，受控断言 955/955。候选、F08 回执、原始断言矩阵的摘要与 Gate 一致。 | 真实 I 使用同一源码、发布范围及其对应目标制品。[F Gate](../../L2-G-F/attempt-09/gate.json) |
| I01 | 同 SHA 构建前检查退出 1，日志摘要匹配。真实断言执行 0/7，I01 `DONE` 未签发。历史本地回执绑定 `50feee5`。 | 获准隔离目标的构建、部署、适用迁移、低权限运行、HTTPS/SSO、私有原件、Worker 与转换器原始结果，以及复核通过的 I01 回执。[本次 I01 记录](../../L2-I01/attempt-01/report.md) · [历史开发回执](../../L2-G-F/attempt-07/development/receipt.json) |
| I02 | 同 SHA 整包及三个子项预检均退出 1，日志摘要匹配。真实观测 0/3，工作坊 0/60、A/B 0/4、资料问答 0/60，均为执行数。费用、账本与恢复结果未取得。历史本地回归绑定 `50feee5`。 | 同目标、同制品的 `course/quality/recovery` 原始观测、适用授权、真实费用、失败项和恢复记录。核对平台收款关闭、模拟支付禁用、ADP 服务端封闭，公开内容按适用许可。[本次 I02 记录](../../L2-I02/attempt-03/report.md) · [历史本地回归](../../L2-I02/attempt-02/receipt.json) |
| 授权与 G-I | 任务 3 记录了待审批动作。现有正式操作草案绑定旧候选，P01 的已批准目标、窗口和预算证据未取得。G-I 原始回执及摘要未生成。 | 取得实际 I01/I02 回执，核对候选、`imageDigest`、`configDigest`、`environmentDigest`、授权、分母和未解问题后提交 G-I。[任务 3 授权与目标](../../../../admission/l2-i01/first-batch-target-checklist.md) |

## P01 准入资料

当前候选已注册 `load` 和 `restore` 两组真实断言，实测 **0/2**。正式 `P01_ADMISSION` 待补以下输入：

- 绑定 `b80397520477bf18463015dc94f112c019faa431` 的同目标 G-I `PASS` 原始回执与文件 SHA-256，以及同一组实际制品、配置和环境摘要。准入及其证据中的绑定字段逐项一致。
- 对应 `load/restore` 的 `stageAuthorization` 文件及摘要，记录批准目标、操作者、审批人、有效时窗、组合负载、真实模型调用及预算，和故障注入、备份与隔离恢复权限。实际运行还需目标方采集的两组 `stageEvidence`。[准入与证据格式](../../../../../apps/learn/docs/online-stage-verification.md)

授权和资料齐备后，从同一候选 `apps/learn` 在窗口内执行，预期返回 `ADMISSION_VALIDATED_NOT_RUN` 后交给 P01 执行人。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P01 \
  --admission "$P01_ADMISSION" --validate-only
```

## P01 待实测项目

| 实测项 | 计划分母或阈值 | 本轮 |
| --- | --- | --- |
| 组合负载 | 预热至少 5 分钟，采样至少 30 分钟。20 个活跃自学会话每 30 秒读、每 60 秒保存。10 路带字幕 720p 视频覆盖采样窗。 | 0 会话，0 路视频 |
| 两工具与费用 | 开始、中段、结束三批共 15 个父请求，正常 18 次派发。受理 ≤2 秒，执行 ≤120 秒。登记实际用量、失败、重试及费用。 | 0 父请求，0 派发，费用未测 |
| 时延和进度 | ≥100 冷启动、≥200 翻页、≥30 首帧，P95 分别 ≤3 秒、≤200 毫秒、≤5 秒。≥100 跨设备同步，每个样本 ≤5 秒。 | 各项 0 样本，时延未测 |
| 复测调度 | 到期后 ≤5 分钟，恢复后 ≤10 分钟。核对去重及取消不补发。 | 未测 |
| 备份及隔离恢复 | 实际恢复 RPO ≤24 小时、RTO ≤4 小时。用时间戳和数据摘要核对权限、删除状态、进度、内容及复测。 | 未运行，RPO/RTO 未测 |

完整执行条件见 [P01 采样与恢复登记](../../../../admission/l2-p/first-batch-p-readiness.md#p01-组合负载与恢复)。
