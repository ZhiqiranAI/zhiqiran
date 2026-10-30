# 正式归档、维护与隔离恢复入口（L1-F08-01 attempt-02）

本轮为F实现及本地受控验收。正式入口已组装，未启动真实PostgreSQL工具、RDS/OSS/OIDC、SAE持久卷、镜像或外部调度。GF-001/002在本轮F范围关闭；GF-003未关闭，L1-G-F仍FAIL/BLOCKED，不能据此进入I或发布。原attempt-01和G-F审查回执保持原字节，仅代表原范围。

## 进程、身份与存储

Web及现有Worker的`runtimeDatabase(real)`现在走`configuredProductionDatabase`，在SQL事务前注入正式归档。新增独立管理入口`node scripts/production-operations.mjs`加载已构建的`.output/package-worker/operations-admin.mjs`；与Web/ZIP作业同镜像、不同启动进程和身份，不自动随Web启动。Docker只登记安装PostgreSQL客户端和复制入口/permissions，未执行构建；I须选择已审核的Debian兼容Node22基础镜像、固定工具版本并验证镜像。

所有正式进程必须显式配置`LEARN_ADAPTER_MODE=real`及既有HTTPS/Origin/CSRF、RDS/TLS和OSS/OIDC配置；拒绝fixture、NODE_OPTIONS、静态云密钥和默认凭据回退。下列配置无默认生产位置，不从`.env`自动读取：

| 配置 | 约束 |
| --- | --- |
| `LEARN_SECURITY_ARCHIVE_DIRECTORY` | 规范化绝对路径、真实路径无符号链接别名、0700；同一物理DB的所有请求/Worker/维护进程共同挂载，不能放在业务备份或容器临时盘内 |
| `LEARN_SECURITY_ARCHIVE_STORAGE_ID` / `LEARN_SECURITY_ARCHIVE_SHARED=true` | 独立卷登记ID及显式共享声明；卷内0600身份文件绑定ID和物理DB指纹，不能只换标签混用 |
| `LEARN_OPERATIONS_ENABLED=true` / `LEARN_OPERATIONS_MODE=backup\|restore` | 只给独立管理进程；普通Web/转换/身份/预览等runtime SQL用户名及postgres/root均拒绝 |
| `LEARN_OPERATIONS_DATABASE_USER` / `DATABASE_URL` | 两者用户名必须一致，URL无额外参数；独立受控管理身份。备份要求该身份拥有public内业务表，能完整导出RLS数据；恢复要求新隔离空目标及建表/函数/赋权权限 |
| `DB_SSL_MODE=verify-full` / `DB_SSL_CA_FILE` | CA为受控绝对路径；不降级TLS |
| `LEARN_BACKUP_DIRECTORY` / `LEARN_BACKUP_STORAGE_ID` | 备份专用规范化绝对路径，与归档不相同、不嵌套；业务快照不得覆盖安全归档 |
| `LEARN_OPERATIONS_OBJECT_STORE_ID` | 登记当前对象存储身份；实际物理指纹另外从bucket/endpoint/rootPrefix计算，标签不能替代物理隔离 |
| `LEARN_OSS_BUCKET/ENDPOINT/REGION/ROOT_PREFIX`及现有OIDC角色配置 | rootPrefix固定learn/；独立最小私有对象读写/删除权限。未配置或无删除端口拒绝，不借Web身份 |
| `LEARN_PG_TOOL_MAJOR` | PostgreSQL工具及服务器主版本必须匹配；本轮未探测真实版本 |
| `LEARN_PG_DUMP_BINARY/LEARN_PG_RESTORE_BINARY/LEARN_PSQL_BINARY` | 默认/usr/bin下同名工具；仅绝对路径及固定basename，shell=false；I验证实际二进制与版本 |
| `LEARN_OPERATIONS_WORKER_ID` | 日常常驻维护实例标识，或作为CLI第二参数传入 |

独立管理员在I中显式准备现有角色/最小权限；permissions新增的归档读函数不授予普通runtime恢复、维护或DDL权。Web启动及普通部署不执行SQL初始化。归档共享声明和文件锁代码不是已验证的多实例持久卷；I必须验证真实RWX挂载、UID/权限、原子mkdir/rename和fsync/崩溃持久性，确认业务盘故障/恢复不会一并覆盖归档。

## 命令与未知状态

| 命令 | 行为 |
| --- | --- |
| `node scripts/production-operations.mjs inspect` | 仅读取pending、writer.lock、隔离标记及安全配置指纹；不连接SQL，不清理或恢复。启用管理配置仍为前置 |
| `node scripts/production-operations.mjs backup` | backup模式，实际一致DB快照和对象字节，保存完整性清单及来源指纹 |
| `node scripts/production-operations.mjs maintenance-once ops-a` | 运行一次持久日任务检查 |
| `node scripts/production-operations.mjs maintenance-run ops-a` | 每60秒检查；SIGTERM/SIGINT停止新领取，等待当前工作结束；不自动触发Flow或调度平台 |
| `node scripts/production-operations.mjs restore /secure/request.json` | restore模式，固定backupId与审批内容，单次显式隔离恢复；无HTTP管理恢复接口 |

