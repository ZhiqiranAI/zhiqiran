# RV06 上海 RDS 两种顺序定向取证

2026-11-12（Asia/Shanghai）。候选 `1822acc71a5d195ca374c0531c3b7bac1fff5639` 的 17 份初始化文件按冻结摘要核对。使用现有上海非生产 RDS PostgreSQL 18.6、`verify-full`、一个临时库、两个到期登录和三个固定会话，执行结果为 `PASS_RV06_DB_DIAGNOSTIC`。执行窗口 19:00:35–19:45:35，runner 截止 19:25:35，清理于 19:05:04 复核通过。[绑定时窗](./evidence/rds-psql-admission.json) · [原生 psql 事件](./evidence/rds-psql.jsonl)

| 顺序 | 两方事务 | 数据库对象终态 |
| --- | --- | --- |
| 引用先提交 | 新增引用事务提交，回收事务等待引用事务，随后提交并返回空结果。观测到 blocker 21489。 | `ready`，新增引用 1，无删除票据，原 SHA-256 一致。 |
| 回收先冻结 | 回收事务提交并登记票据。新增引用等待回收事务，随后收到 `OBJECT_FROZEN`（SQLSTATE `23514`）并确认回滚。观测到 blocker 21672。 | `deleting`，票据为 `deleting`，新增引用 0，无保留引用，原 SHA-256 一致。 |

两组事务均为 `read committed`，实际登录不能连接正式或开发业务库。两组均通过 `pg_blocking_pids` 确认预期阻塞方。引用先提交时，观测角色读取的 `wait_event_type` 为 null，保留实测值。临时库、两个登录和连接均已确认清除。实体 OSS 保留/删除与最终 `deleted` tombstone 本轮为 `NOT_RUN`，需随正式适用切片验证。

首轮 Node 驱动在已有两个会话参与争用后因 socket 写异常退出，collector 终态未知。通过控制库按当轮所有权标记补清理并读回。第二轮在会话预连阶段遇到 `CONNECT_TIMEOUT`，自动清理复核通过。改用原生 `psql` 后，本机原生 PostgreSQL 与上海 RDS 分别完成两种顺序。历史 N-C 缺少阻塞观测的原因仍为 `UNCONFIRMED`。[首轮记录](./evidence/rds.jsonl) · [首轮补充清理](./evidence/rds-first-cleanup.json) · [预连尝试](./evidence/rds-retry.jsonl) · [本机原生 psql 对照](./evidence/local-psql.jsonl)

N-B 原 `PASS_I_SLICE`、N-C 原 `FAIL` 和原清理回执保留。A 批未重跑，D1-0 保持后置。ECS 源码候选 `170ea10` 与准入草案已准备，ECS 镜像、时窗及实际部署待落实。L1-G-I 为 `NOT_RUN`。[ECS 候选与准入](../../../../admission/l1-i02-02/ecs/README.md)
