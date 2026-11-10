# L1-I01-03 正式 I 证据复核与归档

2026-11-10（北京时间）。`L1-I01-03` 与 `L1-I01` 均为 `DONE`。候选 `884a85bec72050d94a1e1c4df195fac63feb79df` 的正式资源准入为 `READY`，实测 `PASS_I`，4 个测试文件中 11 项全部通过，0 失败、0 跳过。执行负责人为 Howell，任务卡指定复核人为 Anray，本次证据复核由 Codex 完成。

[归档索引与 SHA-256](./receipt.json) · [正式入口回执](./evidence/formal-runner-receipt.json) · [Vitest 逐项原始结果](./evidence/formal-runner-vitest.json)

## 候选与执行范围

- 正式运行 ID 为 `a7ea90b325f2e79e7c3f1536`，验证 ID 为 `6dcf1103-bb01-4386-94c4-bd0ab8047d41`。runner 和本次 Git 复核均指向同一干净候选。F 的 359 项 Learn、21 项 www 和 58 组 HTTP 检查通过，绑定同 SHA 的 `L1-G-F PASS / READY`。该回执的放行范围为本候选的 L1-I01 F 前置。[F Gate](./evidence/f-gate.json) · [F runner](./evidence/f-runner-receipt.json) · [I 准入回执](./evidence/admission.json)
- 原始正式入口为 `LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L1-I01 --admission <run>/admission.json`。Node `v24.22.1`，默认用例超时 30 秒，较长的 RDS 用例在各自声明时限内执行，入口退出码 0。锁文件、源码、配置、套件、fixture 和探针摘要已登记。正式资源为同名 RDS 和私有 OSS `zhiqiranxyz`，上海 SAE 轻量版运行两个 Python ZIP 探针。运行批准时窗为 17:51:02.966 至 19:51:02.966，62 条探针记录均在窗口内。[运行日志](./evidence/formal-runner.log.txt) · [脱敏 SAE 原始记录](./evidence/sae-trace.jsonl)

## 逐项复核

断言与[资源准入清单 v2](../../../../admission/l1-i01/formal-preparation/resource-admission-v2.json)及同候选登记的四个文件一致。RDS 结果以正式 runner 对实际查询结果的断言为准，OSS 和 STS 结果另外逐条对照云端请求记录。

| 断言 | 预期与复核结果 |
| --- | --- |
| `L1I01-PRE-01` | **PASS**。错误 SHA、修改过的 Gate、fixture 模式、异库或异桶、缺少 OSS 批准、未批准 DDL 和过期时窗均在准入校验函数中被拒。五份分项授权回执的 SHA、运行 ID、范围摘要及起止时间一致。 |
| `L1I01-PRE-02` | **PASS**。正式库已有经审阅的 001–016 基线。同候选初始化 SQL 与该基线一致，独立管理员 TLS 复核 `84` 张表、`84` 张启用 RLS、`168` 个例程。以 `SET LOCAL ROLE learn_web_runtime` 执行只读引导查询，目录计数前后相同。[数据库状态](./evidence/rds-state.json) · [初始化和隔离回执](../../../../admission/l1-i01/formal-preparation/rds-isolation-and-resume-receipt.md) |
| `L1I01-RDS-01` | **PASS**。原生 PostgreSQL 使用核准 CA 并校验主机名，错误 CA 被拒。正式和开发 owner 跨库登录均返回 `42501`。八个运行角色均为 `NOLOGIN`、无超级用户或绕过 RLS 权限，仅具备正式库 CONNECT；Web 角色直读表、建表和建临时表均返回 `42501`。 |
| `L1I01-RDS-02` | **PASS**。不同 PostgreSQL 后端连接在 `REPEATABLE READ` 下分别设置 actor 和 surface，互不串用。强制回滚后复用连接的会话设置为空，另开 owner 连接查询不到合成账号。 |
| `L1I01-RDS-03` | **PASS**。实时枚举八个角色的函数授权，和批准的 93 对 role/function 一致。八角色均验证可调用指定函数、直读业务表被拒。Worker 当前租约代次可读，旧代次与已撤回来源返回 `42501`，回滚后另开连接核实账号和作业均无残留。[角色矩阵](./evidence/runtime-role-matrix.json) |
| `L1I01-OSS-01` | **PASS**。私有样例 HEAD 200，长度 27；GET 200，27 字节及 SHA-256 相符；Range 206，`bytes 0-5/27`，内容为 `L1-I01`。匿名、读角色授权范围外的 `deny/known.txt` 以及受限会话均返回 403。HEAD／GET／Range 请求 ID 分别为 `6AF2EA33F743623733B49721`、`6AF2EA33BEFF4434309B91E7`、`6AF2EA3380D9593733F2FC7B`。 |
| `L1I01-OSS-02` | **PASS**。四个固定键初查均为 404，仅两个样例 PUT 200。取消与分片上传分别初始化，分片上传成功写入一片；两次中止均返回 204，原上传 ID 随后均为 `404 NoSuchUpload`，两目标对象均为 404。 |
| `L1I01-OSS-03` | **PASS**。真实无效凭据返回 `403 InvalidSecurityToken`，受限会话返回 `403 AccessDenied`，均无重定向或样例字节。本机适配器先成功读取，再注入 `ETIMEDOUT`，只返回脱敏的 `OSS_REQUEST_FAILED`，没有回退到缓存字节或公开 URL。 |
| `L1I01-OSS-04` | **PASS**。只删除两个经归属复核的精确样例键，均为 204。版本控制查询显示未启用。清理及复核为不同 STS 会话，后者逐键确认四个固定键均返回 `404 NoSuchKey`。 |
| `L1I01-STS-01` | **PASS**。两个上海 SAE 探针均通过各自的 RRSA 身份换取凭据，互换角色返回 `401 AuthenticationFail.NoPermission`。错误 audience、subject 和缺少 token 挂载在探针内校验拒绝，且未回退取证。 |
| `L1I01-STS-02` | **PASS**。同一旧凭据到期前读取 200，到期后 `403 SecurityTokenExpired`，从挂载 token 换取不同凭据后读取 200。两个成功响应的归属标记和内容摘要一致。另有受限会话拒绝和缺失挂载拒绝作对照。 |

