# L1-I02-02 A–C 真实联调审批单

执行候选 `69d028df48dfbb07efc7d38aebec1588e7c1e2a9`，以 `23f1dfda29704bf5a89cd76768cad8b00b356fe0` 为基线。总计划 SHA-256 为 `d4643ff922132e0ba51c6e04269db6c2fc398080e15416e7ee9f9ace569c3e7c`。同 SHA `L1-G-F PASS / READY` 已复核，正式准入 `BLOCKED`，A 批最新为 `FAIL_I`，B、C 为 `NOT_RUN`。[逐项断言](./assertions.md) · 可逐文件核对的审批索引（归档 `./approval-index.json`） · 候选执行计划（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/plan.json`） · [本机与 F 回执](../../execution/learn/L1-I02-02/attempt-02/report.md)

L1-I02-01 前序绑定到 `23f1dfd` 实测 `PASS_I` 和清理 `PASS`。独立入口校验前序总回执和正式 runner 回执的原始摘要，同时要求当批有匹配本候选和配置的 L1-I01 准入回执。[前序实测及清理](../../execution/learn/L1-I02-01/attempt-10/report.md)

A 批重跑结果为 `FAIL`，清理及独立复核通过。B、C 待各自批准。[A 批重跑回执](../../execution/learn/L1-I02-02/attempt-04/report.md) · [首次执行回执](../../execution/learn/L1-I02-02/attempt-03/report.md)

A 批已在 RV07 修复候选重跑，结果为 `FAIL_I`，清理复核通过。[A 批正式回执](../../execution/learn/L1-I02-02/attempt-06/report.md) · [候选与审批](./rv07-a-retry.md)

候选 `cf96f17` 按计划 `46d0c93a` 的 A 批正式结果为 `FAIL_I`，清理与独立复核为 `PASS`。B、C 待各自批准。[实测与清理回执](../../execution/learn/L1-I02-02/attempt-08/report.md) · [A 批新候选和重跑时窗](./rv07-timeout-a-retry.md)

候选 `0f8698f` 按计划 `7ab548a8` 的 A 批结果为 `FAIL_I`，清理和独立复核为 `PASS`。RV07 管理端列表回读通过，首份 PDF 登记 2 页。管理端取页返回 JSON，DOCX 和 ZIP 未执行。B、C 待各自批准。[实测与清理回执](../../execution/learn/L1-I02-02/attempt-10/report.md) · [A 批审批与时窗](./rv07-readback-a-retry.md)

A 批管理端取页修复候选 `c89cd5f` 已绑定同 SHA F Gate，待批准新时窗。[A 批审批与时窗](./rv07-png-a-retry.md)

## 批次与固定样例

OSS 目标是上海私有 Bucket `zhiqiranxyz`。完整键等于 `learn/i02/l1-i02-02-01/<小写批次>/` 加表中固定文件名。固定原件共 9 个，预留生成件 6 个。每个输入至多 1 MiB，每个产物至多 8 MiB，且仍受应用本身限额；每批键数给出的硬上限至多 48 MiB。用例只创建合成记录，最多两门科目、两个在课班和一个授权结课班，争用使用两个独立 SQL 连接。

| 批次 | 断言与临时库 | 固定上传 | 运行时生成 |
| --- | --- | --- | --- |
| A | RV01、RV02、RV07。`learn_i0202_a`；4 个临时 DB 登录。 | `preview-a.pdf`、`preview-b.pdf`、`preview.docx`、`preview-encrypted.pdf`、`preview-invalid.pdf` | `learner.zip` |
| B | RV03、RV04、RV05。`learn_i0202_b`；5 个临时 DB 登录。 | `file-a.txt`、`file-b.txt` | `derived-old.pdf`、`derived-current.pdf`、`package-old.zip`、`package-current.zip` |
| C | RV06、RV08、RV09 的适用片段。`learn_i0202_c`；4 个临时 DB 登录。 | `shared.txt`、`replacement.txt` | `package-current.zip` |

A／B／C 各有 1 项 PRE 与 3 项正式用例。B 增设只读取两个生成 PDF 的转换身份，供独立预览审批。最终范围为 15 个键、13 个临时登录，取代草案中的拟用上限。源文件路径、MIME、字节数、完整 SHA-256 和输出槽位以索引及固定样例清单为准。输出实际摘要随批次记录。样例清单（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/fixtures.json`） · 完整范围（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/scope.json`）

## SQL 与权限

各批复用固定 001–016 和 `permissions.sql`。每批包括 `preflight.sql`、`provision.psql`、`initialize.psql`、`verify-scratch.sql`、`audit.sql`、`cleanup.sql`、`reconcile.sql` 和对应种子 SQL。审批索引还覆盖正式用例内的参数化 SQL 源码。命令、样例和策略均以本页的候选和总计划 SHA-256 为准。

| 批次 | SQL 集合 SHA-256 | OSS 策略模板 SHA-256 |
| --- | --- | --- |
| A | `51955aed858da1023cee0fe4a21ceaaf032bec33bcd1f54824d9e6f966270688` 只读预检（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/preflight.sql`） | `e7b54409b92e4b7499ea406cb0bfa79201873393f384c7ea87d546d18c86a13a` 策略原文（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/oss-a.json`） |
| B | `a83f39170d08caf781e46d03f4b1deced2ee9711825f6ebc90d6f3691989443b` 只读预检（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/B/preflight.sql`） | `df0b4bccac093999d8e4cd24aac03d8ee8448cd7d3702e61b914ddd95c2ee630` 策略原文（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/oss-b.json`） |
| C | `ec5f07a3a25f67b3d1f1be91d531068cfec7ed0edc8998638887a15b964390d6` 只读预检（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/C/preflight.sql`） | `5977fcce1d1005a8b23ee6ab1b57d656b24445332700e1fb652bcf3a08f5effa` 策略原文（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/oss-c.json`） |

- **A 批。** 建库与角色（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/provision.psql`） · 初始化（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/initialize.psql`） · 空库复核（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/verify-scratch.sql`） · 审计（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/audit.sql`） · 清理（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/cleanup.sql`） · 独立复核（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/A/reconcile.sql`） · 种子（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/seed-ac.sql`）
- **B 批。** 建库与角色（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/B/provision.psql`） · 初始化（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/B/initialize.psql`） · 空库复核（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/B/verify-scratch.sql`） · 审计（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/B/audit.sql`） · 清理（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/B/cleanup.sql`） · 独立复核（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/B/reconcile.sql`） · 种子（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/seed-b.sql`）
- **C 批。** 建库与角色（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/C/provision.psql`） · 初始化（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/C/initialize.psql`） · 空库复核（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/C/verify-scratch.sql`） · 审计（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/C/audit.sql`） · 清理（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/C/cleanup.sql`） · 独立复核（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/C/reconcile.sql`） · 种子（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/acceptance/i0202/sql/seed-ac.sql`）

