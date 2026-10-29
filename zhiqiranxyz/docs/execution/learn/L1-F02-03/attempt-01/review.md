# L1-F02-03及公共框架整包复核

日期2026-10-29（Asia/Shanghai）；输入main/clean，代码SHA为`dd7e6b14457ef506641e2bf4bb390e76472a1785`。本次验证对象为实现及文档dirty候选，最终提交由Git记录。执行/复核为Codex本地实现和自检，不虚构独立人工签收。依据计划2.3.7、技术2.1.3、PRD1.4.1及F01契约/移交，输出计划2.3.8、技术2.1.4。releaseScope为L1-learn-foundation，只有F功能切片结论。

## 1. 断言及实测

| assertionId | 来源 / 预期 | 实测及证据 | 结论 |
| --- | --- | --- | --- |
| F0203-RUNNER | R-OPS-07、CFG-01、阶段入口；任务/准入/候选/集合严格分开 | verify:f/i/p与release:check入口；未知任务、缺脚本、缺真实阶段集合、空/失败/skip/todo/漏收集均非零；F不查云凭据；I/P显式real、干净候选、前置Gate/工作包证据及摘要，P不接受F替代；I01构建前不要求尚未生成的镜像，实际执行必须固定digest | PASS_F_CONTROLLED |
| F0203-MODE | R-OPS-07、FDE-001/002；默认零真实云，生产real且拒绝fixture | F拒绝production父环境、白名单环境及禁用dotenv、子进程预载远端TCP/fetch、DNS/UDP拒绝；localhost固定回环；生产入口在导入SSR前检查real、HTTPS/CSRF/RDS/TLS并拒绝本地标记/目录、NODE_OPTIONS、管理连接；SDK/池不在校验时连接 | PASS_F_CONTROLLED |
| F0203-COLLECTION | FDE-001、计划2.3；src/tests实际发现且I/P隔离 | src/server/workspace.test.ts和tests均实际运行；测试临时放置I/P加载即失败的模块，Vitest list确认未加载；JSON报告9文件67测试，runner检查全部适用F文件与成功数；I/P只接受各自目录显式注册 | PASS_F_CONTROLLED |
| F0203-DEPLOY | FDE-021基础、计划F02/F08分工；镜像/Flow静态边界 | Node22根锁构建模板、非root生产入口、上下文排除env/私钥/受限教材及构建目录；关闭的Flow步骤契约按F→I构建前准入→镜像/digest→隔离部署→I验证，无DDL；对启用/fixture/latest/空步骤等变异拒绝；新增GitHub fixture CI无发布权限/动作 | PASS_STATIC_ONLY |
| F0203-PERSISTENCE | AUTH-01—03、公共数据职责；实际SSR/API贯通受控持久层 | 工作台固定learner，当前SSO→身份事务→learn_workspace_summary；只返回本人有效无班/班级授权与未删除个人目标数量，停用403、库故障503，不返回空内存成功；本地HTTP关闭服务、修改持久PG目录、重启重新登录后本人目标数变为2，其他用户新增不计入；SSR展示概况 | PASS_F_CONTROLLED |

实际机器回执、测试及逐命令输出保存于[runner目录](./runner/receipt.json)，源码/锁/配置/fixture及本机产物见[fingerprints](./fingerprints.md)。67测试组成：原54测试、网络新增1、runtime4、runner7、src身份过期1；全部通过。11组HTTP覆盖原认证/SSR/API/CSRF及新增持久恢复、客户端无SQL/STS/测试数据库泄漏。

## 2. 验证与失败记录

实际命令为apps/learn目录下`node scripts/verify.mjs F --task L1-F02`；runner依次静态检查、check、test（JSON报告）、build、test:smoke，最终退出0/PASS_F_CONTROLLED。实际Node v24.12.0，使用现有本地依赖缓存；本次没有新增依赖、修改根锁、联网安装或升级共享包。干净安装及目标Node22仍未验收。测试/构建用时是工具日志，不作为性能证据。

首次整包runner的类型/65测试/构建通过，HTTP子进程在沙箱内启动退出，机器回执保留FAIL；随后仅为本机127.0.0.1:3020监听扩大执行权限，沿用相同fixture启动器和出站拒绝后通过。复核补充src实际收集、I/P毒性模块排除和候选证据校验后，67测试及整包重跑通过。没有自动审批拒绝或真实云授权扩展。开发临时数据目录/服务均已关闭清理。

