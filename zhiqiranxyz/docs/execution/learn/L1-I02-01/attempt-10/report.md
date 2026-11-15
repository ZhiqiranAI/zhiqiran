# L1-I02-01 正式联调与清理回执

2026-11-11，Howell 在获批时窗内用候选 `23f1dfd`、SQL 计划 `6dab27e4` 和原权限范围执行 A1–A5。正式 runner 于北京时间 18:04:48 启动，18:15:46 完成，耗时 10 分 58 秒。两项断言通过，结果为 `PASS_I`。本轮 I01 前置回执绑定同一候选、环境、配置和 F bundle。[机器回执](./receipt.json) · [同 SHA F Gate](../attempt-09/f-gate-23f1dfd.json) · [当轮 I01 前置回执](./evidence/current-i01.json)

| 正式断言 | 结果 | 覆盖 |
| --- | --- | --- |
| `L1I0201-PRE` | PASS，25.889 秒 | 原生 RDS `verify-full`、同连接角色切换与直读拒绝、84 张 RLS 表、空样例范围、固定 OSS 原件 SHA-256 和 ZIP 初始不存在。 |
| `L1I0201-JOURNEY` | PASS，625.641 秒 | 编辑、独立审批及试用发布、双班材料发放与师生隔离、越权直调拒绝、原件 HEAD／Range／GET、Worker ZIP 和内容指纹、提交前故障回滚及结课撤销。 |

正式 runner 的验证 ID 为 `bc14354b-10bb-4e6d-8adf-767efabe273c`。RDS 导出 17 条脱敏审计事件。清理前重新下载 933 字节的 ZIP，独立核对 CRC、清单和 128 字节原件的 SHA-256。[正式 runner](./evidence/formal-runner-receipt.json) · [断言报告](./evidence/formal-vitest.json) · [脱敏审计](./evidence/rds-audit.json) · [OSS 清理及 ZIP 校验](./evidence/oss-cleanup.json)

临时库和三个登录已删除，新会话确认原有八个 `NOLOGIN` 角色和两库双向隔离有效。两个 OSS 固定键删除后均返回 `404 NoSuchKey`。临时 RAM 角色和策略已移除，签发用户的附加策略和 AccessKey 均为零，两套旧 STS 均返回 `403 AccessDenied`。本机临时凭据及样例 ZIP 已删除。[RDS 复核](./evidence/rds-reconcile.json) · [OSS 复核](./evidence/oss-verify.json) · [RAM 复核](./evidence/ram-verification.json) · [STS 撤权复核](./evidence/oss-revoked.json)

`L1-I02-01` 为 `DONE`，下一子任务为 `L1-I02-02`。`L1-I02` 为 `IN_PROGRESS`，`L1-G-I` 为 `NOT_RUN / NOT_ASSESSED`。
