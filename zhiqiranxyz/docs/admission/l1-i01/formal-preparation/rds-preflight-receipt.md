# 正式库 A 项只读预检回执

2026-11-10，北京时间约 13:25。Anray 批准 Howell 在消息发出后 30 分钟内，从当前本机通过现有白名单，以 `zhiqiranxyz` 和 `verify-full` 连接同名正式库一次，执行 SHA-256 前缀 `259de218` 的[只读预检 SQL](./formal-rds-preflight.sql)。正式库 A 项 `PASS_FORMAL_RDS_READONLY_PREFLIGHT`。

| 核对项 | 结果 |
| --- | --- |
| 目标与执行 | 上海实例 `pgm-uf6hs61s4ln82yw1`，公网证书保护主机 `pgm-uf6hs61s4ln82yw1ao.pg.rds.aliyuncs.com:5432`，`psql 18.6` 单次会话。确认库名和登录身份均为 `zhiqiranxyz`，服务端 PostgreSQL 18.6，主库守卫通过 |
| TLS | `verify-full` 成功，服务器会话报告 `TLSv1.3`、`TLS_AES_256_GCM_SHA384`。CA SHA-256 `2dc6de20eab8451cc779001466f42b5ed05e554bbf479de6f194c35a1bfbc436` |
| SQL 与事务 | SHA-256 `259de218f46a5e79f495a1e2ca4689f6be3781ff495b04a90deab049b8409a55`。只读事务守卫通过，七条目录查询执行完成，最终返回 `ROLLBACK`，客户端退出码 0 |
| 正式账号 | `zhiqiranxyz` 可登录，是当前库 owner，具备 `CONNECT` 和 `CREATE`。`public` owner 为 `pg_database_owner`，该登录对 `public` 具备 `USAGE` 和 `CREATE`。账号未标记为 superuser，且无 `CREATEDB`、`CREATEROLE`、`REPLICATION`、`BYPASSRLS` 属性 |
| 对象计数 | 按审批 SQL 的过滤范围，非系统且非扩展的表、分区表、外部表、视图、物化视图、序列和例程均为 0。此为本次目录查询的范围 |
| 角色和成员关系 | 未查到匹配 `^learn_.*_runtime$` 的角色。共享实例上的开发账号 `zhiqiranxyztest` 具有 `CREATEDB`、`CREATEROLE`、`REPLICATION`、`BYPASSRLS`，并可显式 `SET ROLE pg_rds_superuser`，该成员资格不自动继承、无管理选项。未使用开发账号登录，也未验证其对正式库的实际连接或对象访问 |

正式账号的 owner 和 `CREATE` 权限应纳入初始化与运行身份的区分。审批范围仅覆盖此回执中的系统目录读取。业务数据读取、DDL、角色与授权变更、测试事务和白名单变更均未执行。正式 I 准入仍为 `BLOCKED`，正式集成仍为 `NOT_RUN`。