I/P准入正例使用纯函数合成回执，只测试结构、候选、依赖与拒绝规则，不生成真实Gate；CLI实际还须读取证据JSON并核对摘要/id/result/sha。当前没有任何真实I/P/RELEASE注册集合和可用准入；相应命令明确拒绝，不能将框架存在或validate-only当阶段通过。

Flow文件是关闭的步骤契约，含未配置占位符，不是可直接导入的原生云效流水线；本轮不运行docker、Flow、ACR或SAE。Docker基础标签尚未冻结digest，镜像可构建/运行、目标Node22和实际工作负载身份仍须后续验证。GitHub workflow未推送，因此远端CI未执行。

## 3. F02整包复核

| 子任务 | 本轮整包复核 | 结论 |
| --- | --- | --- |
| F02-01 | 保留其[原回执](../../L1-F02-01/attempt-01/review.md)；认证19、UI2及HTTP认证/注销/撤销/CSRF/DTO边界复验，新增工作台统计不扩大岗位权限 | DONE，F受控 |
| F02-02 | 保留其[原回执](../../L1-F02-02/attempt-01/review.md)；SQL/事务/Access12、作业9、对象/STS8回归；初始化增加002及明确角色授权，生产不自动DDL | DONE，F受控 |
| F02-03 | runner、模式、收集、部署静态及实际工作入口SQL贯通，67测试/11组HTTP；职责与剩余未实现业务明确 | DONE，F受控 |

整包按任务卡交付本地可构建/运行的正式框架与适配端口，零真实云调用有受控证据；不将基础工作台当作完整课程/授课/资料交付。开发持久fixture由独立preload引导，PGlite仍为devDependency；真实模式复用标准PostgreSQL驱动，启动不执行初始化。生产Docker仅复制Nitro产物与生产入口，不复制fixture bootstrap/seed。

## 4. 移交与状态

| assertionId / sourceTask | targetStage / targetTask | 状态 | missingPrerequisite / 义务 |
| --- | --- | --- | --- |
| F0203-H01 / 本任务、课程/资料契约 | F / L1-F03—F06 | NOT_RUN | 课程/目录/三媒体、发布/授课/审批/转换/HTTP网关、常驻作业和个人/岗位实际业务；按各卡逐项注册断言，基础统计不代替它们 |
| F0203-H02 / FDE-021、交付配置 | F / L1-F08 | NOT_RUN | 多提交影响分析、首建/缺基准全量、Web/Worker/转换器及受影响www/api清单、原生Flow映射、候选/回滚配置；关闭的占位契约不得直接启用 |
| F0203-I01 / CLOUD-01—03-L1、R-OPS-07 | I / L1-I01 | NOT_RUN | L1-G-F及本期实际I集合；Node22/干净安装、镜像实际构建/冻结digest、远端CI/Flow/部署、真实SSO/RDS/OSS/SAE OIDC及角色/网络/TLS，显式管理身份准备SQL |
| F0203-I02 / AUTH/USE/UPDATE与AC-OPS | I / L1-I02 | NOT_RUN | I01、完整领域流程及实际环境；跨应用/角色/撤权/持久作业/受限对象正确性，保持性能独立 |
| F0203-P01 / AC-OPS-04/05 | P / L1-P01 | NOT_RUN | G-I及冻结候选；真实负载、时限、资源、并发/恢复等全部性能，不把本地目录恢复功能当RPO/RTO成绩 |
| F0203-P02 / AC-CLASS/OPS | P / L1-P02 | NOT_RUN | P01、安全/内容/参与者与设备准入，真实教学与交接；发布另属RELEASE |

最终文档一致性：38包114子任务，F01/F02共2包6子任务DONE，其余36包108子任务NOT_STARTED，9Gate NOT_RUN；依赖、67需求/50平台AC/18线下AC及工具优先链不变，前序证据不修改。下一项L1-F03-01；本轮不继续开发后续业务。按用户要求生成本地Git提交，不推送、不部署。

归档日志仅规范化行尾空白；原始runner目录仍保留未修改输出。日志规范化不改变失败/通过状态或执行内容。
