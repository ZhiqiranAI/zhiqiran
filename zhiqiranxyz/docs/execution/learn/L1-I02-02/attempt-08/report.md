# L1-I02-02 A 批 RV07 登记超时修复实测与清理

候选 `cf96f17` 按计划 `46d0c93a` 执行 A 批正式验证，结果为 `FAIL_I`。RDS、签名 OSS 和 RAM 只读预检通过后才创建临时资源。初始化用时 395.4 秒，上限 420 秒，结果为 `PASS`。本轮最迟 22:55 停止 runner，预留至 23:15 清理及独立复核，时间均为北京时间。[授权与时窗](./evidence/execution-window.json) · [RDS 预检](./evidence/rds-preflight.json) · [OSS 预检](./evidence/oss-cli-preflight.json) · [RAM 预检](./evidence/ram-preflight.json) · [同 SHA F Gate](../attempt-07/f-gate.json)

正式 runner 用时 335.0 秒，结果为 `FAIL_I`。首份 PDF 的预览请求已写入，随后管理端回读预览列表时返回 `DATABASE_UNAVAILABLE`。独立只读会话确认该请求处于 `prepared`、无转换租约、0 页。本轮页登记修复未进入实测。错误回执没有底层 SQLSTATE。清理前首次回查遇到连接超时，第二次成功，首次回查的连接超时原因独立登记。[汇总回执](./receipt.json) · [逐项测试结果](./evidence/runner-vitest.json) · [正式 runner 回执](./evidence/runner-receipt.json) · [RV07 脱敏阶段诊断](./evidence/rv07-stage-diagnostics.json) · [RV07 临时库只读回查](./evidence/rds-rv07-readback.json)

| 断言 | 结果 |
| --- | --- |
| `L1I0202-PRE` | `PASS` |
| `L1I0202-RV01` | `PASS` |
| `L1I0202-RV02` | `PASS` |
| `L1I0202-RV07` | `FAIL` |

清理和独立复核结果为 `PASS`。按台账和内容摘要删除 5 个对象，另开签名客户端确认六键均为 404。临时库、四个临时数据库登录、四个 RAM 角色、五个临时策略及签发 AccessKey 已移除。独立 RDS 只读会话复核八个原有 `NOLOGIN` 角色和双向 CONNECT 隔离，四套旧 STS 请求均被拒，本机运行目录和临时凭据已删除。[OSS 清理](./evidence/oss-cleanup.jsonl) · [RDS 独立复核](./evidence/rds-reconcile.json) · [RAM 清理](./evidence/ram-events.jsonl) · [旧 STS 复核](./evidence/oss-revoked.jsonl) · [本机清理](./evidence/local-cleanup.json)

B、C 待各自批准，L1-I02-02 仍为 `IN_PROGRESS`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。
