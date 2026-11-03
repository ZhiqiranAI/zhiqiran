# tool 持久运行

L2-F09-02交付tool定义/权益、tool_runs/steps/events和持久委托撤销表，以及共享执行域正式事务。生产显式先评估并应用`packages/ai-execution/db/001-execution.sql`、再应用本目录`forward/001-tool-runtime.sql`；没有自动DDL、迁移历史表、清库或自动生产预算/账号/授权。

`configured-persistence.server.ts`在real显式配置下使用固定postgres3.4.9驱动，同连接事务、TLS证书验证、TOOL_DATABASE_URL；拒绝URL参数绕过TLS，禁止fixture字段。Web默认端口已接入该工厂，无DB/预算/权益时拒绝，不回退演示。模型适配器由F10接入；生产Worker在适配器未配置时明确拒绝，不能用探针消费模型作业。

受控F入口仅预加载fixture bootstrap（PGlite0.3.14），新建本地`.artifacts/development-db`时显式应用同一SQL及fixture-seed。样本成功记录sample=true/success_charged=false，不视作真实运行、模型调用或额度成功；两工具默认preparing，写入拒绝。验证按verificationId使用独立本地目录，schema/seed摘要写入fixture-schema.json；旧目录缺摘要或摘要变化明确拒绝，保留目录供检查，不自动重建。已有持久目录不清库；SQL不兼容时失败，须显式检查并转换，不用内存数据掩盖错误。

创建接口`POST /api/tools/$toolId/runs`，只接operation/idempotencyKey/input，不接受user、scope、配置或供应商凭据。会话/Origin/CSRF及权益先验；tool定义配置由服务端冻结。本人查询`GET /api/runs/$id?expectedToolId=...`，取消`POST /api/runs/$id/cancel?expectedToolId=...`，嵌套原GET继续有效；不能通过DELETE暗改为取消/删除混用。取消后步骤可展示明确部分成果，成功结果不会退款为“未执行”。删除/恢复、SSE及管理HTTP入口由03补齐。

`administration`是可信内部注册/身份/权益端口，不是管理API；注册验证唯一稳定路由，身份停用和权益撤销与活动父请求退役原子提交，重批不会复活旧作业。中央事件鉴真/实际投递和最小角色仍须I验证。Worker不持用户Cookie；每次claim/dispatch/结果提交重核SQL现行权限、删除状态及代次，丢失授权只允许安全费用对账。

执行`node zhiqiranxyz/apps/tool/scripts/run.mjs test:persistence`可实际启动6个独立本地进程：创建→Worker完成→重启查询→持久发送意图后SIGKILL→恢复uncertain并保留席位→注入明确fixture结束证据后回收席位。只有1次受控传输调用，无真实模型。旧01独立探针也保留回归。F证明本地持久状态，不证明PGlite可供多进程同时打开同目录；生产并发依赖同一原生PG数据库和行锁，交I验证。

数据库角色/预算值、配置版本、跨应用相同数据库指纹及前向SQL审批须在I显式登记，禁止在本轮连接RDS或创建资源。F10/F11/F04之前不把本框架称为实际优化/问答业务上线。

## F09-03 控制与生命周期

显式前向应用`002-control-lifecycle.sql`添加目录发布标记、工具管理职责、审计和统一资源/来源索引；已有run在受控前向SQL中登记索引，不清库、不增迁移历史表。F新库只在已确认fixture模式下应用SQL/seed；生产仍由I显式评估和准备，不能把本地PGlite结果当原生PG权限/并发验证。

`management`按独立catalog:read/publish/disable/order职责核查当前账号，忽略中央全局admin。API写入要求Origin/CSRF与expectedRevision；目录顺序/发布停用及审计原子提交。发布必须有完整冻结配置和可信适配器就绪端口；默认生产端口返回未就绪，不能通过填几个字符串提前开放F10/F11。合成第三工具通过注册/发布/原通用账本证明扩展，不改变共享额度。停用/撤权同时退役活动父请求，重发放不重启旧作业，未知供应商席位/费用仍保守保留。

`GET /api/runs/$id/events?expectedToolId=...`每次pull重核当前SSO/owner/tool、资源/目录修订。Last-Event-ID优先于初始after游标，严格检查数值、越界和缺口；单次只交一条最小安全事件，不把输出、原始错误或配置塞入SSE。断开仅结束连接，绝不取消或重新创建run；已结束运行继续低频授权心跳，权限变化发access_changed并关闭。页面先清内容，再查询原运行，连接/查询代数防止迟到响应恢复旧内容；实际传播/吞吐/时限仍交I/P。

`lifecycle`提供run及prompt/asset的通用索引、来源版本绑定、删除/恢复/受控purge端口；本期非run只接显式contract sample，不冒充F11提示词版本或F04附件/对象存储。删除立即不可读/不可进模型，来源撤销使依赖项拒绝，恢复产生新修订且不复活旧边/委托/流/作业。30天内按CAS与当前权限恢复；清理保留费用/审计/墓碑，剔除私有正文。真实跨域引用权威端口缺省拒绝purge，不能因本地没看到引用就删对象。绑定只允许同owner/tool且无环，run首次派发后不可换源。

资源HTTP入口为`GET/DELETE /api/resources/$id?expectedToolId=...`、`POST /api/resources/$id/restore?expectedToolId=...`，写体仅expectedRevision。管理入口为`GET /api/manage/tools`和`POST /api/manage/tools/$id`；域创建/来源绑定/物理清理仍是可信内部端口，浏览器不能伪造“无外部引用”或供应商结束证据。


