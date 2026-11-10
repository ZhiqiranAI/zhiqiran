# 正式库 A 项只读预检审批单

状态 `APPROVED_EXECUTED`。Howell 执行，Anray 批准。正式库 A 项已通过，结果见[只读预检回执](./rds-preflight-receipt.md)。正式 I 集成仍为 `NOT_RUN`，准入为 `BLOCKED`。下文保留本次获批的连接、SQL 与执行范围。

2026-11-10（北京时间）只读回读阿里云控制台。上海 RDS 实例 `pgm-uf6hs61s4ln82yw1` 同时承载正式库 `zhiqiranxyz` 和开发库 `zhiqiranxyztest`。正式库绑定普通账号 `zhiqiranxyz`。公网主机 `pgm-uf6hs61s4ln82yw1ao.pg.rds.aliyuncs.com`，端口 `5432`，与控制台 SSL 保护主机一致。SSL 已开启且配置成功，服务器证书有效期显示至 2027-11-09 18:47:13。数据库 owner 及账号实际权限由本次 SQL 核对。

| 项目 | 准备结果 |
| --- | --- |
| 连接 | 当前本机 `psql 18.6`。主机、端口、库名、账号和 `verify-full` 已预填在 `zhiqiranxyz/.env.i01.local`。文件受 Git 忽略，权限为 `0600` |
| CA | 已核对本机 `zhiqiranxyz/.certs/ApsaraDB-CA-Chain.pem`，SHA-256 `2dc6de20eab8451cc779001466f42b5ed05e554bbf479de6f194c35a1bfbc436`，包含有效的上海地区 CA。真实握手时再验证服务端证书链和主机名。 [阿里云 TLS 连接说明](https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/connect-to-an-apsaradb-rds-for-postgresql-instance-over-ssl-connections) |
| 凭据 | 负责人只需在 `.env.i01.local` 的 `RDS_PREFLIGHT_PASSWORD=` 后粘贴正式普通账号 `zhiqiranxyz` 的原始密码，无需加引号或做 URL 编码。`DATABASE_URL` 保持现有无密码格式。密码通过仅本机用户可读的临时 `pgpass` 提供，结束后移除。 [PostgreSQL 密码文件](https://www.postgresql.org/docs/18/libpq-pgpass.html) |
| SQL | [formal-rds-preflight.sql](./formal-rds-preflight.sql)，SHA-256 `259de218f46a5e79f495a1e2ca4689f6be3781ff495b04a90deab049b8409a55`。只读事务检查库名、账号、主版本、主库状态及当前会话 TLS，再查库 owner、`public` 权限、非系统对象计数、指定角色属性和成员关系，以 `ROLLBACK` 结束 |

本机已校验配置、CA 和 SQL 摘要。用 PostgreSQL 17.5 的本地内存夹具验证原 SQL 会拒绝错误目标，七条目录查询也已单独在只读事务中跑通。正式 RDS PostgreSQL 18 的真实握手、账号登录和查询结果由获批后的预检确认。

请批准 Howell 从当前本机、通过现有白名单，以 `zhiqiranxyz` 登录同名正式库并执行上述 SQL 一次。建议从批准消息发出起 30 分钟内执行。范围仅包括 TLS 握手、登录和系统目录查询。业务表数据、DDL、建角色、赋权、样例事务和白名单变更均另行审批。连接失败时记录失败阶段；需要修改连接或白名单时提交具体差异。

获批后由 [预检入口](./formal-rds-preflight.py) 核对目标、CA 和审批 SQL 摘要，从连接建立起设置默认事务只读，启用 `psql -X -w` 和 `ON_ERROR_STOP`。单次连接超时 8 秒、锁等待 3 秒、SQL 语句超时 15 秒，整次运行最多 45 秒且受审批截止时间约束。入口默认只执行本机配置检查。正式执行须传入 `--execute`、`--approved-until` 和 `--approved-sql-sha256`。
