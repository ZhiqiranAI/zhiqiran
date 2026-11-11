# L1-I02-01 正式前置连接超时与清理

候选 `0297e35` 在新时窗内按 SQL 计划 `6dab27e4` 完成 A1、A2、A3。临时库初始化和只读复核通过，原件上传并校验 128 字节及 SHA-256。正式 runner 通过同 SHA F Gate 和准入校验，随后在 `L1I0201-PRE` 连接 RDS 时收到 `CONNECT_TIMEOUT`。`L1I0201-JOURNEY` 因前置未通过而未执行，独立审计未发现业务记录。[机器回执](./receipt.json) · [正式 runner](./evidence/formal-runner-receipt.json) · [断言报告](./evidence/formal-vitest.json) · [脱敏审计](./evidence/rds-audit.json)

已删除临时库和三个登录、固定原件、临时 RAM 角色及策略。独立复核确认两个 OSS 键返回 404，原八角色与双向库隔离有效，两套旧 STS 返回 403。本机临时凭据已删除。[RDS 复核](./evidence/rds-reconcile.json) · [OSS 复核](./evidence/objects-verify.json) · [RAM 复核](./evidence/ram-verification.json) · [STS 复核](./evidence/sts-revoke-check.json)

在同一批准时窗内重跑原候选。正式 runner 总时长上限为 8 分钟。仅当前置断言报连接超时、业务断言被前置条件拦截且另开的只读审计为空时，才在同一临时环境重试。
