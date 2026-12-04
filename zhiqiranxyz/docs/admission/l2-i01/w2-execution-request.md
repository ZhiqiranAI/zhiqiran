# L2-I01 W2 只读预检与分步授权送审

> 共享实例历史回执。该轮只读预检按实际结果留档。后续准入的 RDS 基础服务采用 **PASS（人工验收）**，旧预检窗口退出安排。 [基础服务验收](../aliyun-foundation-acceptance.md) · [现行开发范围](./README.md)

**现上海共享 RDS `NO_GO`，已停在只读预检。** 候选 `00ae01c427b250fb1481cb51d19f34f50384760e`，同 SHA L2-G-F `PASS / READY`（仅 F）。用户已审通过 W2 SQL 并批准本轮只读预检。核对了 12 份送审 SQL、演练 runner 和 59 份候选 SQL。送审摘要清单 SHA-256 为 `9c2600bfc4e57461993e5708a038f2df9e06d112f39648a4c612dc8711fd8956`。W2 变更和真实 I01 均为 `NOT_RUN`。 [同 SHA Gate](../../execution/learn/L2-G-F/attempt-05/gate.json) · [W1 回执](./w1-inventory.json) · [送审 SQL 摘要](./w2-sql/review-sql.sha256) · [本轮只读回执](./w2-readonly-preflight.json)

## 2026-11-17 09:11:34–09:13:36（北京时间）

| 预检项 | 实测与止步判断 |
| --- | --- |
| 私网 `verify-full` | 控制面确认 `pgm-uf6hs61s4ln82yw1.pg.rds.aliyuncs.com:5432` 在上海 `vpc-uf6gx92lamuioxhl9i93l` / `vsw-uf6xipgberiuwxkrqcoc4`，实例 SSL 开启。本机解析到私有地址，但连接超时。计划执行主机的私网路径、证书链和主机名校验待测。系统目录由既有开发库公网入口单独读取，已通过 `verify-full` 和 TLS 1.3。 |
| 既有库 `PUBLIC CONNECT` | 在开发库 `zhiqiranxyztest` 以 PostgreSQL 18.6 `REPEATABLE READ READ ONLY` 事务读取并 `ROLLBACK`。`postgres` 可连接，`datacl` 为空，默认 ACL 向 `PUBLIC` 授予 `CONNECT` 和 `TEMPORARY`。正式库、开发库和 `rdsadmin` 的 `PUBLIC CONNECT` 均为 `false`。已审核的 `04-cross-db.sql` 包含维护库 `postgres`，其当前 ACL 会使新 I01 角色违反隔离条件。 |
| 既有跨库路径 | 开发 owner `zhiqiranxyztest` 对正式库的有效 `CONNECT=false`，正式 owner 对开发库也为 `false`。另一个现存登录 `zhiqiranxyztestnew` 对正式库有效 `CONNECT=true`，拥有通向 `pg_rds_superuser` 的直接 `SET` 成员关系。目录检查亦显示它具有切换到正式和开发 owner 的有效 `SET` 路径，并保有旧 Learn 运行组的 `ADMIN OPTION`。这些是系统目录结果。未使用该高权限登录、切换角色或登录正式库。 |
| 管理员与拟建对象 | 当前只读身份 `zhiqiranxyztest` 是开发库 owner，`CREATEDB=false`、`CREATEROLE=false`。控制面将 `zhiqiranxyztestnew` 标为 `Super`，目录显示 `CREATEDB/CREATEROLE/BYPASSRLS=true`。该现存共享高权限身份未登记为 W2 执行人。实例的指定执行账号、从计划主体到管理员的授权关系和新角色 `ADMIN OPTION`/owner `SET` 能力仍待确认。本次目录中两个拟建库和 `w2i01_*` 角色均为 0。 |

