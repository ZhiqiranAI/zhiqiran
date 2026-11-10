# 正式库跨库连接权限只读排查

2026-11-10，北京时间。按 Anray 要求，Howell 从当前本机以 `verify-full` 连接上海 RDS `pgm-uf6hs61s4ln82yw1` 的正式库 `zhiqiranxyz`，定位 E2 的跨库连接拦截。两次会话均为 TLS 1.3、显式 `READ ONLY`，以 `ROLLBACK` 结束，客户端退出码均为 0。

| 会话 | 北京时间 | 证据 |
| --- | --- | --- |
| 正式 owner 查目录 | 14:00:55–14:01:08 | 两库 `datacl` 均为空，默认 ACL 向 `PUBLIC` 授予 `CONNECT` 和 `TEMPORARY`。`alicloud_rds_admin` 授给开发账号 `pg_rds_superuser`，成员边为 `SET=true`、`INHERIT=false`、`ADMIN=false`。 |
| 开发账号验证实际切换 | 14:02:03–14:02:19 | `session_user` 始终为 `zhiqiranxyztest`。先 `SET LOCAL ROLE zhiqiranxyz`，确认 `current_user` 为正式库 owner，且该身份有 `CONNECT`。重置角色后执行 `SET LOCAL ROLE zhiqiranxyztestnew`，确认能切换为 E1 的管理员。 |

目录 SQL SHA-256 为 `dd47145e15b33a94e2bb050901f790557269827878cb326a8b5793610c4420a0`。正式库八个 E1 角色全部存在，`rolcanlogin=false`、`rolinherit=false`，Learn 表和例程均为 0，符合 E1 提交、E2 回滚的结果。八个角色对开发库的目录 `CONNECT` 当前也为 true，来自开发库默认 `PUBLIC CONNECT`。[只读目录 SQL](./rds-connect-path-readonly.sql) · [E1–E3 执行回执](./rds-init-execution-receipt.md)

具体路径为 `zhiqiranxyztest → pg_rds_superuser → 正式库 owner zhiqiranxyz`。默认 `PUBLIC CONNECT` 是当前连接来源之一。E2 曾在事务内撤销该默认权限，正式 owner 的 `CONNECT` 仍在，而 RDS 高权限账号可切换到 owner，所以 E2 仍触发保护检查。目录中没有授予 `zhiqiranxyztest` 的单独正式库 ACL，也没有从开发账号到 owner 的显式成员边。高权限账号的有效切换能力由 RDS 提供。E1 原 SQL 检查的 `pg_has_role(..., 'MEMBER')` 对 `zhiqiranxyztestnew` 返回 false，而 `SET` 和 `USAGE` 返回 true，且 `SET LOCAL ROLE` 已实测成功。因此 E1 提交仅证明八个角色已创建及其显式成员关系符合脚本，开发账号与该管理员的实际隔离未成立。[阿里云 RDS PostgreSQL 账号权限](https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/account-permissions-1)

本机重新执行 PostgreSQL 17.5 fixture 演练。保留模拟 owner 切换路径时，E2 触发保护并回滚。移除该模拟路径后，E2 和 E3 的初始化与目录验证通过，共 84 张 RLS 表、168 个例程、8 个 `NOLOGIN` 角色和 93 项例程授权。模拟开发库仍因默认 `PUBLIC CONNECT` 对运行角色开放。演练状态为 `PASS_LOCAL_FORMAL_INIT_REHEARSAL_ONLY`。

真实 E2 继续使用原保护条件，状态为 `ROLLED_BACK_CROSS_DATABASE_CONNECT`。当前权限下重跑会触发同一检查，E3 仍为 `NOT_RUN`，正式 I 为 `BLOCKED`。下一步需要通过 RDS 支持的方式解除现有开发账号的实例级高权限，并保留开发库访问及所有权。若 RDS 不支持原地降权，需将开发联调切换到普通账号，锁定旧高权限登录并更新 E2/E3 所用的开发身份。锁定单独只阻止登录，仍须复核所选开发账号与正式 owner、E1 管理员、八个运行角色的有效权限。执行续跑前复核八个已有角色，并在 E2 提交后以新会话完成 E3。涉及现有账号变更的步骤与已授权的 E2/E3 测试分开登记。[阿里云账号管理](https://www.alibabacloud.com/help/en/rds/apsaradb-rds-for-postgresql/create-an-account-and-an-database-on-an-apsaradb-rds-for-postgresql-instance) · [账号锁定](https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/lock-or-delete-an-account-from-an-apsaradb-rds-for-postgresql-instance)
