# L1-I02-01 初始化超时与清理

2026-11-11 北京时间 12:30:04.008 至 13:30:04.008 的新时窗获批。候选 `0297e35` 和 SQL 计划 `6dab27e4` 的 RDS、OSS 预检通过，两套短时 STS 已签发，签发用的 AccessKey 随即删除。临时库和三个登录创建成功，初始化在 12:35:59 触及本机 `psql` 的 240 秒上限。没有上传 OSS 样例、写入业务样例或启动正式 runner。[机器回执](./receipt.json) · [执行时序](./evidence/retry-steps.json)

删除临时库及三个临时登录后，从独立会话确认原八个 `NOLOGIN` 角色及双向库隔离有效。临时 RAM 角色和策略已移除，签发用户无附加策略和 AccessKey。两套 STS 在撤权后的精确 HEAD 均返回 `403 AccessDenied`。两个固定键在该次预检均为 `404 NoSuchKey`，随后没有对其写入或删除。本机临时凭据已移除。[RDS 复核](./evidence/rds-reconcile.json) · [RAM 复核](./evidence/ram-verification.json) · [STS 复核](./evidence/sts-revoke-check.json)

同一获批时窗内继续使用原候选、SQL 和权限范围重试。初始化客户端上限由 240 秒调到 480 秒，正式 runner 上限仍为 8 分钟。[同 SHA F Gate](../attempt-04/f-gate-0297e35.json)
