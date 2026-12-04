# L2-I01 W2 双库 SQL 送审包

> 历史 SQL 送审和演练记录。后续准入的 RDS、OSS 与身份基础服务沿用 **PASS（人工验收）**，旧方案的基础服务探测退出后续任务。 [基础服务验收](../../aliyun-foundation-acceptance.md) · [现行开发范围](../README.md)

**待批准 `DRAFT_NOT_AUTHORIZED`**。基线 `00ae01c427b250fb1481cb51d19f34f50384760e`，L2-G-F `PASS / READY`（仅 F）。用户已认可优先评估上海 RDS 双空库与 OSS 专用前缀。SQL、操作者和执行窗口仍待审。W2 云端变更、真实 I01 `NOT_RUN`。 [W2 方案](../w2-review.md) · [W1 回执](../w1-inventory.md) · [授权清单](../authorization-request.json)

## 审阅顺序

所有路径和固定库名均为草案。执行时先用批准的私网 DNS、CA、`verify-full` 和只读会话核对实例、连接身份与已有数据库 ACL。以下 DDL 文件使用 `psql -X -w -v ON_ERROR_STOP=1 -f <审定文件>` 逐个执行，连接由受审配置注入。`02/03` 各含一条事务外 `CREATE DATABASE`，不可用 `--single-transaction` 或将整份文件拼作一个 SQL 请求。阶段失败或提交不明时先核查实际目标和状态，暂停后续，不盲重跑。

| 顺序 | 执行身份与验收 |
| --- | --- |
| [01 角色](./01-roles.sql) | 实例管理员在 `postgres`。创建专用 owner、迁移者和服务角色，初始均 `NOLOGIN`。Learn Web/Worker/预览/转换调度/回收独立登录，继承各自函数组，但无法 `SET ROLE` 进入组。Tool Web 与 Worker 分开。管理员和迁移者对对应 owner 使用显式 `SET`，无自动继承。确认实例管理员对新角色的 `ADMIN OPTION`、关窗时的撤销责任人、`template0` 和 `ALLOW_CONNECTIONS` 能力。 |
| [02 Learn](./02-create-learn.sql) · [03 Tool](./03-create-tool.sql) · [04 跨库](./04-cross-db.sql) | 分别创建 `zhiqiranxyz_l2_i01_learn` 和 `zhiqiranxyz_l2_i01_tool`，连接初始关闭，收紧新库 `PUBLIC` 并授对应迁移者 `CONNECT`。04 在启用连接前和开运行登录前各执行一次。拦截新角色在其他可连接非模板库（含 `postgres`）的有效 `CONNECT`、旧登录进入新库、额外角色成员关系及高权限属性。平台超级管理员仍有实例级能力。发现既有库默认 `PUBLIC CONNECT` 或额外 `SET` 路径时停止。脚本没有修改旧库 ACL 的步骤。 |
| [05 开放迁移](./05-open-for-migration.sql) · [06 空库](./06-empty-baseline.sql) | 04 通过后才开放库入口，按批准范围用秘密管理渠道配置并临时启用指定迁移登录。运行登录保持 `NOLOGIN`。每次从对应迁移连接开始执行时先 `SET ROLE w2i01_learn_owner` 或 `SET ROLE w2i01_tool_owner`，例如同一个 `psql` 调用内先 `-c 'SET ROLE …'`，再 `-f`。06 检查空库、schema 及所有者，收紧 `public` 和 owner 的新函数/类型默认权限，分别留存空库 schema 摘要。 |
| [候选迁移及摘要](../w2-candidate-sql.sha256) · [07 Learn ACL](./07-learn-runtime.sql) · [08 Tool ACL/RLS](./08-tool-runtime.sql) | Learn 逐文件使用原始 `001–049`，再应用 07。07 由候选 `permissions.sql` 仅替换角色名并加目标保护，保留 RPC 和语句顺序。以这个独立版本隔开实例现有 `learn_*_runtime` 组。可选身份、恢复等组未 provision，未获得授权。Tool 在同一 Tool 库先装共享账本 `001-execution`，再装 `001–008` 和 08；只登记本轮操作所需的对象和列权限。不得把原始 permissions 摘要写成 07 的执行摘要，实际回执应同时登记来源、应用文件和真实 schema/ACL 摘要。 |
| [角色与退役核对](./verify-runtime.sql) · [09 CONNECT](./09-runtime-connect.sql) · [关闭迁移者](./close-migrators.sql) | 每库以目标 owner 执行只读核验并留回执。批准后由 09 授指定登录 `CONNECT`，复跑 04。09 不开启运行 `LOGIN`。结束迁移连接后关闭两迁移角色的 `LOGIN/CONNECT`，回读存量会话。真实运行登录和私网探测、目标适配及联调遵循各自批准范围。 |
| [10 隔离回退](./10-quarantine.sql) | 先停接流和领取任务，再在单独批准的动作内用实例管理员关闭两个候选库连接、把候选登录改回 `NOLOGIN`，回读现有会话。该 SQL 保留角色、对象、数据、ACL、RLS 和 049，供后续审计。它不会断开已存在的连接，发现残留会话须保持隔离并按明确审批处置。未通过恢复和验收前保持关闭。 |

