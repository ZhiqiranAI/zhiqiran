# P01 重跑准入

**2026-12-05 更新。** 候选 `5e90486` 的 L2-P01 已人工签收 PASS 并结项。以下为历史重跑准入流程。[人工签收回执](../../execution/learn/L2-P01/manual-pass-5e90486-20261205/report.md)

从原始回执构建 `evidence.json`。检查器与冻结候选的验收套件独立。检查通过后，从干净候选的 `apps/learn` 运行原生准入，同时归档两条命令的退出码和输出。

```sh
node check-p01-rerun-readiness.mjs "$P01_RERUN_EVIDENCE"
cd "$FROZEN_CANDIDATE/zhiqiranxyz/apps/learn"
LEARN_ADAPTER_MODE=real node scripts/verify.mjs P --task L2-P01 --admission "$P01_ADMISSION" --validate-only
```

原生准入的完成标准为退出 `0` 和 `ADMISSION_VALIDATED_NOT_RUN`。实测另行启动。

## 恢复管理链路

云助手失联时先保全带外控制台输出及可达的应用日志。使用已有实例凭据从 VNC 接入，按文件清单将 `/run/zhiqiran-p01-b0e5a05/formal-load` 仍可读的采样日志及退出回执复制到持久私有目录。记录 SHA256、字节数、缺失文件与复制时间。采样凭据、会话凭据和运行环境原文留在其原有凭据边界。

保全后由原实例运维恢复已安装的云助手服务。记录前后心跳，以退出 `0` 的只读探针回读 Learn、Tool 和复测 collector。需要重启实例时，先核对未持久化证据并取得本次重启的确认。

## 核对目标与重跑条件

- 用原生交付指纹规则复算镜像、配置和环境摘要，并与运行实例及同一 SHA 的 G-I 对齐。旧制品回执只能支持历史摘要的复算。
- 将前轮未确认尝试 ID 绑定到原始发送意图和服务方证据。从百炼审计日志按时间、模型和 API Key ID 对账。确认发送时保存供应商请求号和实际费用，确认未发送时保存相应证据。仍未知的记录保留占位并阻断重跑。
- 沿用原 20 个专用账号和 SQL057 私有试用路径。在有效授权内续批身份、Tool 权益、选课、课节和发布计划的期限，并按真实读取回查。课程保留两节 Markdown 的私有范围。登记三个可用于 A/B 的前置记录。
- 登记正常派发 18 次。原生重试的批准上限为 15 次并单独记账，人工重试为 0。复核隔离 PostgreSQL、恢复身份与私有 OSS。记录分别覆盖预热、采样、复测和恢复的时段。

## 证据字段

清单根对象包含 `target`、`request`、`window` 和 `evidence`。`target` 记录 SHA、目标 ID 和三个摘要。`request.unconfirmedAttemptIds` 只引用前轮的两次尝试。`window` 记录授权人、起止时间、预热开始、采样起止、复测截止和隔离恢复起止，使用带时区的时间戳。每个 `evidence` 条目由本地 JSON 文件路径和 SHA256 组成。

| 条目 | 实际回执内容 |
| --- | --- |
| `management` | 目标、日志保全结果、前后心跳、探针退出码和三个服务状态 |
| `liveBinding` | 目标和 SHA、三个复算摘要 |
| `dispatchReconciliation` | 两条尝试的状态、证据摘要、费用和适用的服务方请求号 |
| `entitlements` | 20 个专用账号有效期和两节 Markdown、公共发布数及三个 A/B 前置 |
| `dispatchBudget` | 授权人、覆盖时间、正常及原生重试额度、人工重试为零和单独记账 |
| `restoreTargets` | 隔离数据库、角色及私有 OSS 的实测回读和授权截止 |