安全归档通过跨工厂原子目录锁覆盖事务到提交确认，同一次管理操作可重入。未知SQL提交/确认会保留pending和锁；重启、维护重试和inspect均不能自行删除或重置。即使仅残留锁也拒绝变更。须由独立管理员核实真实事务、归档head和对象状态后按另行批准的处置记录修复；当前入口不提供强制解锁/重放未知请求。备份期间同库请求可能被锁拒绝，应在I/P验证可用性、监控及调度窗口，未以本机耗时证明性能。

每日UTC持久任务维持15分钟租约、代次、失败5分钟退避/每日最多3次；先保留期清理与独立归档一致性检查，再备份及滚动清理。维护失败不放行数据；未知归档仍需人工核实。成功或失败的部分备份均按首次期限滚动30天，日志90天及个人30天/无引用临时对象7天策略沿用原操作手册。

## PostgreSQL协议与恢复围栏

备份使用REPEATABLE READ导出快照，保持事务期间调用`pg_dump --format=custom --schema=public --no-owner --no-acl --snapshot=...`，在相同快照读取注册对象清单，核对实际字节大小/SHA。当前边界：DB归档256MiB、对象单件64MiB/最多2000件/总计512MiB；超限拒绝，不签发可恢复清单。通过同库归档锁维持受控输入稳定，外部直接写DB/对象不属于受信协议，须I验证权限禁止旁路。

工具子进程只收到PG专用环境、显式TLS及私有空pass/service配置，无HOME、云环境、shell或交互密码回退；密码不进入argv、回执或错误正文。工具版本、退出状态或告警异常均拒绝。工具协议依据[PostgreSQL pg_dump文档](https://www.postgresql.org/docs/15/app-pgdump.html)和[pg_restore文档](https://www.postgresql.org/docs/15/app-pgrestore.html)。

隔离恢复还须配置：

- `LEARN_RECOVERY_TARGET_ISOLATED=true`、`LEARN_RECOVERY_AUTHORITY_DIRECTORY`、`LEARN_RECOVERY_SOURCE_ARCHIVE_STORAGE_ID`：读取源库独立最新归档，而非备份内旧日志。源归档与目标归档/备份目录不嵌套，身份文件须匹配源物理DB。
- `LEARN_RECOVERY_SOURCE_DATABASE_FINGERPRINT`、`LEARN_RECOVERY_SOURCE_OBJECT_STORE_ID/FINGERPRINT`：源和目标DB/OSS实际指纹均不同，不接受只改标签。DB指纹由host/port/数据库名计算，OSS由bucket/endpoint/rootPrefix计算；DNS别名、转发及实际资源映射仍需I核对，不能仅凭字符串宣称物理隔离。
- 可选`LEARN_RECOVERY_PERMISSIONS_FILE`：默认镜像内`db/initialization/permissions.sql`；文件SHA必须与显式审批一致。

恢复请求JSON：`backupId`加`approval`。approval的完整字段见`RestoreApproval`类型：version=1、action=restore、isolatedEmptyTarget=true、source/targetDatabaseFingerprint、source/targetObjectStoreId、source/targetObjectStoreFingerprint、databaseSha256、permissionsSha256、expectedAuthorityHead。请求文件本身只是独立管理进程的受信输入，不能代替真实审批人、目标授权或发布签认；I须登记来源和审批证据。请求限16KiB，不打印正文/凭据。

恢复依次校验未过期完整备份、相同构建来源摘要、最新源归档head、精确审批和空public目标；先落持久隔离标记，再读取pg_restore TOC，排除已有public schema的创建项，拒绝数据库及其他schema项，生成SQL。`psql --single-transaction --set=ON_ERROR_STOP=1`在同一事务执行恢复SQL、PUBLIC权限收紧、最小角色permissions和`learn_recovery_lock()`。这是独立管理身份对已批准隔离空库的显式DDL，不是普通Web/Push或日常维护DDL。不得使用clean/create/禁用触发器覆盖旧库。

随后只向不同目标对象存储安装字节，执行既有恢复编排：暂停旧账号/权益/邀请/审批/课次/作业，按最新独立日志重放删除/撤权，核对当前教材和实际对象、个人字节删除及到期清理。最后再次核对源head，才解除目标基础隔离标记；结果仅`RECOVERED_WITH_ACCESS_SUSPENDED`，旧权限不复活。源head变化、工具失败或任何校验失败保留quarantine；普通新runtime和再次恢复拒绝，不自动重试或切换业务流量。

备份sourceDigest绑定实际管理模块构建字节。后续不同构建不能直接恢复旧备份；需保留同版本已验证镜像/配置或另行实现并验证明确兼容迁移，不得修改旧清单摘要绕过。源备份挂载、加密/密钥、真实身份权限、完整客户端归档恢复、崩溃与多实例隔离、实际调度/告警在I；RPO≤24h/RTO≤4h及负载窗口在P；流量切换和发布须另行授权。本轮均NOT_RUN。
