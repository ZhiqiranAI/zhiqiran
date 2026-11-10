# 开发库与正式库连接隔离回执

2026-11-10，北京时间。按 Anray 授权，Howell 从当前本机使用现有白名单、登记 CA 和 `verify-full` 连接上海 RDS `pgm-uf6hs61s4ln82yw1`。本轮唯一数据库写操作为开发库 owner 执行 `REVOKE CONNECT ON DATABASE zhiqiranxyztest FROM PUBLIC RESTRICT`。[正式库初始化回执](./rds-isolation-and-resume-receipt.md)

| 会话 | 北京时间 | 结果 |
| --- | --- | --- |
| 开发库 ACL 事务 | 15:15:02–15:15:12 | `COMMITTED`。核对默认 ACL，撤销 `PUBLIC CONNECT` 后比对 ACL，只少这一项。提交前确认开发库 owner 和连接权、正式库连接边界及八个角色属性。 |
| 开发库 owner 新会话 | 15:15:12–15:15:19 | `PASS`。`zhiqiranxyztest` 用原凭据登录同名开发库，仍是 owner，TLS 1.3，目录检查后 `ROLLBACK`。 |
| 正式库 owner 新会话 | 15:15:19–15:15:33 | `PASS`。`zhiqiranxyz` 登录同名正式库，仍是 owner，TLS 1.3，两库目录检查后 `ROLLBACK`。 |
| 开发账号连接正式库 | 15:15:33–15:15:39 | `PASS`。服务端明确返回 `permission denied for database`，原因为缺少 `CONNECT`。 |
| 正式 owner 连接开发库 | 15:15:39–15:15:45 | `PASS`。服务端明确返回 `permission denied for database`，原因为缺少 `CONNECT`。 |

E1 的八个运行角色保留 `NOLOGIN NOINHERIT`。两次独立目录会话均确认其正式库 `CONNECT=true`、开发库 `CONNECT=false`。运行角色的反向边界为目录证据，两个 owner 的双向拒绝为实际连接证据。开发库的默认 `PUBLIC TEMPORARY` 仍在 ACL 内，受新连接边界约束。[PostgreSQL 数据库权限](https://www.postgresql.org/docs/18/ddl-priv.html)

| 本机执行输入 | SHA-256 |
| --- | --- |
| `revoke-dev-public-connect.sql` | `ce3984aad96c0b697c722317a299652053dec23f4920912056b04eec75aa24b6` |
| `verify-dev-connect.sql` | `2209bf78f7c4bbad2d9082f89a6936bd182328cd52675bacf1340faf8bc5cd7a` |
| `verify-formal-connect.sql` | `d947cc85367fc43db8f2d3c6e5df168aa71b70e6e54b40f82ed78ecdc54bc4cc` |
| `negative-connect.sql` | `49f1e420d8d74c59432a291d3adad3a2bba769f5416d06983c913608a0434ca9` |

执行输入保存在 `.artifacts/learn-i01-dev-connect/`。本次 RDS 隔离复核为 `PASS_BIDIRECTIONAL_CONNECT_ISOLATION`，正式 I 准入和实际集成按候选及登记证据另行判断。
