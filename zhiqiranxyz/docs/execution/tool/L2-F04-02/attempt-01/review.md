# L2-F04-02 资料问答执行与引用验收

| 项目 | 结果 |
| --- | --- |
| 任务 | `DONE / PASS_F_CONTROLLED` |
| 包 | `L2-F04 IN_PROGRESS` |
| 源码 | `eadc98cfac6e302de96bb8ec936dc19c7d4317bf` |
| 验证运行 | `b532a89a-1621-4c37-aaa4-6b96d633a277` |
| Node | `v24.22.1` |
| Gate | 本轮 `NOT_RUN` |
| 下一项 | `L2-F04-03` |

执行命令为 `TOOL_ADAPTER_MODE=fixture node apps/tool/scripts/verify.mjs F --task L2-F04-02`。tool 240 项与 learn 625 项通过。runner 执行两端类型检查、全量测试和构建、tool HTTP、原资料问答浏览器路径、执行浏览器路径及静态部署检查。 [回执与命令](./receipt.json)

独立 Worker 进程向回环 SSE 替身发出两次派发，分别处理本人附件和当前获准课程正文。Web 与 Worker 轮流打开同一个持久 fixture 数据库。Web 重启后，用户重新认证并从历史核对原文。其他账号及附件删除后的引用请求被拒绝。 [Worker 浏览器回执](./document-qa-execution.json) · [执行账本](./execution-ledger.json)

测试覆盖同键重放与旧 intake 保持排队、正常引用、资料不足、冲突、虚构引用、非法结果、未知后重启、取消后迟到、资料撤权和组装后的上下文限制。引用结果保存 UTF-16 位置。课程正文由 learn 保管。 [断言映射](./assertions.json) · [输入摘要](./source-inputs.json) · [文件清单](./changed-files.json)

实际计价仍未知，保留公共预算占用。F04-03 接续跨工具预算与并发、限次重试及 20 题语义质量管线。真实模型质量、原生 PostgreSQL、真实 SSO、目标部署和性能仍待后续阶段。本轮真实模型、云调用和浏览器外部请求均为零。L1-G-F 的 PASS/READY 仅绑定原 `039cd733` 候选。 [阶段记录](./gates.json) · [移交](./handoff.json)