- **RDS。** Howell 从本机既有白名单使用 `verify-full`。由独立非生产角色管理员在维护库 `postgres` 核对 TLS、版本、临时名称和 8 个既有 `NOLOGIN` 角色，查询正式／开发两库的 CONNECT 权限。建库、建临时登录、角色成员资格授予与撤回均限当批。临时库 owner 初始化和写入合成样例。Web、打包、文档、转换、回收只以本批低权登录进入临时库，再 `SET LOCAL ROLE`，并实测直接查业务表被拒绝。SQL 不修改正式／开发两库或 8 个既有角色本身，也不读取这两库的业务表。
- **OSS。** 操作角色可读当批全体精确键、上传固定原件、按归属删除当批精确键，并查询桶版本状态。Web 仅按需读。A 转换可读 5 个源文件，打包可读 DOCX 并写单个 ZIP。B 转换、打包可读 2 个生成 PDF，文档只写这两个 PDF，打包只写两个 ZIP。C 打包读两个固定输入并写一个 ZIP，回收角色仅在取得票据后可删除 `shared.txt`。私有上传，禁止覆盖和桶枚举，权限不含 ACL、改版本设置或分片。运行时生成键只映射到声明的输出槽，记录写入意图、确认结果、字节数和摘要。
- **RAM／STS。** 先复核非生产签发用户 `zhiqiranxyztest` 的现有授权和密钥。只创建、绑定和清理由当批模板列名的角色、策略及该用户的 `sts:AssumeRole` 权限。唯一模板变量 `${ENDS_AT_UTC}` 取当批批准截止，替换后另存摘要。若为签发临时创建一个用户 AccessKey，签发后立即删除。短时 STS 有效期覆盖对应操作且截止于批准窗口，按身份分开存入本机 `0600` 文件。转换子进程仅接收输入字节。已有 RDS/OSS 用量可能产生请求、流量及临时数据费用。此次申请无 SAE、ECS、镜像、部署或发布操作。

