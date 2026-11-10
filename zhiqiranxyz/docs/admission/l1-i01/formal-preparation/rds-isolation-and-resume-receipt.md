# 开发账号降权与正式库续跑回执

2026-11-10，北京时间。Anray 授权 Howell 原地解除 `zhiqiranxyztest` 的实例级高权限，保留开发库的访问和所有权以及 E1 的八个角色，并在确认开发账号无法连接正式库后继续 E2、E3。操作限定上海 RDS `pgm-uf6hs61s4ln82yw1`、现有白名单和 `verify-full`，续跑窗口为 14:06:20–14:36:20。[此前只读排查](./rds-connect-path-receipt.md) · [首次 E1–E3 回执](./rds-init-execution-receipt.md)

| 操作 | 北京时间 | 结果 |
| --- | --- | --- |
| 开发账号降权 | 14:07:28–14:07:38 | `COMMITTED`。E1 管理员在开发库会话中执行角色撤权。提交前复核 `pg_rds_superuser` 成员关系及实例级属性已移除，开发账号仍有 `LOGIN`、开发库 `CONNECT` 和 owner 身份，且无法切换到正式 owner 或 E1 管理员。八个 E1 角色的 `NOLOGIN NOINHERIT` 状态通过检查。 |
| 开发库独立复核 | 14:08:54–14:09:01 | `PASS`。开发账号以原凭据重新登录开发库，TLS 1.3，确认账号仍为库 owner，实例级属性及相关角色的 `SET`、`USAGE` 检查通过。只读事务 `ROLLBACK`。 |
| E2a 正式库 ACL | 14:09:01–14:09:16 | `COMMITTED`。正式 owner 复核空库及 E1 角色，撤销正式库 `PUBLIC CONNECT,TEMPORARY`，通过目录连接路径检查后提交。 |
| 初始化前登录验证 | 14:09:16–14:09:21 | `PASS`。开发账号通过同一 `verify-full` 入口连接正式库，服务器在数据库授权阶段拒绝，原因是缺少 `CONNECT`。 |
| E2b 首次尝试 | 14:09:21–14:09:29 | `CONNECT_TIMEOUT`。连接超时，未建立会话。 |
| E2b 初始化与赋权 | 14:09:44–14:17:31 | `COMMITTED`。重试通过入口和跨库检查，完成候选 `001–016` 初始化及最小权限赋予，收到 `COMMIT`，`psql` 退出码 0。 |
| E3 独立只读复核 | 14:17:31–14:17:40 | `PASS`。正式 owner 新会话使用 TLS 1.3，确认 84 张 RLS 表、168 个例程、93 项精确例程授权，以及八个角色的属性和最小数据库、schema 权限。正式库中开发账号有效 `CONNECT`、`CREATE`、`TEMPORARY` 均为 false，无开发账号会话。只读事务 `ROLLBACK`。 |
| E3 初始化后登录复核 | 14:17:40–14:17:43 | `PASS`。开发账号再次收到 `permission denied for database "zhiqiranxyz"`，服务端确认缺少 `CONNECT`。 |

为满足先实测拒绝再初始化的顺序，将原 E2 分为两笔事务。E2a 只执行原 E2 的前置检查、正式库 ACL 撤销和跨库保护。E2b 的入口检查要求 ACL 已精确收敛为 owner 的 `CONNECT,CREATE,TEMPORARY`，其余初始化内容与原审批输入 `3460e008` 一致。正式库连接保护在两笔事务中均执行。

| 执行文件 | SHA-256 |
| --- | --- |
| `dev-role-downgrade.sql` | `a55c8d97eb1742e4675d437615d4269f329001f67678f10285591f8c21b06833` |
| `E2a-isolate-formal-acl.sql` | `10a975fbe3337ad35f770d7a6be9efcc172d29d7c905046cdb2e76431605f0a7` |
| `E2b-initialize-and-grant.sql` | `c88ba6b61c5e8325e58eebaf7dba8c1927160d4baabbb406afd0b0a004736faf` |
| `E3-verify-readonly.sql` | `b30da56b95818764f40fcb6e32880a11ed6eb7c42e356e35340d98b8a68291ca` |
| `E0-cross-db-readonly.sql` | `475bed9bd2eb515616a548b84992a6894dbda8be905379efe9203d1c7fea0d19` |

本机精确输入保存在 `.artifacts/learn-i01-formal-init-resume/` 及原 `.artifacts/learn-i01-formal-init/`。

本次 E2 已提交，E3 通过。反向边界只完成目录复核。开发库的默认 `PUBLIC CONNECT` 和 `TEMPORARY` 仍使八个正式运行角色在目录中具有这两项权限，角色本身保持 `NOLOGIN`。正式 I 准入仍为 `BLOCKED`，正式集成为 `NOT_RUN`。
