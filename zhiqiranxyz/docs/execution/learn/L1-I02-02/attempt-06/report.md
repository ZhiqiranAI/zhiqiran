# L1-I02-02 A 批 RV07 修复候选实测与清理

2026-11-11，北京时间。用户批准候选 `d3737f0`、计划 `40eec246` 的 A 批新窗口。RDS 与 OSS 只读预检通过。首次 RDS 连接超时，补充只读检查和冻结 SQL 的重试随后通过。初始化客户端上限为 420 秒，实耗 233.1 秒，状态 `PASS`。[授权与时窗](./evidence/execution-window.json) · [RDS 预检](./evidence/rds-preflight.json) · [同 SHA F Gate](../attempt-05/f-gate.json)

正式 runner 用时 336.9 秒，结果 `FAIL_I`。已归档 1 条诊断，字段通过脱敏白名单核验。首份有效 PDF 已完成源校验和转换。登记预览页时数据库返回 SQLSTATE `57014`，表示查询被取消。候选对该连接配置了 10 秒的 `statement_timeout`，此次记录没有保留数据库取消的详细原因。失败诊断早于租约截止，库内预览状态为失败、存储页数为 0。DOCX、三个负例和 ZIP 验证未执行。[汇总回执](./receipt.json) · [逐项测试结果](./evidence/runner-vitest.json) · [正式 runner 回执](./evidence/runner-receipt.json) · [脱敏诊断](./evidence/preview-diagnostics.jsonl) · [RV07 临时库只读回查](./evidence/rds-rv07-readback.json)

| 断言 | 结果 |
| --- | --- |
| `L1I0202-PRE` | `PASS` |
| `L1I0202-RV01` | `PASS` |
| `L1I0202-RV02` | `PASS` |
| `L1I0202-RV07` | `FAIL` |

清理和独立复核通过。按已核对的内容摘要删除 5 个对象，独立签名检查确认六个固定键均缺失。临时库、四个数据库登录、四个 RAM 角色和五个临时策略已移除。原八个 `NOLOGIN` 角色及双向 CONNECT 隔离经独立会话复核，四套旧 STS 均被拒，本机运行目录与临时凭据已移除。[OSS 清理](./evidence/oss-cleanup.jsonl) · [RDS 独立复核](./evidence/rds-reconcile.json) · [RAM 清理](./evidence/ram-events.jsonl) · [旧 STS 复核](./evidence/oss-revoked.jsonl)

B、C 待单独批准。L1-I02-02 保持 `IN_PROGRESS`，L1-G-I 保持 `NOT_RUN / NOT_ASSESSED`。
