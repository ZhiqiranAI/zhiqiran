# L1-I02-01 正式联调执行与清理

2026-11-11 北京时间 11:33:42.939 至 12:33:42.939，Howell 按候选 `2cd1fce` 和 SQL 计划 `6dab27e4` 的批准范围执行。A1、A2、A3、A5 通过。A4 在正式前置断言失败后停止，业务链路未执行，审计未发现业务数据写入。[机器回执与证据摘要](./receipt.json)

| 阶段 | 结果与证据 |
| --- | --- |
| A1 只读预检 | `verify-full` 连接非生产 RDS 控制库，确认名称空闲、八个 `NOLOGIN` 角色与既有库双向隔离。上海私有桶版本控制未启用，两个固定键均不存在。[RDS](./evidence/rds-preflight.json) · [OSS](./evidence/oss-preflight.json) |
| A2 建库初始化 | 创建 `learn_i0201_01` 与三个限时登录，执行已批准的初始化和权限 SQL。只读复核确认 TLS、84 张启用 RLS 的表、空样例范围及角色隔离。[建库](./evidence/rds-provision.json) · [初始化](./evidence/rds-initialize.json) · [独立检查](./evidence/rds-verify-scratch.json) |
| A3 临时权限和原件 | 通过 `zhiqiranxyztest` 签发操作与运行两套短时 STS，按固定键分权。签发后立即删除临时 AccessKey。私有原件写入并回读校验 128 字节，SHA-256 与审批单一致。ZIP 键仍不存在。[RAM](./evidence/ram-events.json) · [OSS 原件](./evidence/objects-seed.json) · [运行身份只读复核](./evidence/native-oss-diagnose.json) |
| A4 正式断言 | 首次未注入本机合成认证启动配置，未收集到断言。补齐环回配置后 `L1I0201-PRE` 失败，`L1I0201-JOURNEY` 因前置条件未满足而未执行。runner 的失败计数含前置拦截。[Runner 两次回执](./evidence/formal-runner-2cd1fce-attempts.json) · [脱敏审计](./evidence/rds-audit-before-retry.json) |
| A5 清理复核 | 核对字节归属后删除原件，新会话对两键均确认 `404 NoSuchKey`。删除临时库和三个登录，独立只读会话确认原八角色与双向库隔离仍有效。解除并删除临时 RAM 权限，保留签发用户，核实其附加策略和 AccessKey 均为零。撤权后两套旧 STS 的精确 HEAD 均返回 `403 AccessDenied`。本机临时凭据已移除。[OSS 清理](./evidence/objects-cleanup.json) · [两键复核](./evidence/objects-verify.json) · [RDS 清理](./evidence/rds-cleanup.json) · [RDS 复核](./evidence/rds-reconcile.json) · [RAM 复核](./evidence/ram-verification.json) · [STS 复核](./evidence/sts-revoke-check.json) |

真实 RDS 对照显示，三个原始登录的 `pg_stat_ssl.ssl` 均为 `true`。Web 和 Worker 执行 `SET LOCAL ROLE` 后，同一后端的该字段不再可见。修复候选 `0297e35` 把 TLS 校验移到角色切换前，再用同一连接的 PID 验证角色切换和直读拒绝。修正后的核对方式在真实临时库只读复验通过，两个业务角色的直接读表均返回 `42501`。[TLS 差异](./evidence/native-tls-visibility.json) · [修正方式只读复验](./evidence/native-tls-role-readonly.json)

修复候选只修改一份集成测试，SQL 计划涉及的 27 个文件摘要均未变化。Learn 360 项、www 21 项、HTTP／浏览器 58 组、类型检查及构建全部通过，已绑定 `0297e35` 的 [同 SHA F Gate](./f-gate-0297e35.json) 与 [F runner 回执](./evidence/f-runner-0297e35.json)。临时数据库登录的密码格式触发了 PostgreSQL 18 的 MD5 弃用提示。三个登录均已删除，实例配置未改动。

L1-I02-01 继续为 `IN_PROGRESS`，真实准入 `BLOCKED`，L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。原批准绑定 `2cd1fce`，修复候选尚未执行正式 I。下一步是在 `0297e35` 获得明确批准后，按同一 SQL 计划重新预检、建立临时资源，跑完两项正式断言，再执行 A5。未使用生产凭据，未部署或发布。
