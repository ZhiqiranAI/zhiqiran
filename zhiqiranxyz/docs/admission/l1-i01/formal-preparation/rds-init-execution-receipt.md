# E1–E3 正式库初始化执行回执

本回执记录首次执行。后续已完成开发账号降权和 E2、E3。[降权与续跑回执](./rds-isolation-and-resume-receipt.md)

2026-11-10，Anray 确认已登记独立角色管理员并要求 Howell 执行[已批准方案](./rds-init-approval.md)。本机以凭据文件最后写入时间为保守起点，将执行窗限定为北京时间 13:48:29–14:18:29。目标为上海 RDS `pgm-uf6hs61s4ln82yw1` 的正式库 `zhiqiranxyz`，从当前本机经现有白名单连接。客户端为 `psql` 18.6，使用 `verify-full` 和已复核 CA。E1、E2 均通过 SQL 内置目标、会话身份和 TLS 检查。

| 阶段 | 北京时间 | 结果 |
| --- | --- | --- |
| E1 `d1756919` | 13:52:18–13:52:34 | `COMMITTED`。指定管理员创建八个集群级 `NOLOGIN NOINHERIT` 角色。角色属性和原 SQL 的 `MEMBER` 检查通过，收到 `COMMIT`，`psql` 退出码 0。后续实测发现开发账号仍可切换为该管理员。 |
| E2 `3460e008` | 13:52:34–13:52:45 | `ROLLED_BACK_CROSS_DATABASE_CONNECT`。正式 owner 通过空库和初始 ACL 检查。事务内撤销 `PUBLIC CONNECT,TEMPORARY` 后，检查仍发现开发账号或其可切换角色具备有效 `CONNECT`。第 83 行报 `P0001`，`psql` 在 `ON_ERROR_STOP=1` 下以退出码 3 退出。 |
| E3 `b30da56b` | — | `NOT_RUN`。E2 未提交，未开启正式 owner 的验收会话，也未重试开发账号登录。 |

E2 最后一条成功的命令标签为 `REVOKE`。随后保护检查报错，事务未提交，撤销权限随事务回滚。建表、创建例程和赋予运行权限均未开始。八个 `NOLOGIN` 角色来自单独提交的 E1，继续保留。[PostgreSQL 事务](https://www.postgresql.org/docs/18/tutorial-transactions.html) · [psql 错误处理](https://www.postgresql.org/docs/18/app-psql.html#APP-PSQL-VARIABLES)

错误原文为 `Development account retains a catalog CONNECT path to the formal database`。后续只读排查已确认开发账号通过 RDS 高权限切换到正式 owner，并另行复核了 E1 的八个角色。E2/E3 测试已获后续授权，续跑取决于开发账号的实例级权限得到隔离。[E0 回执](./rds-cross-db-e0-receipt.md) · [权限排查回执](./rds-connect-path-receipt.md)

本次已重新核对审批单中的 E0–E3 四份完整 SHA-256，并将 E0 回执摘要 `3e068bb90a4575bbcee8f41cdb6858c16ea6dcf85223b48fc0ec57c67693e1c2` 绑定至 E1/E2 会话。正式 I 准入仍为 `BLOCKED`，正式集成为 `NOT_RUN`。