## F10-03 引擎与历史前向扩展

在既有001/002之后显式评估并应用 `forward/003-engine-history.sql`。该SQL可重复执行、只增列/表：旧run默认 `tool-run-v0`，新run显式写 `tool-run-v1`；增加引擎配置、派发策略、切换审计、历史/资产/备份引用记录。它不清库、不覆盖既有配置、不自动发布工具；启动没有DDL、生产预算/权益种子或fixture回退。旧fixture目录摘要不匹配仍拒绝，保留原目录后显式前向处理，不能用新建空库掩盖迁移问题。

引擎控制复用共享执行域控制行事务锁，配置切换与新建/claim/send前的策略检查串行；新建同时核对读取配置与当前定义摘要，避免切换窗口创建旧配置。历史兼容失败的暂停和审计正常提交，旧运行数据/期限不改。可执行版本排空和历史reader保留分别检查；供应商未知席位、未过期备份、现存历史或未知外部引用均不能被当作已清理。当前只逻辑停用可执行配置，不删除固定产物或reader。

`history.readRun`在现行本人/工具/生命周期授权后提供冻结只读DTO；来源撤权及删除检查继续生效。资产版本仅冻结契约样本，实际资产存储/重开由F11-03实现。原生PG角色/锁/并发、真实备份清理/部署回退交I，性能交P，当前均NOT_RUN；说明见 [适配包](../../../packages/prompt-optimizer-adapter/README.md)。

## F11-01 工作坊输入与来源

本项无新增DDL。工作坊复用同一tool_runs/steps/账本和SQL003；迭代input冻结sourceRunId，并在创建事务内核对当前本人来源可读、已完成、实际输出hash/正文、原文/模式/变量一致，再登记既有版本依赖边。来源删除/撤权/恢复修订会阻止旧依赖派发或读取，不通过浏览器提供的lastPrompt授予来源权限。POST结果不明时同一key/input确认原请求；即使当前profile已切换，也返回原冻结run，不再预留或派发。

提示词输入JSON上限单独扩为300,000个序列化UTF16单元；HTTP流式字节上限512,000且严格UTF8解码，解决20,000个非BMP码点被原16KB接口提前拒绝的问题。其他工具/教练仍保留原100,000域输入及原接口小请求边界。语义长度及完整模型消息预算独立检查，不能以请求体可解析代替输入校验。

## F11-02 比较记录

显式评估并在SQL003后应用可重复、增量的 `forward/004-prompt-comparisons.sql`；没有启动DDL、生产种子或自动数据回滚。`tool_prompt_comparisons`保存私有冻结spec/spec_digest和最终comparison/comparison_digest。原run输入仍是最小来源/案例/变量请求，原子创建时验证现行本人来源、原始输入/有效输出hash及来源修订，并登记现有生命周期依赖边。

领取后及每步派发前按run冻结配置重验spec和来源；执行使用冻结的A/B实际消息，不读取当前默认profile来替换旧队列。第二步保存事务内核对消息条件、两步输出digest并写入比较记录，再由同事务结算父成功次数。比较写失败则B保存/成功结算一并回滚；已发送但未能落账的窗口按unknown/保守费用与provider席位处理。失败、取消、超时、来源撤销不丢弃已确认A；迟到B只允许费用/结束对账，不能补交正文或恢复父成功。

业务compare的新表不能代替实际资产/版本/历史列表；这些由F11-03补齐。旧fixture目录摘要变化继续明确拒绝，需保留旧目录后显式前向处理，不自动清库；独立受控进程只顺序打开同一PGlite目录，不冒充原生PG多实例并发。真实SQL权限、备份/升级回退、provider协议/计费与质量、性能仍交I/P。

到期purge仍要求30天恢复窗口已过及外部引用权威明确放行；比较spec中的原文/改写/变量/案例也随运行内容在同一事务擦除。保留purged墓碑、原spec/比较摘要、费用与审计，摘要标识的是擦除前记录，不能据其读取已擦除正文。永久墓碑不作为需解码的历史正文参与引擎兼容扫描；未清理历史、有效备份及未知外部引用仍各自阻断reader退役，函数从不自动删除reader。


## L2-F04-01 资料问答入口与私有资料

L2-F04-01已完成本机受控验收。资料问答复用公共队列与本人历史，支持独立入口及 learn 课次或课程正文链接。课程资料在 learn 复核授权，tool 保存引用、长度和摘要。私有文本附件通过受限网关上传、下载、删除及事务回收。执行资料数量、单份及总大小、UTF-8 编码和上下文限制。F04 包为IN_PROGRESS，累计14包和43个子任务DONE。下一项L2-F04-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../../docs/execution/tool/L2-F04-01/attempt-01/review.md)。

SQL006 增加资料对象、附件和运行来源，按独立迁移流程应用。 [操作与权限边界](../docs/document-qa-intake.md)。

## SQL007 运行人工修订

显式执行 `007-evidence-versions.sql`，保留原运行输出及提示词资产版本。人工修订按运行与版本写入，运行清理时回收。 [使用与迁移说明](../../learn/docs/tool-evidence.md)

## SQL008 身份撤销高水位

显式执行 SQL008。回收通过独立运维入口使用当前代次和跨应用清理确认。 [成果撤销、恢复和回收](../../learn/docs/evidence-lifecycle.md)
