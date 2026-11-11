# L1-I02-01 A1 只读预检

2026-11-11，北京时间 08:05:14.603 至 09:05:14.603 的 A1–A5 时窗获批。候选为 `2cd1fcef4a7028953a23d2e3c627e52351a3e6b3`，SQL 计划 SHA-256 前缀为 `6dab27e4`。A1 通过。[机器回执](./a1-receipt.json)

- RDS 经现有白名单以 `verify-full` 连接同一非生产实例的 `postgres` 控制库，执行审定的 `preflight.sql`。PostgreSQL 18.6 返回 `I0201_SCOPE_CLEAR` 并回滚只读事务。临时库及三个临时登录名未占用，既有两库双向 CONNECT 隔离通过，八个运行角色满足预检条件。管理员有 `CREATEDB`、`CREATEROLE`，并对 Web／Worker 角色有 `ADMIN OPTION`。
- 阿里云 OpenAPI 调试工具使用当前控制台会话完成签名读请求。上海私有桶 `zhiqiranxyz` 的 `GetBucketVersioning` 返回 200，版本配置未启用，OSS 请求号为 `6AF3B3E5C3CC073935AAE541`。固定原件和 ZIP 键的 HEAD 均返回 404 及 `0026-00000001`，请求号分别为 `6AF3B3D05535CD3535AFC162` 与 `6AF3B3B9FE8E0136315817A1`。
- STS 调试页的 `GetCallerIdentity` 确认当前会话为阿里云主账号，`AssumeRole` 的角色列表无可用项。既有 `learn-i01-oss-ops` 角色信任 SAE OIDC 主体。A3 所需的非生产签发身份尚未就绪，未生成 STS 凭据。

正式准入为 `BLOCKED`，当前候选的 I01 前置回执仍待新库与运行身份核验。A2 和 A4 为 `NOT_RUN`，本轮没有创建需 A5 清理的资源。下一步在获批时窗内使用已授权的非生产 RAM 签发身份获取 A3 的两套受限 STS，再推进临时库与正式链路。[审批范围](../../../../admission/l1-i02-01/README.md)