## 时窗与退出

每批 60 分钟，按 A→B→C 单独记起止及清理回执。建议前 10 分钟预检和准备，runner 最多 30 分钟，最后至少留 20 分钟清理。用户可一次批准三批并指定各自北京时间起点，也可逐批批准。上一批清理复核前暂停启动下一批，超时或先决条件不符时停下并登记。

1. 在任何业务写入前先通过 RDS 只读预检。确认当批 RAM 名称可用后，按模板取得签名预检权限，证明桶版本控制为 `DISABLED` 且所有精确键初始签名 HEAD 为 `404 NoSuchKey`。保留响应时间及请求 ID。任何键已存在、版本状态不明、TLS 或角色隔离不符时停止数据面操作。
2. 运行当批建库、初始化和空库校验，用禁止覆盖的私有上传写入已验摘要的输入。按批准消息封存当批窗口、SQL/范围摘要、预检、F Gate、前序回执、CA 指纹和秘密文件位置。独立入口先校验整个包，之后正式 PRE 再验证各身份的 TLS、运行角色、输入字节和输出初始缺失。Runner 从干净的候选 `apps/learn` 启动，命令为 `LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L1-I02-02 --admission "$i0202_admission_file"`。
3. 到 runner 停止点或出现失败后停止发起请求，收束进程和数据库会话，导出脱敏审计、精确键的对象写入台账及作业状态。遇到请求结果未知，以记录的身份、键、请求 ID、SHA-256、数据库状态及云审计只读对账。用归属标记和只读证据认领临时库、角色和样例，归属未确认时登记并暂停清理该项。
4. 删除已确认归属的当批对象，并用尚有效的独立读会话逐键确认签名 HEAD 为 `404 NoSuchKey`。关闭临时库客户端，用带归属校验的清理 SQL 删除临时库和临时登录。另开只读会话复核临时资源缺失、双向 CONNECT 隔离及原 8 个角色。解除并删除当批 RAM 授权和临时策略／角色，复核无残留的 AccessKey、授权和角色；用旧 STS 对当批已清键验证撤权，记录明确拒绝。移除本机秘密和样例临时文件，保留脱敏回执。
5. 仍待单独安排的目标片段为真实测试 SSO 和会话切换、目标浏览器的 hydration／缓存、目标 Linux 转换及超时边界，以及 RV09 的 GitHub／Flow 签名事件和非生产目标交付／回退。此次窗口只申请本机 runner 接入真实非生产 RDS／OSS。目标片段与总 `L1-G-I` 保留 `NOT_RUN`。

## 批次准入材料的签发

批准后把当批用户授权、实际预检、TLS CA 及秘密文件指针写入私有运行目录。根回执的 `releaseScope` 为 `L1-I02-02/<批次>`，`configDigest` 绑定 manifest，`environmentDigest` 绑定固定 scope 摘要和批次。两份前序回执按候选内的固定摘要引用。证据还需附当批校验后的 L1-I01 回执和候选 F Gate，摘要按文件原始字节计算。根回执、manifest 和预检的字段校验见独立入口。准入校验（归档 `../../../../.artifacts/learn-i02-02-candidate/zhiqiranxyz/apps/learn/scripts/i0202-admission.mjs`）

批准时请引用候选 `69d028d`、计划摘要 `d4643ff9`、所批准的批次及每批的北京时间起点。仅在该范围及时窗内操作。
