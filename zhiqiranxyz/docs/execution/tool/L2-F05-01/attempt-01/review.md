# L2-F05-01 固定成果、导师证据与比较验收

| 项目 | 结果 |
| --- | --- |
| 子任务 | `DONE / PASS_F_CONTROLLED` |
| 整包 | `L2-F05 IN_PROGRESS` |
| 源码 | `3f9e8e709bb6d803ca6c0746281f5aa6adbd0a60` |
| 验证运行 | `4d2c3549-5128-4143-a590-bafb10741670` |
| Node | `v24.22.1` |
| Gate | 本轮 `NOT_RUN` |
| 下一项 | `L2-F05-02` |

运行 `TOOL_ADAPTER_MODE=fixture node apps/tool/scripts/verify.mjs F --task L2-F05-01`，tool 266 项、learn 631 项通过。10 条命令覆盖两端类型检查、全量测试和构建、tool HTTP、双应用浏览器及静态部署检查。 [验收回执](./receipt.json) · [变更清单](./changed-files.json)

两库测试通过实际 API 处理器发送签名请求并执行 SQL。覆盖两工具原输出、独立人工修订、同键重放、草稿 CAS、提交摘要绑定、未提交修订拒绝、导师分配撤销、跨账号与管理角色拒绝、资料问答只暴露结果位置、删除后缺失，以及 Web 最小权限。比较测试验证行差异、条件不等、缺失和离开焦点后的遮蔽。 [断言映射](./assertions.json)

构建后的浏览器验证从真实 tool 运行详情读取固定引用、保存修订及 learn 内部入口拒绝无签名请求。双应用回归包含两次本机确定性 SSE 调用。导师委托正反例由双库 API 测试覆盖。真实模型、云和浏览器外部调用为零。 [浏览器与 Worker 回执](./document-qa-execution.json) · [SQL026](./learn-026.sql) · [SQL007](./tool-007.sql)

导出和整包生命周期验收分别移交 F05-02、F05-03。F06 接入真实复测与迁移记录，F08 贯通学习与工具路径。真实 SSO、PostgreSQL 角色与并发、跨应用网络和发布待后续阶段。L1-G-F PASS/READY 只绑定原 `039cd733` 候选。 [Gate](./gates.json) · [移交](./handoff.json)