STS-02 使用真实到期时间 18:11:11，以下为北京时间。

| 对照 | 时间 | OSS 实测 | 请求 ID |
| --- | --- | --- | --- |
| 同一凭据到期前 | 17:56:11.518 | 200 | `6AF2EA3B7790E43437DC762A` |
| 同一凭据到期后 | 18:11:13.072 | 403 `SecurityTokenExpired` | `6AF2EDC1B600103234FAEF03` |
| 换取新凭据后 | 18:11:13.243 | 200 | `6AF2EDC1EDD5C33636030C5C` |

## 清理回执

| 项目 | 复核结果 |
| --- | --- |
| RDS | 18:15:53 至 18:16:00，另开 TLS 只读会话确认本轮账号、目标、作业及指定测试日志标记无残留，八个 `NOLOGIN` 角色及双向数据库隔离仍有效。会话以 `ROLLBACK` 结束，退出码 0。[独立对账日志](./evidence/rds-final-reconciliation.log.txt) · [对账脚本原件](./evidence/reconcile-rds.py) |
| OSS | 在 `learn/i01/l1-i01-20261110-01/` 下，`owned/fixture.txt` 和 `deny/known.txt` 删除返回 204。新的操作会话复核这两个键及 `owned/cancel.bin`、`owned/multipart.bin` 均为 `404 NoSuchKey`。[清理与复核原始事件](./evidence/sae-trace.jsonl) |
| SAE | 当轮控制台复核记录中，`learn-i01-read` 与 `learni01ossops` 的运行实例数均为 0。[当轮执行回执](./evidence/formal-i-expiry-execution.json) |
| RAM | 仅涉及四键的 `learn-i01-run-2749e01` 临时策略已从 `learn-i01-oss-ops` 解除，操作角色授权表为空。[临时策略](./evidence/temporary-oss-policy.json) · [解绑后截图](./evidence/ram-authorization-table-empty.jpg) |
| 本机 | 当轮临时数据库凭据文件已删除，复核时确认该路径不存在。 |

本次离线归档保留 19 份原始证据的字节和摘要。准入反例以实际执行的校验函数为证，原 runner 未单独输出外部调度计数。数据库会话 ID 和服务器版本由测试查询，原报告保留断言结论。SAE 停机以当轮执行回执为证。中央应用认证、独立安全归档和应用部署属于发布准备。

移交 `L1-I02` 开展线下真实业务、安全与故障联调。阶段 `L1-G-I` 为 `NOT_RUN / NOT_ASSESSED`，待 `L1-I02` 提供结果后评审。[实施计划](../../../../ZhiqiranXYZ学习应用开发实施计划.md#task-l1-i02)
