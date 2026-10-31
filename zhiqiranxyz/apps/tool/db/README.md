# tool 持久运行

L2-F09-02交付tool定义/权益、tool_runs/steps/events和持久委托撤销表，以及共享执行域正式事务。生产显式先评估并应用`packages/ai-execution/db/001-execution.sql`、再应用本目录`forward/001-tool-runtime.sql`；没有自动DDL、迁移历史表、清库或自动生产预算/账号/授权。

`configured-persistence.server.ts`在real显式配置下使用固定postgres3.4.9驱动，同连接事务、TLS证书验证、TOOL_DATABASE_URL；拒绝URL参数绕过TLS，禁止fixture字段。Web默认端口已接入该工厂，无DB/预算/权益时拒绝，不回退演示。模型适配器由F10接入；生产Worker在适配器未配置时明确拒绝，不能用探针消费模型作业。

受控F入口仅预加载fixture bootstrap（PGlite0.3.14），新建本地`.artifacts/development-db`时显式应用同一SQL及fixture-seed。样本成功记录sample=true/success_charged=false，不视作真实运行、模型调用或额度成功；两工具默认preparing，写入拒绝。验证按verificationId使用独立本地目录，schema/seed摘要写入fixture-schema.json；旧目录缺摘要或摘要变化明确拒绝，保留目录供检查，不自动重建。已有持久目录不清库；SQL不兼容时失败，须显式检查并转换，不用内存数据掩盖错误。

创建接口`POST /api/tools/$toolId/runs`，只接operation/idempotencyKey/input，不接受user、scope、配置或供应商凭据。会话/Origin/CSRF及权益先验；tool定义配置由服务端冻结。本人查询`GET /api/runs/$id?expectedToolId=...`，取消`POST /api/runs/$id/cancel?expectedToolId=...`，嵌套原GET继续有效；不能通过DELETE暗改为取消/删除混用。取消后步骤可展示明确部分成果，成功结果不会退款为“未执行”。删除/恢复、SSE及管理HTTP入口由03补齐。

`administration`是可信内部注册/身份/权益端口，不是管理API；注册验证唯一稳定路由，身份停用和权益撤销与活动父请求退役原子提交，重批不会复活旧作业。中央事件鉴真/实际投递和最小角色仍须I验证。Worker不持用户Cookie；每次claim/dispatch/结果提交重核SQL现行权限、删除状态及代次，丢失授权只允许安全费用对账。

执行`node zhiqiranxyz/apps/tool/scripts/run.mjs test:persistence`可实际启动6个独立本地进程：创建→Worker完成→重启查询→持久发送意图后SIGKILL→恢复uncertain并保留席位→注入明确fixture结束证据后回收席位。只有1次受控传输调用，无真实模型。旧01独立探针也保留回归。F证明本地持久状态，不证明PGlite可供多进程同时打开同目录；生产并发依赖同一原生PG数据库和行锁，交I验证。

数据库角色/预算值、配置版本、跨应用相同数据库指纹及前向SQL审批须在I显式登记，禁止在本轮连接RDS或创建资源。F10/F11/F04之前不把本框架称为实际优化/问答业务上线。
