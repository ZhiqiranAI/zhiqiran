# L1-I02-01 初始化连接超时与清理

在 2026-11-11 北京时间 12:30:04.008 至 13:30:04.008 的获批时窗内，继续以候选 `0297e35`、SQL 计划 `6dab27e4` 执行。A1 通过。已重建临时库和三个限时登录，初始化进程在连接 RDS 时超时，未收到任何 SQL 输出。没有上传 OSS 样例、执行正式断言或写入业务样例。[机器回执](./receipt.json) · [连接错误](./evidence/rds-initialize.json) · [执行时序](./evidence/retry-steps.json)

临时库与三个登录已删除，独立复核确认八个原角色和双向库隔离仍有效。一次 RAM 策略删除请求返回超时，随后查询精确策略状态，按归属核对后继续清理。独立核对确认两个临时角色、三个策略均不存在，签发用户无附加策略和 AccessKey，两套旧 STS 均返回 403。两固定键在预检均为 404，未对其写入或删除。本机临时凭据已移除。[RDS 复核](./evidence/rds-reconcile.json) · [RAM 复核](./evidence/ram-verification.json) · [STS 复核](./evidence/sts-revoke-check.json)

同一获批时窗内继续执行。连接上限从 8 秒调到 20 秒，只有客户端明确在连接阶段超时且没有任何 SQL 输出时才重试连接。[同 SHA F Gate](../attempt-04/f-gate-0297e35.json)
