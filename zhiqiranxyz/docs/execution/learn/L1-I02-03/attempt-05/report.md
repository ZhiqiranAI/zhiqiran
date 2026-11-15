# L1-I02-03 D16 正式复验

本轮绑定 `c9ea5a6eda888821c0d81233e736142817e97f4d`、已签认的 D16 岩汀谷十一件材料和同 SHA D16 F Gate。Howell 的材料签认由 Anray 转达。Codex 按本轮执行授权登记新时窗和独立上海非生产资源。北京时间 2026-11-13 18:29:02 开始，19:29:02 停止业务写入，20:09:02 为清理截止。[同 SHA F Gate](./f-gate.json) · [独立准入](./admission-check.json) · [签认绑定](./review-binding.json) · [精确键和资源](./resource-scope.json)

## 正式结果

`INCOMPLETE`。十一件材料已逐件审批，课程已发布，三个课次已开放。教师账号通过题证表下载。下载续验遇到间歇性 RDS 连接和 OSS 响应超时，第二个在课班取得 M01–M05 的五条匹配 SHA-256。其余文件、完整教师隔离和撤权未验完。[逐班回执](./receipt.json) · [首次发布事件](./published-run/events.jsonl) · [五件原件证据](./resume-retry-2/events.jsonl)

| 班级 | 本轮原件哈希 | 教师隔离 | ZIP | 撤权 |
| --- | --- | --- | --- | --- |
| 第一在课班 | 未完成，沿用 attempt-04 的十件历史证据 | 本轮未完成 | `NOT_RUN` | `NOT_RUN` |
| 第二在课班 | 5/10 | 未完成 | `NOT_RUN` | `NOT_RUN` |
| 结课班 | 未完成 | 未完成 | `NOT_RUN` | `NOT_RUN` |

19:29:15 的独立 RDS 只读回查确认作业表为空。三个登记 ZIP 键均回查不存在。租约、首字节、上传完成及 RDS 登记的时间留空，`attempt-04` 的 PUT 超时原因仍未确定。下一次运行可在课程发布后先取第二在课班、结课班缺失的证据，再进入单作业诊断。[RDS 作业终态](./rds-observation-final.json) · [OSS 对象终态](./oss-cleanup.json)

清理通过。14 个 OSS 键均确认不存在，独立临时库和三个登录归零，四个 RAM 角色、五项策略及签发绑定已清理。四套原 STS 的只读请求均返回 403，回环测试会话和本机临时凭据已删除。[资源操作](./operations.jsonl) · [旧 STS 回查](./retired-oss.json) · [本地清理](./local-cleanup.json)

## 执行与取证

候选应用代码保持原 SHA。测试执行器通过候选的服务端路由调用 RDS TLS 和私有 OSS，测试会话使用回环 HTTPS。发布后首次读取停滞，续验沿用已发布的临时课程，按执行器新摘要重绑准入。业务截止时停止在原件读取阶段。后续路径配置为首个 ZIP 使用一份登记作业和一个代次的对象键，单作业通过才扩大到其余两班。结果不明时先读取该键和作业状态。[续验签认绑定](./review-binding.json)

ZIP 取证已设置租约 SQL 响应与提交、首个请求体字节进入 HTTP 客户端、请求体结束、OSS 响应、RDS 输出登记提交。首个请求体字节属于客户端观测。OSS 响应和只读读回提供服务端结果。原始时间为 UTC，事件同时附单调时钟毫秒数。

本地定向回归通过三班原件、ZIP 与撤权路径，也通过模拟 ZIP 失败后仅执行一个作业、继续三班原件撤权的路径。[成功回归](./local-success.json) · [失败回归](./local-failure.json)

## 范围

保留 `attempt-04` 的失败与清理回执、原三样章和备份恢复回执，以及 RV04、RV07、N-B、N-C 和 RV06 各自的执行范围。A 批未重跑。ECS、在线转换和 D1-0 继续后置。L1-I02-03 保持 `IN_PROGRESS`，L1-G-I 保持 `NOT_RUN`。[attempt-04](../attempt-04/report.md) · [原生恢复](../attempt-02/report.md) · [RV04 与 RV07](../../../../admission/l1-i02-02/document-boundaries/README.md)
