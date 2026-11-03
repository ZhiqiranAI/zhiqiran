# L2-F04-03 共享账本与资料问答整包验收

| 项目 | 结果 |
| --- | --- |
| 子任务与整包 | `L2-F04-03 DONE`、`L2-F04 DONE / PASS_F_CONTROLLED` |
| 源码 | `4e4d9b0f0ab78872ba243fc1a15f358435963169` |
| 验证运行 | `8b49fc71-3050-4a6a-bfad-aabbe9b8fa56` |
| Node | `v24.22.1` |
| Gate | 本轮 `NOT_RUN` |
| 下一项 | `L2-F05-01` |

执行 `TOOL_ADAPTER_MODE=fixture node apps/tool/scripts/verify.mjs F --task L2-F04-03`。tool 266 项与 learn 625 项通过。10 条命令覆盖两端类型检查、全量测试和构建、tool HTTP、双应用入队与独立 Worker 浏览器路径及静态部署检查。 [验收回执](./receipt.json) · [变更文件](./changed-files.json)

问答与提示词共用类别并发、六次请求频率、成功额度、派发和费用策略。只有明确临时未受理才能复用同一逻辑派发和供应商键重试一次。旧租约失效，结果未知保持查询，取消后的迟到结果只可对账。可核验用量按冻结价格入账，计价不明时保留费用预留。 [断言映射](./assertions.json) · [执行浏览器回执](./document-qa-execution.json)

固定 20 题覆盖 10 题可回答、4 题资料不足、3 题冲突、3 题越权。每题以确定性响应验证实际应用代码、持久结果和引用位置，越权样本验证零派发。I 阶段真实 60 次质量、真实模型价格、原生 PostgreSQL、SSO、目标部署和性能待验。两次本机 SSE 调用均为合成响应，真实云与模型调用为零。历史 L1-G-F PASS/READY 只绑定原 `039cd733` 候选。 [题集](./document-qa-cases.v1.json) · [20 题回执](./document-qa-quality.json) · [Gate](./gates.json)
