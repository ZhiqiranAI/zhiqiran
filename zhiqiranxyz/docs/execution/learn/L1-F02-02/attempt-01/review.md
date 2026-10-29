# L1-F02-02执行与受控复核回执

日期2026-10-29（Asia/Shanghai）；输入代码`fed2bfbfc3b01cc7248e54f5893b538ef6faca28`，main起始clean。本轮针对dirty代码与文档候选自检，最终提交由Git记录；执行/复核为Codex，不虚构独立人工签收。来源：实施计划2.3.6、技术2.1.2、PRD1.4.1及L1-F01的范围/34契约/阶段断言。releaseScope仅为F02-02公共持久层与授权/对象/作业端口的fixture功能切片，不代表F02整包、课程业务或平台可发布。

实际代码、SQL、锁、fixture及本机构建指纹见[fingerprints](./fingerprints.md)，最终类型/测试/构建输出见[validation.log](./validation.log)。前序F01和F02-01证据不修改。本次同步计划2.3.7与技术2.1.3；PRD需求与AC原文不变，只有配套版本引用更新。

## 1. 交付及验收

| assertionId | 来源 / 验收条件 | 实测与证据 | 结论 |
| --- | --- | --- | --- |
| F0202-SQL | R-OPS-07、AUTH-02/03；公共初始化即容纳无班/个人，身份与业务权利分离 | 001-foundation.sql实际在PGlite执行；自学class_id为NULL、cohort同课程/开课安排/成员外键、活动自学NULL安全唯一；个人目标可不带enrollment/class，双用户及两班fixture；无历史表、自动DDL或演示seed | PASS_F_CONTROLLED |
| F0202-TX | UPDATE契约、旧FDE-003；同连接事务与权限快照，失败整体回滚 | createDatabase参数绑定、REPEATABLE READ、事务局部actor/surface；实际唯一约束失败后首条写入不存在；隔离级别及事务后身份清空验证；Web/Worker角色仅获准函数，直接表读、Web领取、无actor调用拒绝 | PASS_F_CONTROLLED |
| F0202-ACCESS | AUTH-01—05、USE；服务端固定入口，按当前交付方式判定且最小DTO | 无班/个人本人读取；跨人、过期/撤销、停用、教师讲义学员入口、管理阅读拒绝；教师无需enrollment，管理仅预览；个人前置不取他人成绩；cohort检查确切课次/班级/nonce，归档不赠自学权；隐藏/环目录、无trial_access试用拒绝；对象DTO不含键 | PASS_F_CONTROLLED |
| F0202-RDS-ERROR | R-OPS-07、旧FDE-003；数据库故障与约束错误有稳定结果 | 实际SQL约束回滚；注入连接08006映射DATABASE_UNAVAILABLE且不暴露host/password、不隐式重试；唯一/FK/检查类映射DATA_CONFLICT，权限42501映射ACCESS_DENIED；fixture拒绝构造真实连接操作 | PASS_F_CONTROLLED |
| F0202-STS | 旧FDE-004、CLOUD-03-L1；受控RAM角色/STS刷新、无默认凭据回退 | 显式SAE OIDC配置桥接共享刷新钩子；构造无SDK调用，注入初次及刷新凭据；故障不回退env/static/IMDS，后续受控请求可恢复；缺注入的fixture真实凭据来源拒绝；没有实际读取令牌文件或请求RAM/STS | PASS_F_CONTROLLED |
| F0202-OBJECT | USE-03—05、旧FDE-004；私有对象先授权后读取，哈希/Range/取消正确 | 当前统一认证fixture→SQL→共享OSS注入客户端贯通；撤销会话后下一读取在SDK之前拒绝；删除/错误哈希、原件read/preview拒绝；受控HEAD/Range/取流、私有ACL/禁止覆盖上传、SHA-256与ETag区分、大小/前缀/多段Range及上游取消验证 | PASS_F_CONTROLLED |
| F0202-JOB | R-OPS-05、AUTH-06；持久、幂等、限次/取消、委托与租约隔离 | 同键同内容复用、变化冲突；本地文件PG关闭重开后仍可领取；最多3次领取，过期重领加代数，旧worker/租约提交拒绝；只有活租约可读指定输入，输入Cookie/多余字段拒绝；账号/来源/管理grant/委托撤销或过期拒绝；ready产物所有权/哈希/源依赖与成功审计原子提交，重复完成不二次审计 | PASS_F_CONTROLLED |
| F0202-BOUNDARY | R-OPS-07、CFG-01；fixture无真实云调用，服务端不进客户端 | 沿用F启动器白名单和非本机TCP拒绝；服务工厂不在启动时建库/连云；PGlite仅devDependency；54测试、构建及本机HTTP客户端检查无认证/SQL/STS/测试数据库实现泄漏；共享源码与www/api未改 | PASS_F_CONTROLLED |

AccessService和作业端口已可注入正式事务驱动，但本轮没有新增公开课程/文件/作业API，也没有常驻Worker、PDF转换、HTML清理、内容发布/审批写入业务。F02-03承接应用受控持久层贯通；F03—F06实现各自完整领域流程与HTTP入口。reviewer/operator及toolRunId跨域事实尚未实现时默认拒绝。安全预览ready等标志在测试中由受控夹具准备，不代表已有转换器；源文件实际上传的SHA由共享对象适配器计算，本轮读取授权检查的是登记哈希一致性，不将ETag等同SHA。

## 2. 实际验证与限制

工作目录`zhiqiranxyz/apps/learn`；本机Node v24.12.0；模式fixture。现有F启动器先生成路由并预载出站拒绝，测试的RDS/凭据/OSS均为本地SQL或注入传输，无真实SSO/RDS/OSS/RAM/STS/OIDC/模型调用。

