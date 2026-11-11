# L1-I02-01 正式前置通过与业务超时

候选 `0297e35` 在获批时窗内按 SQL 计划 `6dab27e4` 执行。RDS 和 OSS 预检、临时库初始化、两套短时 STS 和固定原件校验通过。同 SHA F Gate 与当轮 I01 回执通过准入检查。[机器回执](./receipt.json) · [正式 runner](./evidence/formal-runner-receipt.json)

`L1I0201-PRE` 用时约 42.6 秒并通过。`L1I0201-JOURNEY` 在约 240 秒达到该断言的时间上限。独立审计记录了两次编辑、独立审查、试用发布及两个班的课次创建。业务断言整体为 `FAIL`。双班材料发放、文件下载、Worker ZIP、提交前回滚及结课撤销没有取得通过证据。[Vitest 断言报告](./evidence/formal-vitest.json) · [脱敏审计](./evidence/rds-audit.json)

临时库、三个登录和固定原件已删除。独立复核确认两个 OSS 键为 `404 NoSuchKey`，原八个 `NOLOGIN` 角色与两库双向隔离有效。临时 RAM 角色、策略及本机凭据已移除，两套旧 STS 均返回 `403 AccessDenied`。最后一项云复核在北京时间 13:02:10 完成。[RDS 复核](./evidence/rds-reconcile.json) · [OSS 复核](./evidence/objects-verify.json) · [RAM 复核](./evidence/ram-verification.json) · [STS 复核](./evidence/sts-revoke-check.json)

该时窗内的三次较早尝试分别在初始化客户端、初始化连接和正式前置连接处超时，均按原范围清理。[初始化客户端](../attempt-06/report.md) · [初始化连接](../attempt-07/report.md) · [正式前置连接](../attempt-08/report.md)

候选 `23f1dfd` 只调整正式测试的连接、用例和 runner 超时。连接 20 秒，前置 120 秒，业务用例 17 分钟，runner 总上限 20 分钟。27 个 SQL 文件摘要和 OSS 权限草案均通过原批准版本的对照。类型检查、Learn 360 项、www 21 项、HTTP／浏览器 58 组及构建通过，已绑定同 SHA F Gate。待批准该候选及新的 60 分钟时窗后，按原 SQL 计划重跑。L1-I02-01 仍为 `IN_PROGRESS`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[同 SHA F Gate](./f-gate-23f1dfd.json) · [F runner 回执](./evidence/f-runner-23f1dfd.json)
