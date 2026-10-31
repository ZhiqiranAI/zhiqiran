# L2-F09-02 持久运行与共享执行域验收

2026-10-31（Asia/Shanghai）。结论 **DONE / PASS_F0902_CONTROLLED**；F09包IN_PROGRESS，01/02 DONE、03 NOT_STARTED；下一可执行 **L2-F09-03**。执行与代码复核均为本轮Codex本地检查，没有独立人员签认或正式Gate。依据实施计划任务卡/第3.2节与工具独立设计第5—7节；仅关闭AC-TOOL-02/05/06/09公共运行与额度的当期F切片。

源码`5fcd9ac92b60f0234608554aac0a1c3e1e64bd12`，verificationId=`5d432768-49a2-443d-a33f-5939e7420ff5`，Node v24.12.0。回执dirty=true对应预存5份并行规划文档；当轮全部可执行输入逐文件核对该提交。routeTree由CLI/构建器重生且只存在生成排序差异，不作为手写输入，最终恢复该源码中的生成文件；所有路由源文件都绑定摘要。后续文档/证据提交不重绑源码或旧回执。

## 实现和边界

- `packages/ai-execution`：共享正式SQL/事务服务，`xyz_ai_requests/dispatches/dispatch_attempts/usage_ledger`与政策/控制表；所有额度/派发/结算先锁同一数据库控制行。tool和未来教练使用同一权威域，不按toolId重置余额；教练只完成契约消费者验证，非L3业务实现。
- `apps/tool`：正式tool定义/权益、runs/steps/events及持久委托；同源创建/本人查询/显式POST取消，SSO/Origin/CSRF和expectedToolId保持校验。配置/主体/scope不能由浏览器注入。成功输出、父成功、一次成功结算及步骤/事件同事务，故障全部回滚；事件序号持久且递增，03再提供SSE/重连与管理HTTP。
- 固定Asia/Shanghai日界，工具10成功/30派发、教练20/60、每用户各类1个未终结/合计2个、6次/分钟、平台5实际执行/100排队及必填费用预算分别保护。evaluation政策显式独立，但不能绕过全局席位或由浏览器选择。保守金额和价格版本冻结；未知消耗不当0，迟到实际超额仍完整记账并阻断后续支出。
- 逻辑dispatch持固定provider_key；实际尝试/发送意图各有attempt。仅已知临时未受理或明确同键安全保证可传输恢复，复用dispatch/key；结构修复只对optimize/iterate正常完成但结构无效，使用新dispatch并绑定原输出摘要。二者共享父请求最多1次追加尝试；A/B串行，正常2/最多3次，成功A不重跑，部分结果/费用保留，不能按部分A收父成功次数。实际core/schema/消息与资源来源解析仍属F10/F11/F04，不把“可信适配器判为valid”的契约当真实质量证明。
- 两个120秒截止持久，领取/续租/重领绑定构建与epoch且不延长期限；发送意图后租约过期uncertain，不自动重排/重发。取消、超时、uncertain或撤权原子释放父成功预留/父席位，供应商未知执行席位/费用继续占用。重批不复活已退役请求。只有可信结束或用量证据才回收相应资源；迟到对账不写回迟到输出、不恢复父终态或成功额度。供应商操作唯一、重复用量幂等、冲突证据拒绝。
- fixture Web默认使用真实本地PGlite持久事务；生产Web已组装显式PostgreSQL/TLS驱动，无自动DDL/seed/预算或内存回退。生产Worker缺F10模型适配器时明确拒绝；构建的独立Worker导出同一正式持久服务，实际多进程演练已使用它。两工具UI仍准备中，不能据此宣称实际优化/问答上线。

SQL与运行边界见[tool数据库说明](../../../../../apps/tool/db/README.md)、[共享执行域](../../../../../packages/ai-execution/README.md)及[部署单元](../../../../../apps/tool/deploy/units.json)。[38组逐条定义/当轮具名测试与实现摘要](./assertions.json)覆盖36项F0902具名测试、19项F0901回归及实际进程故障证据；不只用测试总数推导业务通过。

## 当轮命令和实测

从仓库根执行；check/test/build串行，F启动器清理环境并重置NODE_OPTIONS，预加载网络防护/fixture bootstrap。Vite/Nitro不加载dotenv，不继承真实数据库/模型/云凭据。

