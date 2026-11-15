# N-B 与 N-C 真实验证准入

2026-11-12。独立候选以 `c89cd5f` 为父提交，沿用正式 I 入口的候选、前序、时窗、TLS 和测试结果校验。测试执行次序、角色和对象键均由冻结计划确定。

| 切片 | 注册的断言顺序 | 临时 RDS 库和登录 | OSS 固定对象 |
| --- | --- | --- | --- |
| N-B | PRE → RV03 → RV05 | `learn_i0202_nb`，owner、web | `learn/i02/l1-i02-02-independent/n-b/` 下的 `file-a.txt`、`file-b.txt`。Web 只读 |
| N-C | PRE → RV08 → RV09 → RV06 | `learn_i0202_nc`，owner、web、worker、collector | `learn/i02/l1-i02-02-independent/n-c/` 下的 `shared.txt`、`replacement.txt`、`package-current.zip`。Worker 读取输入并写唯一 ZIP。Collector 仅删除 `shared.txt` |

运行时账号只连接指定临时库。PRE 确认 TLS、登录与 `SET ROLE`、正式及开发库连接拒绝、应用角色直接读表拒绝、空库标记、输入 SHA-256 和输出槽不存在。RV05 复用 RV03 在同轮建立的发布计划。RV09 在 RV06 回收前运行，使用进程内合成登录和真实数据库，覆盖其范围和 SSR 子项。RV08 本切片验证 Worker 数据库连接重建，独立 Worker 进程恢复另有验证义务。

候选入口、冻结材料和摘要见 提交审阅索引（归档 `./independent-request.json`）。原候选的 A、B、C 审批不适用。新入口只接受 `L1-I02-02/N-B` 或 `L1-I02-02/N-C`，完整执行该切片后写入 `PASS_I_SLICE`。

## 按切片准备时窗和环境

1. 分别核定候选 SHA、`plan.json` 和 `scope.json` 的摘要、切片名与确切开始/结束时间。建议每个窗口最长 60 分钟，runner 预算最多 30 分钟，末尾至少 20 分钟用于清理。分别填写窗口，不能由一个切片推导另一个切片的批准。
2. 在该窗口执行候选中对应的 `sql/B` 或 `sql/C` 的 `preflight.sql`。沿用批准的上海 RDS 和 `verify-full`，核对 CA 与主机名。以操作身份对私有 OSS 桶核对版本控制状态为 DISABLED，并对本切片全部固定键逐项 HEAD 确认不存在。保存原始脱敏读回作为 preflight 回执的依据。
3. 按切片提交 `oss-b.json` 或 `oss-c.json`，把 `${ENDS_AT_UTC}` 统一渲染为已批准的 UTC 截止时间。逐项核对角色信任、执行身份、策略摘要和固定 ARN。只以操作身份写两个固定输入。运行时 STS 到期必须晚于 runner 停止点、且不超过窗口结束。准备 `0600` 秘密文件，按角色放入临时 DB 密码及运行时 OSS 凭据。
4. 用对应 `provision.psql` 创建有标记的临时库与登录。按 `initialize.psql` 安装冻结 SQL，再用 `verify-scratch.sql` 核对 RLS、空库和权限。为 provision 提供 `I0202_LOGIN_EXPIRES_AT`（窗口截止时间）与该切片实际需要的 `I0202_OWNER_PASSWORD`、`I0202_WEB_PASSWORD`、`I0202_WORKER_PASSWORD` 或 `I0202_COLLECTOR_PASSWORD`。为 initialize 提供 `I0202_SQL_DIRECTORY`，指向冻结候选的 `db/initialization` 绝对路径。业务种子由用例在 PRE 之后装入。操作和验证时分开使用管理员、临时 owner 与运行身份。

## 准入文件字段

下面是实际入口的文件约定。记录真实授权和前置验证后填写。候选测试中的合成批准只用于离线验收。

| 文件 | 字段 |
| --- | --- |
| approval | `result=APPROVED`，`task=L1-I02-02`，`candidateSha`，`batch=B 或 C`，`slice=N-B 或 N-C`，`startsAt/endsAt/runnerStopsAt`，`planSha256/scopeSha256`，`actions` 取冻结 scope |
| preflight | `batch/slice`，`result=PASS_APPROVED_SCOPE_READONLY`，`database/bucket`，`versioning=DISABLED`，`initialAbsent` 为 scope 中顺序一致的对象键 |
| manifest | `batch/slice/candidateSha`、三个窗口字段、`planSha256`，及 `approval/approvalSha256`、`preflight/preflightSha256`、`previous/previousRunner`、`ca/caSha256`、`secrets`。路径相对根 admission 文件所在目录 |
| L1-I01 回执 | `id=L1-I01`、`result=DONE`、`sha/batch/environmentDigest/configDigest/localBundleDigest`、`resourceVerification=PASS_APPROVED_SCOPE_READONLY`、`predecessorSha256`。绑定本轮前置证据和历史 L1-I02-01 回执 |
| 根 admission | `version=1/task/stage=I/candidateSha`，`releaseScope=L1-I02-02/N-B 或 L1-I02-02/N-C`，`environmentDigest=sha256(JSON.stringify({scopeSha256,batch}))`，`configDigest=sha256(manifest 文件)`，`i0202={manifest,localBundleDigest}`，`receipts` 含同 SHA L1-G-F 和本切片 L1-I01，均带 `result/sha/evidence/evidenceDigest`。L1-I01 引用另带三个环境及候选摘要 |
| secrets | `passwords` 按 owner、web 等登录角色映射。除 owner 外，`oss` 各角色含 `accessKeyId/accessKeySecret/securityToken/expiresAt` |

所有摘要均取文件原始字节。前序文件使用冻结的 `acceptance/i0202/predecessor`。在独立候选的 Learn 应用目录运行以下入口。

```sh
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L1-I02-02 --validate-only --admission /absolute/path/admission.json
LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L1-I02-02 --admission /absolute/path/admission.json
```

`--validate-only` 只核对本地材料。真实运行由 manifest 选择唯一切片。保留 runner 回执、精确断言集、已执行步骤、对象操作账本和异常日志，按停止点中止。随后退出所有连接，用 `audit.sql` 导出脱敏审计，再按操作账本删指定键、以 `cleanup.sql` 清理临时库和登录、以 `reconcile.sql` 核对缺失与两库隔离。独立复核策略解绑和删除、旧 STS 拒绝以及对象缺失。清理未确认时记录实际状态并停在复核环节。

两个切片都需要各自的真实前置与时窗。RV04、RV07、真实 SSO、浏览器、Flow、目标回退、Worker 进程重启及最终整批结论按各自范围验收。

2026-11-12 实测更新。N-B 同候选防休眠复验取得 PASS_I_SLICE，清理 PASS。N-C 的 PRE、RV08、RV09 通过，RV06 的锁阻塞观测断言失败，清理 PASS。[N-B 复验](../../execution/learn/L1-I02-02/attempt-15/report.md) · [首轮与 N-C](../../execution/learn/L1-I02-02/attempt-14/report.md)。