Tool 的 RLS 按可信服务角色、操作和 Worker 的当前 QA 租约限制三张表。Web 附件跨学员权限仍由 `00ae01c` 的应用层核验。Worker 只可读取有效 QA 租约引用的、同属主且未退役的附件及来源元数据。候选复用服务登录，数据库不会验证登录背后的单个学员或具体 Worker 实例。若审核要求数据库独立约束每位学员或每进程租约，须先实现可信身份传递，重冻候选并复审 F Gate。Tool 的预算设置、目录写入、运行配置切换、日常清理及真实模型请求仍需独立角色和审核，本包未授这些权限。 [Tool 驱动](../../../../apps/tool/src/server/configured-persistence.server.ts) · [QA Worker 输入](../../../../apps/tool/src/server/document-qa-worker.server.ts)

恢复旧快照时，用已批准的新空库和独立 OSS 恢复目标，先核对备份兼容性、最新独立安全归档及恢复隔离。按已装版本前向到 049，应用受审角色权限和核验 SQL，再确认旧审批、租约和 RPC 不复活。重新核对线上审批及 GET/HEAD/Range，并经单独放行审批再接流量。不回放旧权限、不执行实例级回档。本包的回退演练覆盖 SQL 级隔离和旧 ACL 拒绝。 [W2 恢复边界](../w2-review.md#回退与停止步骤)

## 本地演练回执

从 Git 根运行 `node zhiqiranxyz/docs/admission/l2-i01/w2-sql/rehearse.mjs`。采用已安装的 PGlite 0.3.14（PostgreSQL 17.5），在同一个临时集群内顺序打开两个新库。校验候选、同 SHA Gate、W1、59 份候选 SQL、Learn 角色映射及冻结的 40 个 Tool 文件，再使用实际 Tool 持久层跑合成用例。演练目录随后删除。 [演练脚本](./rehearse.mjs) · [结构化回执](./local-rehearsal.json) · [送审 SQL 摘要](./review-sql.sha256)

- **隔离与回退**。旧库 `PUBLIC CONNECT` 被预检拦截。双库交叉访问和旧账号进入新库按目录判定拒绝，回退后新库连接关闭且所有新角色 `NOLOGIN`，三个既有测试库 ACL 保持原值。
- **Learn**。140 张表中 139 张启用 RLS。候选 026 的 `learn_tool_evidence_links` 由表 ACL 隔离，运行角色无直接表权限。旧 ACL 两份均以 `42883` 失败，24 个退役 RPC 缺失，线上审批、原件下载和预览/转换具名授权保留。原候选 `online-retirement.test.ts` 本地重跑 6/6，通过审批、GET/HEAD/Range 与撤回覆盖。
- **Tool**。空库未播种预算、账号或任务。随后用本地合成数据验证 Web 上传、读取、跨账号拒绝、取消及删除。Worker 无租约时不能读附件，找到有效租约后能读其引用的附件与元数据，未引用附件不可读，租约结束后失去读取。执行了领取、拒绝、取消、未发送结算，模型传输调用为 0。

## 审批前确认

- **共享实例**。确认真实私网端点、DNS/SNI、CA、白名单、目标库名和角色名、现有库的有效双向可达性、管理员实际能力及连接预算。若有旧库 `PUBLIC CONNECT`、异常 `SET` 路径或共享资源影响，保留停止点。原生 PostgreSQL 18.6、密码或短期身份登录、TLS、RDS 管理能力和恢复未在本轮演练。
- **Tool 和 OSS**。审定角色权限及 Web 服务级 RLS 边界。确认两个 Tool 进程 TLS 信任和 Worker 实际配置。确认桶私网 HTTPS、专用范围、已有身份是否覆盖该范围、公共访问保护、OIDC/STS 主体、可删除键及独立恢复桶。OSS 没有连接或写入。
- **账号、原件和窗口**。确认隔离 SSO、四个 HTTPS Origin、两位测试账号、唯一注销会话、课程审查人。批准合成 PDF 的真实使用及精确键、课程/开课、`assetId/bindingId/enrollmentId`、字节/摘要和保留期。按北京时间登记 W2–W4 的实际起止、操作者、审批人和逐项授权，包含新建后的停止/隔离动作。正式 `i01Target` 字段仍留空。 [W1 剩余缺项](../w1-inventory.md#剩余缺项及执行窗口)