| 命令 | 结果 | 退出码 |
| --- | --- | --- |
| `node zhiqiranxyz/apps/tool/scripts/bootstrap-local.mjs` | 已核对本机固定版本，复用现有缓存；干净安装NOT_RUN | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs check` | 路由生成及TypeScript检查通过 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs test` | 5文件55/55，无失败/跳过/TODO；含SQL事务与故障注入 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs build` | Web/API和独立Worker产物成功 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs test:smoke` | 7组实际HTTP/Chromium：SSO回跳/DTO隔离/CSRF/持久委托/注销/私密视图/client扫描及旧独立Worker探针 | 0 |
| `node zhiqiranxyz/apps/www/scripts/verify-local.mjs` | 21测试/11文件、构建、公开课程SSR/私有ID404、普通工具链接与旧执行410通过 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/run.mjs test:persistence` | 6阶段独立进程及持久库恢复通过；预期SIGKILL，不是普通成功退出 | 0 |
| `node zhiqiranxyz/apps/tool/scripts/verify-local.mjs` | 同轮串行校验上述命令、非空/无跳过/同verificationId与输入未变；PASS_F0902_CONTROLLED | 0 |

[正式回执](./receipt.json)、[tool测试](./vitest.json)、[www测试](./www-vitest.json)、[HTTP](./http-receipt.json)、[输入](./source-inputs.json)、[98项构建产物摘要](./built-artifacts.json)、[日志](./logs/)、[移动](./screenshots/tool-390.png)/[桌面](./screenshots/tool-1366.png)。截图未改布局，沿用01已视检样式，本轮实际浏览器断言通过，非真实师生或性能验收。应用锁/工具链见[依赖](./dependency-baseline.json)、[工具链](./toolchain.json)；根锁不变，未联网安装或关闭供应链检查。

[独立进程回执](./process/receipt.json)：创建queued→独立Worker一次受控传输并成功→新进程查询同键原ID（成功1/attempt1）→新请求发送意图同步落盘后实际SIGKILL→新进程以受控时钟跨过租约检查，uncertain且父预留/成功扣费false、供应商席位仍1→注入**显式fixture供应商结束/费用证据**，席位归0但父仍uncertain/成功未扣。崩溃阶段实际传输调用0，发送意图不是“已确认发送”；其他阶段仅1次合成传输调用，真实云和模型均0。这证明本地进程/持久语义，不证明真实供应商已经执行、停止或签认。

## 失败保留、风险与移交

初次SQL套件因grant保留字导致beforeAll失败/27项跳过，已改字段并重跑，不能把该轮当通过；后续费用证据可选字段的undefined规范化和教练60派发测试后立即请求触发共同6次/分钟的预期写法已修正，保持真实限制不放宽。首轮完整验证在53测试通过后HTTP委托403失败：JSONB重排字段触发旧字符串比较；已改为严格结构等值，补持久委托/重建/注销测试。本轮另补续租和停止时迟到结果反例。旧[FAIL回执](./prior-attempt/receipt.json)原样保留；53份开发/最终原始日志和测试输出以[归档](./raw-development-and-final-logs.tar.gz)保留，可读副本只去ANSI/行尾空白。封存前另发现领取但未发送会提前腾出排队名额，已使其继续占用100项初始等待上限，补验领取100项但零派发后第101项仍拒绝。修复前源码8c8bd1f的[PASS原回执](./prior-candidate/receipt.json)及日志/输入保留为ORIGINAL_SCOPE_ONLY，不冒充修复后范围。新源码提交上重新完整重跑55/55及所有命令通过。

生产共享域必须指向同一原生PostgreSQL实例；本地PGlite验证正式SQL/事务和顺序进程恢复，不验证多进程同时打开同一PGlite目录、原生PG多连接行锁/角色/RLS/TLS或SAE。公共控制行锁优先保证正确性，吞吐和全部时限/容量交P；真实central身份投递、provider幂等/取消/结束/用量确认和SDK重试关闭交I/F10。发送与SQL不能原子提交，未知发送窗口只作保守占用，不能声称每个意图都已实际发送。trusted Report是内部适配器契约，不是可供浏览器或任意外部调用者释放供应商席位的接口。clean install/Node22、镜像/CI、真实core/模型质量、教学及发布未验；详细责任见[8项未验清单](./unverified.json)。

[保全台账](./preserved-inputs.json)核对1669份历史回执/素材的Git blob与SHA256，旧01/L1回执、原94条定义/49项未验清单未变。5份预存并行规划文档保留；本任务状态窄增量独立暂存，不把ADP规划或PRD混入提交。L1-G-F保持039cd733/原候选的PASS范围；当前L2 HEAD不是该冻结源码，L1-I应隔离核验获批源码。**L2-G-F及I/P/RELEASE仍NOT_RUN**，本轮无生产凭据、真实云连接、模型调用、推送或外部发布。下一L2-F09-03回归01/02并补齐完整阶段runner、持久查询/SSE、管理和生命周期；F10仍等待F09整包完成。
