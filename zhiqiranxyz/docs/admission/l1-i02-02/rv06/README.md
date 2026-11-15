# RV06 原生 PostgreSQL 取证入口

候选固定为 `1822acc71a5d195ca374c0531c3b7bac1fff5639`。脚本使用候选冻结的 17 份初始化文件，通过三个固定连接控制引用写入与回收冻结的顺序，记录 `pg_blocking_pids`、双方事务结果、票据及终态。实测只在 `learn_i0202_rv06` 执行，使用独立 owner 与 collector 到期登录。连接 RDS 用既有私密配置和 `verify-full`。脚本无 OSS 端口，记录的 `deleting` 是冻结票据对应的数据库状态。

在已绑定本轮操作范围及时窗后，于仓库根执行。准入 JSON 必须包含 `candidateSha`、`mode`、`database`、`host`、UTC 格式的 `startsAt/runnerStopsAt/endsAt`、`diagnosticSha256` 与 `transportSha256`。两摘要分别取 `diagnose.mjs` 和 `psql.mjs` 原始字节。本机预演另登记 `socket`、`port` 与 `admin`。进程只把白名单字段写入 JSONL，临时口令仅保留于进程。

```sh
caffeinate -i node zhiqiranxyz/docs/admission/l1-i02-02/rv06/diagnose.mjs rds \
  .artifacts/learn-i02-02-independent-candidate <evidence.jsonl> <admission.json>
```

每轮记录清理回执。客户端异常退出时，从控制库先核对临时库 owner、库与角色的时窗标记以及活跃会话为零，再按本轮范围删除临时库和两个登录并读回复核。[执行回执](../../../execution/learn/L1-I02-02/attempt-16/report.md)

真实 OSS 补验使用 `oss/run.py`，由短期操作角色和回收角色分别处理当轮两个随机合成键，脚本把 RAM 策略、时窗和事件写入对应执行目录。数据库回收票据冻结后，回收角色删除固定键。读回 404 后，以原票据确认 `deleted` 并核对审计。引用先提交的样例单独证明仍可读取和回收权限拒绝，验证结束后由操作角色清理。

```sh
caffeinate -i python3 zhiqiranxyz/docs/admission/l1-i02-02/rv06/oss/run.py <新证据目录>
```

[真实 OSS 复验回执](../../../execution/learn/L1-I02-02/attempt-18/report.md) · 首轮 RDS 脚本快照（归档 `./archive/attempt-16-diagnose.mjs`）
