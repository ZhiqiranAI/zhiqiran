# 资料问答 Worker 与引用

资料问答运行由 tool Web 持久入队，独立 Worker 按冻结的完整配置领取。用户在本人历史查看运行、取消任务并核对引用。原 `document-qa-intake-v1` 运行可继续查询或取消，只有新提交到执行配置的运行会被问答 Worker 领取。

## 结果协议

模型收到问题和编号资料。Worker 只接收带明确结束凭证的单个 JSON 对象。输出只允许以下三种状态。

| 状态 | 引用要求 |
| --- | --- |
| `answered` | 至少一段可在指定资料中逐字定位的原文 |
| `insufficient` | 空引用数组 |
| `conflict` | 至少两份资料和两段不同的可核验原文 |

持久结果为 `document-qa-result-v1`，保存状态、从 1 开始的来源编号及 UTF-16 半开区间 `[start,end)`。页面显示状态及核对后的原文摘录。模型给出的自由文本、无法定位的引用、格式错误、空响应或截断会使结果失败。相同原文多处出现时定位第一处。

`GET /api/tools/document-qa/runs/:id/citations` 要求当前本人身份、工具权益和资料权限。正文由当前来源重新读取并核对摘要及字节长度。课程桥接使用签名覆盖的 `qa-execute` 用途获取授权正文。课程正文留在 learn 的存储中，执行进程临时读取，tool 运行结果仅保留位置。用户删除私有资料后，相应历史及引用访问失效。

## 配置和运行

本机验收入口为 `TOOL_ADAPTER_MODE=fixture node apps/tool/scripts/verify.mjs F --task L2-F04-02`。该命令运行双应用测试和构建，先验证原 intake 路径，再通过独立进程使用 PGlite、回环 HTTP 与确定性 SSE 替身验证派发、持久化及引用。

正式 Worker 入口为 `apps/tool/scripts/production-worker.mjs`。受控部署流程提供 `TOOL_ENGINE_PROFILE` 指向显式配置文件，顶层包含 `configuration`、HTTPS `endpoint` 和 `workerId`，凭据由独立服务端环境变量注入。配置使用 `document-qa-execution-v1` 作为适配器和组装版本、`qa-extract-v1` 作为构建与模板版本、`document-qa-result-v1` 作为输出版本。目录与 Worker 配置须精确一致。模型快照包含供应商、模型 ID、固定零温度、上下文与输出上限、`utf8-bytes-v1` 和价格版本。快照的规范 JSON SHA-256 绑定到 `modelConfigDigest`。实际序列化消息在派发前再次检查字节上限。课程桥接配置沿用入口文档。 [资料来源与桥接配置](./document-qa-intake.md)

租约代次、取消、派发意图和查询沿用公共运行端口。连接中断或供应商接受状态无法确认时，运行进入 `uncertain` 并保留保守费用占用。迟到确认可用于公共账本对账，取消后的运行不会交付输出。供应商明确确认临时未受理时，共用同一逻辑派发和供应商键，最多重试一次。重试重新校验租约、资料授权、派发额度与预算。明确结束且用量可核验时按冻结价格计费，无法核验时保留预留。固定 20 题在 F 验证管线，真实模型效果归 I 阶段。 [题集和核验方法](../acceptance/document-qa-quality.md)