| 实际命令 / 检查 | 结果 | 证据范围 |
| --- | --- | --- |
| `node scripts/run.mjs check` | 退出0 | src/tests/配置类型及生成路由 |
| `node scripts/run.mjs test` | 退出0，6文件54测试 | 原25测试保持通过；新增SQL/Access12、作业9、对象/STS8，共29测试；单进程本地功能结果 |
| `node scripts/run.mjs build` | 退出0 | client/SSR/Nitro产物；新端口尚未挂入路由，不宣称构建已执行这些端口 |
| `node scripts/run.mjs test:smoke` | 退出0，PASS_FIXTURE_HTTP_ONLY | 10组SSR/API/登录/注销/CSRF/404与客户端边界；仅127.0.0.1:3020临时服务，结束关闭；realCloudCalls=0 |
| 根锁语义与指纹检查 | 退出0 | 仅learn增platform/credentials既有解析及PGlite测试依赖；既有importer/解析不变，新增包完整性与下载tar一致 |
| 文档状态/需求/依赖/本地链接检查、`git diff --check` | 退出0 | 5子任务DONE/109未开始；F01 DONE/F02 IN_PROGRESS/36包未开始；9Gate NOT_RUN；67R/50AC/18线下AC、依赖和原证据不变 |

失败/修正：初始化SQL首轮CASE表达式括号错误与新增类型约束不匹配，修正后重新执行SQL及类型/测试；流取消测试在abort后才等待close导致漏掉同步事件并超时，改为先监听error/close后触发取消，54测试最终通过。新增到期用例初次将valid_until移到默认valid_from之前，被数据库检查约束正确拒绝；改为合法的历史起止时间后通过。复核补充缺失surface/NULL action及NULL租约拒绝、授权事务结束后才取对象流以保留OSS错误码（组合用例验证）、REPEATABLE READ、NULL代数拒绝、作业限定输入端口及预览grant撤销/产物依赖检查后再次整体验证。HTTP冒烟仅为沙箱外本机listen申请执行权限，仍经同一fixture启动器与出站保护，未扩大云授权。

依赖准备：本机没有PostgreSQL/docker可执行服务，新增测试专用PGlite0.3.14（Apache-2.0，无依赖），通过npm固定包下载并核对tar SHA-512，只有此包新增锁解析。原共享OSS ignored链接指向已不存在的临时目录，恢复ali-oss6.23.0/@types6.23.3/credentials2.4.5固定直接版本到本地临时缓存，未修改共享源码或既有锁解析。下载npm工程依赖不等于连接业务云。现有pnpm离线安装器仍缺@reflink/reflink缓存，未宣称全新frozen安装成功；使用本地依赖链接完成验证，完整干净安装及Node22目标环境仍需CI/I环境验证。

PGlite执行真实PostgreSQL SQL并支持本地持久目录重开，证明本切片SQL、回滚、权限函数与持久状态语义；它是单连接嵌入式测试数据库，不能证明真实RDS多连接SKIP LOCKED争用、连接池复用隔离、云网络/TLS/生产角色，亦不是性能/恢复时限证据。测试/构建日志的耗时不用于P判定。SDK桥接采用显式OIDC来源，共享钩子内部名ecs_ram_role被覆盖，不据此假定SAE存在ECS元数据。

## 3. 移交与状态

| assertionId / sourceTask | targetStage / targetTask | 状态 | missingPrerequisite / 待验证内容 |
| --- | --- | --- | --- |
| F0202-H01 / 本任务与F0201-H02 | F / L1-F02-03 | NOT_RUN | 完整F/I/P runner、测试发现、镜像/Flow静态配置、real/生产拒绝fixture及页面业务受控持久层贯通；不提前宣称本任务是整包关口 |
| F0202-H02 / AUTH/USE/UPDATE、旧FDE-005/006/025 | F / L1-F03—F06（按卡片依赖） | NOT_RUN | 内容/目录/授课绑定、发布与nonce退役写入、审批/派生失效、安全转换器与HTTP网关；不能以前端ready标志或临时seed替代 |
| F0202-I01 / CLOUD-01—03-L1、AC-OPS-03 | I / L1-I01 | NOT_RUN | L1-G-F、真实SSO/RDS/OSS及SAE身份/令牌挂载/RAM权限；Node22/干净安装；真实SQL初始化角色、TLS、事务/多连接/池隔离和STS刷新/ACL/未授权拒绝 |
| F0202-I02 / AUTH-01—06、USE、R-OPS-05 | I / L1-I02 | NOT_RUN | I01及本期领域流程齐备；多入口/角色组合、撤权传播正确性、作业实际Worker授权输入与产物、对象原件/预览及转换隔离的真实贯通；不测时延 |
| F0202-P01 / AC-OPS-04/05、R-OPS-05 | P / L1-P01 | NOT_RUN | L1-G-I与候选环境；实际负载、租约争用、资源隔离、截止/恢复时限及回收，不把本地SQL/日志耗时当性能通过 |
| F0202-P02 / AC-CLASS/OPS及试点 | P / L1-P02 | NOT_RUN | 性能与安全准入、真实教材/参与者/设备及交接，保持教学验收独立 |

结论：L1-F02-02 DONE（F受控范围），L1-F02包IN_PROGRESS；01/02已完成，下一项03仍NOT_STARTED。共5子任务DONE/109未开始；F01包DONE，其余36包未开始，9Gate保持NOT_RUN，未给任何组合AC或I/P/RELEASE通过结论。按用户指示生成本地Git提交，不推送、不部署，不自动继续03。
