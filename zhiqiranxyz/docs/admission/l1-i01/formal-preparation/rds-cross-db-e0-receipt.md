# E0 跨库权限只读回执

2026-11-10，北京时间。Anray 批准 Howell 在 15 分钟内从当前本机经现有白名单执行 E0。目标为上海实例 `pgm-uf6hs61s4ln82yw1` 的正式库 `zhiqiranxyz`，SQL SHA-256 `475bed9bd2eb515616a548b84992a6894dbda8be905379efe9203d1c7fea0d19`。核查执行结果为 `PASS_E0_READONLY`，跨库边界为 `OPEN_DEVELOPMENT_LOGIN_CONFIRMED`。

| 会话 | 北京时间 | 核查结果 |
| --- | --- | --- |
| 正式账号 `zhiqiranxyz` → 正式库 `zhiqiranxyz` | 13:38:27–13:38:38 | `verify-full`、TLS 1.3、事务只读，目录查询完成，`ROLLBACK`，退出码 0 |
| 开发账号 `zhiqiranxyztest` → 正式库 `zhiqiranxyz` | 13:38:38–13:38:48 | 单次登录成功。`verify-full`、TLS 1.3、事务只读，同一目录查询完成，`ROLLBACK`，退出码 0 |

| 目录核对 | 观测值 |
| --- | --- |
| 两库默认 ACL | 正式库和开发库的 `datacl` 均为空。展开默认权限后，两个库的 `PUBLIC` 均有 `CONNECT` 和 `TEMPORARY` |
| 开发账号对正式库 | `CONNECT`、库级 `CREATE`、`TEMPORARY` 以及 `public` schema `CREATE` 均为 true。登录已实测，`CREATE` 来自有效权限查询 |
| 开发账号与实例角色 | `pg_has_role` 对 `pg_rds_superuser` 的 `USAGE` 和 `SET` 均返回 true。A 项记录的 `inherit_option=false` 是当时查到的直接成员边。本次查询的是当前有效权限，未重新查询该成员边。`pg_rds_superuser` 与开发账号均显示 `CREATEROLE`、`REPLICATION`、`BYPASSRLS` |
| 正式账号对开发库 | `CONNECT` 和 `TEMPORARY` 为 true，库级 `CREATE` 为 false。只在正式库中读取目录 |
| 正式库会话与运行角色 | 两次查询均显示除当前会话外的客户端会话数为 0。E0 角色筛选未见 Learn 运行角色 |

开发账号已能跨库登录，且有效 `CREATE` 权限超出两个库默认 `PUBLIC` ACL 所列范围。E0 没有试改 ACL，因此收回正式库的默认 `CONNECT` 后，开发账号及可切换角色是否还保有连接路径仍待验证。开发库的默认 `PUBLIC CONNECT` 也须纳入运行角色启用前的核查。E1–E3 待另行批准，正式 I 准入保持 `BLOCKED`。 [PostgreSQL 权限查询函数](https://www.postgresql.org/docs/18/functions-info.html)