**解除停止条件**需要确认后续目标与权限边界。继续用当前共享实例时，既有 `postgres` ACL 和跨库管理员路径应先按独立变更单评估和审核，再只读复核。同一 SQL 包若用于另选的上海非生产实例，仍需重新核对实例及维护库 ACL、私网连接、管理员与候选绑定。下列日期是送审提案，当前 `NO_GO` 对所有写入步骤有效。 [跨库预检 SQL](./w2-sql/04-cross-db.sql) · [当前授权记录](./authorization-request.json)

## 拟议窗口与操作范围

全部使用北京时间（UTC+08:00）。计划操作者、复核者和授权单号待填写。**2026-11-18 10:00–10:30** 拟作目标和隔离复核窗口，须先确认实际目标和允许探测的 VPC 内执行主机。仅提请回读该目标的数据库 ACL、角色和 `pg_stat_ssl`，确认只读核查身份与拟执行管理员的连接及权限。私网 `verify-full`、既有库 ACL、跨库路径与指定管理员须全部复核通过，才能启用下列候选窗口。

**2026-11-19 14:00–16:40** 为 W2 可选执行窗口，需逐项授权。实际审批若晚于该日期或窗口截止，重新排期。既有库、实例全局 ACL/参数和共享网络策略不在此窗口范围内。

| 时间 | 待单批授权 | 限定动作与检查点 |
| --- | --- | --- |
| 14:00–14:20 | 再确认只读源和管理身份 | 同 SHA/摘要复测，确认私网 FQDN/CA、会话角色、数据库名和隔离回执。检查维护库及其他可连接非模板库的 `PUBLIC CONNECT`。任一失败或未知，当次停止。 |
| 14:20–14:40 | `explicit-sql` 建库和预置角色 | 在批准实例的 `postgres` 执行 `01–03`。仅限 `01-roles.sql` 列明的角色及 `zhiqiranxyz_l2_i01_learn`、`zhiqiranxyz_l2_i01_tool` 两库，建库时关闭连接，两库各自 owner，运行登录 `NOLOGIN`。保留逐条结果；提交状态未知先查目录。 |
| 14:40–15:40 | `explicit-sql` 跨库核验、临时迁移身份和前向 SQL | `04` 通过后才执行 `05/06`，仅启用批准的两条临时迁移身份。记录双空库基线。Learn 按 `001–049` 和 `07`，Tool 按共享账本、Tool `001–008` 和 `08`，逐文件绑定摘要和结果。失败或超窗停止，保留 049 和已确认状态。 |
| 15:40–16:05 | `explicit-sql` 最小权限核验及收口 | `verify-runtime.sql` 双库核验通过后，在明确批准下用 `09` 为列定运行账号授目标库 `CONNECT`，此时仍为 `NOLOGIN`。复跑 `04`，用 `close-migrators.sql` 收回临时迁移入口并查残余会话。运行 `LOGIN` 或接入进程须另批。 |
| 16:05–16:25 | `private-storage-and-identity`，可独立顺延 | 精确批准桶 `zhiqiranxyz`、环境 ID、私有前缀、完整对象键、样本字节摘要及 OIDC/STS 主体。按清单对指定键授权或安装经批准的合成 PDF，回读对象摘要。整桶 ACL、跨前缀授权、覆盖和删除分别保留待审。 |
| 16:25–16:40 | 收口与按需 `backup-and-rollback` | 汇总迁移、角色、归档和待办。若前置明确批准隔离止损，可在本窗口内触发 `10-quarantine.sql`，只关闭这两库和本轮登录，回读残余会话，保留对象、数据和权限围栏。旧快照恢复、对象清理及会话终止另审。 |

W2 不含构建登记部署或真实联调。W3 还需两个测试账号、唯一获准注销会话、四个 HTTPS Origin、实际批准原件及课程绑定、全单元交付和探测证据，届时另定窗口。W4 的恢复目标、备份/对象清单、动作、触发和窗口也保留待批。八项操作授权继续为 `NOT_GRANTED`。 [目标草案](./i01-target-draft.json) · [SQL 执行顺序](./w2-sql/README.md)
