# 正式库初始化与跨库权限审批单

2026-11-10，Howell 已完成上海正式库 `zhiqiranxyz` 的 E1–E3。首次 E2 触发跨库保护并回滚。Anray 授权解除开发账号实例级高权限后，续跑完成正式库隔离、初始化和独立复核，八个 E1 角色保留。正式 I 为 `BLOCKED`。[首次执行回执](./rds-init-execution-receipt.md) · [降权与续跑回执](./rds-isolation-and-resume-receipt.md)

执行前通过 Git 忽略的 `.env.i01.local` 绑定独立管理员，复核 SQL 摘要并启用同一 30 分钟窗口。以下保留已审批的分工、范围和 SQL。

| 身份 | 用途和边界 |
| --- | --- |
| `zhiqiranxyz` | 现有正式库 owner，仅执行本单的目录核对、初始化和正式库赋权。已实测 `public CREATE`，无 `CREATEROLE` |
| 独立角色管理员 | 由负责人登记，具备 `CREATEROLE`，与 `zhiqiranxyz`、`zhiqiranxyztest` 分开。E1 已复核新角色的管理员成员关系，`ADMIN` 为 true，`INHERIT` 和 `SET` 均为 false。管理员仍能管理或转授角色，因此属于受信运维身份。[PostgreSQL 角色属性](https://www.postgresql.org/docs/18/role-attributes.html) |
| 八个 Learn 角色 | 分别供 Web、Worker、预览、转换、回收、文档、身份事件和恢复使用。先以 `NOLOGIN NOINHERIT` 建立，密码和 `LOGIN` 随后分服务另批。权限只有正式库 `CONNECT`、`public USAGE` 及候选清单中的函数 `EXECUTE`，无表列直读写、序列权限、建表、临时表、对象所有权、转授或 RLS 绕过权限 |

运行角色的完整名字和函数签名见生成的 `runtime-role-matrix.json`。按 Web、Worker、预览、转换、回收、文档、身份事件、恢复顺序分别为 46、10、5、6、5、6、4、11 项，共 93 个角色与函数配对。基础 SHA 为 `039cd7331af6616e2c1eb9e3745164743489be14`。生成器从 Git 对象验证 `001–016` 和 `permissions.sql` 全部 17 个摘要，合并事务边界后执行候选 SQL。此处锁定的是初始化复核基线，正式候选仍需独立冻结和 Gate。

E0 确认开发账号 `zhiqiranxyztest` 原可登录正式库。后续只读排查确认实例级高权限使其可切换到正式 owner 和 E1 管理员。降权后实测开发库登录与所有权保留，正式库在 E2 初始化前和 E3 复核后均明确拒绝开发账号连接。随后撤销开发库 `PUBLIC CONNECT`，复核两库 owner 的双向连接拒绝及八个 `NOLOGIN` 角色的开发库连接权限。[权限排查回执](./rds-connect-path-receipt.md) · [降权与续跑回执](./rds-isolation-and-resume-receipt.md) · [双向隔离回执](./rds-bidirectional-connect-receipt.md)

| 审批项 | 精确范围 | 建议时窗（北京时间） |
| --- | --- | --- |
| E0 · 跨库只读核查 | 从当前本机通过现有白名单，用 `verify-full` 以 `zhiqiranxyz` 连接正式库，读两个库的 `CONNECT`、`CREATE`、`TEMPORARY`、显式与默认 ACL，以及开发账号可继承、可切换的角色和正式库已有会话数。另允许使用本机现有开发凭据，以 `zhiqiranxyztest` 对正式库尝试一次 `verify-full` 登录。成功时仅执行同一目录 SQL 后回滚。仅认证或网络故障时将实际边界登记为未确认。以 E0 回执复核后再进入写操作 | 自 E0 批准起 15 分钟 |
| E1 · 建立 8 个角色 | 独立角色管理员在正式库的单个事务中建立清单的八个集群级 `NOLOGIN` 角色。发现同名角色、管理员不符或不符合预期的成员关系时回滚。无应用密码、无 `LOGIN`、无跨库授权 | E0 已复核并绑定管理员实名后，与 E2/E3 共用连续 30 分钟 |
| E2 · 初始化并赋权 | `zhiqiranxyz` 复核当前仍是空库、初始数据库 ACL 未漂移且无其他客户端会话。收回 **正式库** `PUBLIC CONNECT,TEMPORARY`，检查开发账号和它可切换的角色均无正式库 `CONNECT`。按 `001–016` 建 84 张启用 RLS 的表、168 个例程和配套对象及候选自带的初始化记录。撤回新建 Learn 例程的 `PUBLIC EXECUTE`，给八角色正式库 `CONNECT`、`public USAGE` 及 93 项精确 `EXECUTE`。检查与清单一致才提交。此变更会移除仅依赖 `PUBLIC` 的其他账号的正式库连接权限，因此须先审阅 E0 回执 | 与 E1/E3 共用 30 分钟 |
| E3 · 提交后复核 | 另起正式 owner 只读会话复查对象数、RLS、八角色、完整函数 ACL 和两个方向的连接边界。使用 E0 SQL，以开发账号对正式库再尝试一次登录，只记录拒绝阶段或读取系统目录。运行角色此时仍为 `NOLOGIN`，反向连接仅核对目录权限 | 与 E1/E2 共用 30 分钟 |

E1 和 E2 分事务、分身份。E2 出错时正式库的 DDL、初始化记录及 ACL 变更一起回滚，E1 已提交的角色会保持 `NOLOGIN`。遇到提交结果未知，先只读核对对象和角色，再提出精确续跑或清理方案。正式业务数据、角色密码、`LOGIN`、开发库 ACL 和已有角色属性的修改均需独立批准。

| 已生成文件 | SHA-256 |
| --- | --- |
| `E0-cross-db-readonly.sql` | `475bed9bd2eb515616a548b84992a6894dbda8be905379efe9203d1c7fea0d19` |
| `E1-create-nologin-roles.sql` | `d17569193738cb2603eda723ebc2201e099f7cd1eed73dbb411343e47d38ced4` |
| `E2-initialize-and-grant.sql` | `3460e008682213d311a35211752339e6ce5c2b8b3be344f1bce7ca9d3d4b3d23` |
| `E3-verify-readonly.sql` | `b30da56b95818764f40fcb6e32880a11ed6eb7c42e356e35340d98b8a68291ca` |
| `runtime-role-matrix.json` | `56c815b0cf418e65bed5b4492a6090fa94f5a12f2aa6abce8ba2c6eb1964e4fe` |

生成文件位于 `zhiqiranxyz/.artifacts/learn-i01-formal-init/`，可通过 `rds-init/build_review.py` 从固定 Git 对象重建。执行前回读 SQL 摘要，由 `psql -X -w -v ON_ERROR_STOP=1` 和已登记 CA 建立 `verify-full` 连接。批准回执、起止时间、固定主机和端口按阶段注入 `l1_i01.approval_ref`、`approved_from`、`approved_until`、`target_host`、`target_port`。同一前缀下还须传入实际 `expected_login`（E0）、已确认的 `role_admin`（E1–E3）和经复核的 `cross_db_receipt`（E1/E2）。

本机 PostgreSQL 17.5 内存演练结果为 `PASS_LOCAL_FORMAL_INIT_REHEARSAL_ONLY`。精确入口验证缺少审批时拒绝，受审 SQL 正文在本地 fixture 中用模拟账号、库名和只读目录视图验证。演练生成 84 张带 RLS 的表、168 个例程、8 个 `NOLOGIN` 角色和 93 项函数权限，授权函数可调用，直接读表、建表和建临时表均被拒绝。模拟开发账号仍可切换为 owner 时 E2 失败并回滚，去除该模拟路径后模拟正式库 `CONNECT` 权限关闭。模拟开发库依然给运行角色默认 `CONNECT`。正式 RDS 的执行结果见[执行回执](./rds-init-execution-receipt.md)。
