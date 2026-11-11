# L1-I02-01 正式联调审批单

候选 `2cd1fce` 与 SQL 计划 `6dab27e4` 的 A1–A5 已获批并执行至清理。A1、A2、A3、A5 通过，A4 前置断言失败后停止，业务链路 `NOT_RUN`。修复候选 `0297e35` 已绑定同 SHA F Gate，并获准在原时窗重跑。初始化未能赶上正式 runner 启动截止，重跑在写入业务样例前停止。[重跑与清理回执](../../execution/learn/L1-I02-01/attempt-05/report.md)业务样例限定在同一非生产实例的临时库 `learn_i0201_01` 和私有 OSS 的两个固定键。[执行与清理回执](../../execution/learn/L1-I02-01/attempt-04/report.md) · [登记清单](./registration.json) · [SQL 字节清单](./sql-plan.json)

## 已批准操作

| 项目 | 操作与授权范围 |
| --- | --- |
| A1 只读预检 | 从当前本机经既有白名单，以 `verify-full` 连接非生产实例的 `postgres` 控制库。只查目录，确认临时库与三个登录名未占用、原八个 `NOLOGIN` 角色仍在、两个既有库双向 CONNECT 仍隔离。OSS 查询私有桶版本控制并对两个精确键做 HEAD。任何名称冲突、不能确认不存在或版本控制并非 Disabled 时中止。 [预检 SQL](./sql/preflight.sql) |
| A2 建库、角色和种子 | 独立 RDS 管理员创建 `learn_i0201_01` 和本轮临时登录 `learn_i0201_owner`、`learn_i0201_web`、`learn_i0201_worker`，到时失效。仅新库 owner 初始化候选中的 001–016 与权限 SQL，原有 Web／Worker `NOLOGIN` 角色在新库获得既有函数权限，临时登录以 `SET LOCAL ROLE` 使用对应角色。新库默认禁止 PUBLIC CONNECT，两业务登录在本轮业务库范围仅获得新库 CONNECT。检查三个登录无法连接既有两库，反向也不授予新库访问。候选写入仅涉及一门合成课、六个合成身份、两班、两课次、一个源文件、一条 ZIP 作业及对应工作流记录。 [建库与角色](./sql/provision.psql) · [新库初始化](./sql/initialize.psql) · [新库只读复核](./sql/verify-scratch.sql) |
| A3 OSS 临时权限 | 在上海私有 Bucket `zhiqiranxyz` 中，以本轮短时 STS 凭据授权精确两键。操作身份可查桶版本控制，读与删两键，仅可上传原件键。运行身份可读两键，仅可写 ZIP 键。原件 PUT 和 ZIP PUT 均要求私有、禁止覆盖。沿用已获授权的非生产签发主体，凭据直接写入本机权限 `0600` 的临时文件。缺少可用的受限签发主体时停在 A3。 [最小权限草案](./oss-policy-draft.json) |
| A4 正式链路 | 核对同 SHA F Gate，记录已归档的历史 I01 实测及当轮的 TLS、权限、空库和 OSS 只读复核，再签发同 SHA 的 I01 前置回执。运行正式入口，使用本机进程内合成登录和真实数据端口。验证编辑、独立审批、两班发放、师生访问、越权直调、单文件与 ZIP、结课撤销。在测试进程的归档端口注入一次提交前失败，验证真实事务回滚。应用构建仅用于本机 F 验证，业务流程中的发布操作仅作用于合成课的试用版本。 |
| A5 清理及独立复核 | 在退出真实 runner 后导出脱敏审计。仅清理本轮已确认归属的两个对象和带本轮标记的临时库、三个临时角色，解绑本轮 RAM 策略并移除本机临时凭据。另开只读会话复核对象均为 `404 NoSuchKey`、临时库和角色均不存在、八个原角色及双向库隔离仍有效。 [脱敏审计](./sql/audit.sql) · [精确清理](./sql/cleanup.sql) · [独立复核](./sql/reconcile.sql) |

| 固定键 | 内容与边界 |
| --- | --- |
| `learn/i02/l1-i02-01-01/original.txt` | 128 字节合成源文件，SHA-256 为 `ca8f117440fd437b23dcd3eb6380ead5aff0a4bdb4352ff7dd851dd4c78d61a1`。仅首次 PUT。 |
| `learn/i02/l1-i02-01-01/result.zip` | 一个 Worker ZIP，最大 64 KiB。测试适配器将一个已生成作业的第一代逻辑键 `learn/packages/<jobId>/1.zip` 映射到此固定键。单次 PUT 及 GET 后以独立 ZIP 工具核对 CRC、清单和原件 SHA-256。 |

## 时窗及停止条件

最近一次执行的获批时窗为 2026-11-11 北京时间 11:33:42.939 至 12:33:42.939，签发主体为非生产 RAM 用户 `zhiqiranxyztest`。原时窗内两次建立的临时资源及授权均已清理。再次重跑只需为同一候选与 SQL 计划批准新时窗，然后重新预检和建立当轮临时资源。正式 runner 上限 8 分钟，最后至少预留 20 分钟清理、撤权和复核。建立资源前须按实测准备耗时、runner 上限和清理预留时间核算剩余时窗。

任何未知上传结果先只读检查请求记录、键、版本状态、时间及内容指纹。归属无法确认时保留现状并登记。临时库有活动连接、标记不符或创建状态不确定时，清理脚本会停下，待确认后再处理。清理时窗结束后遗留的资源单独登记。

## 运行凭据和复核

- 按 [SQL 字节清单](./sql-plan.json) 核对候选及审批单 SQL。用命令行环境或本机文件向 `psql` 提供三个临时密码、到期时间和候选初始化目录，使用官方 CA 和 `PGSSLMODE=verify-full`。`provision.psql` 需要 PostgreSQL 支持独立的 `INHERIT` 与 `SET` 成员选项，以及批准管理员具备 `CREATEDB`、`CREATEROLE` 和既有两角色的授权能力。实际能力以 A1 核对为准。
- 用候选中 `scripts/i02-admission.mjs` 的格式建立实际审批回执与运行清单。审批回执绑定候选、范围摘要、SQL 计划摘要及窗口。其动作集合是 `RDS_PREFLIGHT`、`SCRATCH_INIT_AND_SEED`、`EXACT_OSS`、`BUSINESS_AND_ROLLBACK`、`CLEANUP`。同候选 I01 回执绑定同一环境、配置和 F bundle 摘要，并须登记只读复核、版本控制已关闭与 ZIP 键初始不存在。
- 启动命令为 `LEARN_ADAPTER_MODE=real node scripts/verify.mjs I --task L1-I02-01 --admission <admission.json>`，在干净的正式候选中执行。进程初始化时为 `LEARN_ORIGIN`、`LEARN_AUTH_ORIGIN` 与 `LEARN_CSRF_SECRET` 提供本机 HTTPS 环回地址和合成配置，业务身份仍由测试进程内的合成认证提供。运行清单仅引用 CA 和临时秘密文件，秘密文件仅含 `ownerPassword`、`webPassword`、`workerPassword`、`accessKeyId`、`accessKeySecret`、`securityToken`、`expiresAt`。保留脱敏 runner 输出、RDS 对账、OSS 请求 ID／字节摘要和解绑回执。
