# ZhiqiranXYZ 学习应用开发实施计划

**版本：** v2.4.84<br>
**日期：** 2026-11-12（Asia/Shanghai）<br>
**清单：** 3期、42个工作包、126个执行子任务、9个阶段Gate。73个子任务DONE、L1-I02-02为IN_PROGRESS、0个FIX_REQUIRED、52个NOT_STARTED。24包DONE，L1-I02为IN_PROGRESS，其余17包NOT_STARTED。L1-G-F 对 L1-I02-02 独立切片候选 1822acc、A 批历史候选 c89cd5f、原候选 69d028d 与 L1-I02-01 实测候选 23f1dfd 均为 PASS/READY，0f8698f、cf96f17、d3737f0、0297e35、2cd1fce、884a85b 与 039cd733 回执按原范围保留。L2-G-F对43fb4d8为PASS/READY（原3158131为FAIL/BLOCKED），其余7个Gate为NOT_RUN。<br>
**原则：** 完整业务功能优先 → 功能开发F → 实际联调I → 发布前验收P → RELEASE；下一期F可在上一期G-F后启动，实际I/P/发布按期串行

依据：[平台PRD v1.5.3](./ZhiqiranXYZ平台PRD.md)、[学习应用技术方案 v2.2.62](./ZhiqiranXYZ学习应用技术方案.md)、[线下教学需求规范 v1.5.1](./ZhiqiranXYZ线下教学需求规范.md)。重构前仓库HEAD为`2cc1695`。[提示词工作坊与工具应用设计 v1.1.2](./ZhiqiranXYZ提示词工作坊与工具应用设计.md)继续适用：按用户确认的当前及未来版本闭源授权复用prompt-optimizer，提示词工作坊为首个工具、资料问答为第二个工具。2026-10-30按用户决定，将ADP FDE定为首门线上课程，以课程大纲 v1.3统一备考系统策划 v1.3，增加认证测评与补弱工作包；原知识问答六单元转为该课实践支线，原线下教学、两工具、权限及既有验收阈值保留。复核见[覆盖与阶段复核记录](./ZhiqiranXYZ实施计划覆盖与阶段复核记录.md)。该次课程范围调整只修改文档，不实施新增能力，不回填历史运行证据或改变已有完成状态；当前执行以任务卡和最新追踪记录为准。

格式参考用户指定的CLOUD_EXECUTION_PLAN.md，采用“范围—规则—顺序—任务卡—Gate—验收—追踪—估算—风险”结构。参考文件是结构素材，不继承其产品、技术选型、人员、任务状态、专属脚本、性能数值或发布授权。当前平台不因参考文件或用户举例新增Tair、Redis、消息队列或其他服务。

导航：[范围](#scope) · [阶段规则](#rules) · [执行顺序](#sequence) · [工具启动与验收](#tool-startup) · [L1线下教学](#l1) · [L2自学与工具](#l2) · [L3学习教练](#l3) · [Gate与发布前验收](#gates) · [追踪与旧任务映射](#trace) · [估算](#estimates) · [当前起点](#tracking) · [L1 联调归档](./admission/l1-i02-archive.md)

<a id="scope"></a>
## 1. 交付范围与完整业务结果

### 1.1 三期范围

| 期别 | 完整业务结果 | 本期发布声明 |
| --- | --- | --- |
| L1 线下教学与资料交付 | 编辑导入→审批发布→班级/课次→教师授课→学员取得材料→断网备用→结课访问；FDE D02/D06/D16及第二门测试配置贯通 | 只开放验收通过的线下教学范围；自学、独立工具、教练入口标记未开放，不称平台首版完成 |
| L2 无班自学与工具实践 | 无班权益、课节与个人前置、个人实践、导师反馈、复测与成果；提示词工作坊和资料问答实验台 | 首批开放通过验收的非 ADP 自学条目及两工具并回归线下。ADP FDE 课程、题库与模考走后续课程开放检查点。 |
| L3 学习教练与平台首版 | 基于证据诊断→分级提示/初评→导师纠正→确认下一步→复测与迁移→跨会话恢复；运营及平台总体验收 | 累计77项需求、60项平台AC及18项线下AC全部收口后，才声明平台首版完成 |

每一期均交付正式页面、服务端规则、持久化代码、权限、后台作业、管理操作和失败处理，不把数据库表、API空壳、静态页面或固定成功mock作为完整业务。F完成是本期声明范围在受控环境中实现并验证，不代表真实云、模型、性能或发布通过。

后续首门正式线上课程为 ADP FDE 认证通关课：40节视频共580分钟、40篇图文、240道练习题、120道模考专属题组成两套各60题/90分钟的模拟卷；20题入学诊断从240题抽取。原“从资料到可验证的知识问答助手”六单元复用为本课实践支线，保留三种媒体样例、起点基线、正式任务、两个平行复测、迁移任务与实际运行证据，不另计首版第二门独立课程。ADP真实环境中的搭建/评测证据与站内工具输出分别验收；线下FDE D02/D06/D16保持独立范围。两工具及其优先级不变。第三个工具、图像/多轮提示词、用户自带密钥与自动优化循环另行扩展。完整FDE45天教材、线上训练营、支付/订阅、证书、官方考试系统对接、直播、全站搜索、课程历史浏览、公开作品分享、任意代码执行均后置。第二门测试课程只验证配置能力，不冒充交付教材。

内容复用映射以PRD第14章为准；本期只提供当前教材与更新说明，保留题目/试卷/判分的当次快照以解释历史成绩。新增R-CERT-01—10和AC-CERT-01—10由L2-F12—F15、F07及后续课程 I/P 检查点承接；历史L1-F01的67需求/50平台AC基线仍是当轮证据，不冒充已验新增要求。

按2026-11-11用户确认的分阶段集成与媒体补齐安排，L2-F07先接入已有课程图文、学习材料、题库及实践任务，并在本地受控环境验证学习与测评流程。F07-01接入样板，02接入全量文档与题库，03验证完整流程及逐课补媒体机制；真实录屏、ADP操作证据、连续试讲和独立试学不再作为F07前置，缺项逐课保持待补充/待验证，不伪造媒体或实际结果。集成后逐课制作、审核与挂接视频，并在获准环境完成真实验证；内容负责人记录来源、使用权、产品版本、录制日期和复核结果，F开发及runner不代录真实云操作。真实ADP复现归后续课程联调，实际试讲/试学/施测及教学验收按相应检查点取得；本轮不降低正式开放条件，不产生云操作或发布授权。

<a id="first-batch"></a>
### 首批发布范围与执行顺序

首批包含 L1 线下教学、L2 无班自学及两项工具。L1 首批按[文档交付与验收边界](./release/first-batch.md#l1-document-scope)关闭待批 PDF/DOCX 的站内预览及实时转换，保留审批、授权交付与撤销。维持 `L1-RELEASE → L2-I01 → L2-RELEASE` 的实际发布基线约束。L2-F08 可在 L1-G-F 的既有前置下先做本机回归，首批 L2 的 Gate 仅按纳入范围判定；ADP FDE 的 F07 可在既有功能依赖满足后，以隔离候选先做本地文档与题库集成，不再等待首批 L2 实际发布或媒体齐套；其真实联调仍等待首批 L2 实际发布基线，独立保存课程联调、验收和开放证据。首批封板及回退均须证明 ADP 服务端拒绝访问，正式内容和受众按正向清单审批。[首批范围与后续 ADP 准入](./release/first-batch.md)。

### 1.2 业务与架构不变量

1. **线上自学不强制关联班级；个人学习进度、任务和复测独立管理。** 允许个人前置任务，不允许统一开班日、班级进度、课堂发放或他人完成情况决定自学解锁。未来训练营另启班级能力。
2. L1公共模型从初始化即容纳`self_paced / cohort / personal`，班级不是全局必填；尚未上线的模式保持拒绝或未开放，不创建虚拟班级。
3. 教师按课程/班级职责，导师按课程提交或指定尝试分配履职；二者不必持有学员权益，导师不默认读取私有草稿或教师讲义。多角色入口不合并权限。
4. 教材仅展示当前发布内容，班级不复制教材；个人作品版本、评价快照、审计与运行备份独立保留，不能恢复已撤销资料。
5. `apps/learn`承担学习业务，新增`apps/tool`统一承担工具目录、页面、API、运行与管理；`apps/www`只承担平台公开入口及导航链接，`apps/api`保留统一认证。旧www执行接口迁移时关闭，不保留代理。共同契约、鉴权和运行记录贯通，不把学习业务塞入认证中心。
6. 继续采用现有TanStack Start/React/TypeScript、服务端PostgreSQL与OSS设计，以及 GitHub → 云效 Flow → ACR → 阿里云 ECS 交付方案。ECS 专项联调暂停，待购置目标主机后随首次部署执行适用验收。RDS持久任务表承担租约/幂等，不新增Tair或外部队列。F仅编写和受控验证这些正式实现，真实服务接入由I执行。
7. 全新RDS初始化、不转移旧数据、不建迁移历史表的既定约束保留；运行身份与初始化身份分离，Web启动和流水线不自动执行DDL。L1发布后出现增量表/列时，须先形成兼容且可重复执行的前向变更SQL及维护方案，在当期I/P验证；不得重跑清库初始化、破坏既有数据或因分期而偷偷引入迁移历史。必要时调整模型预置或修改设计后复验。
8. 本计划替代v1.7的执行顺序及旧FDE/XYZ关口，原39个编号仅作第8.4节来源映射，不作为第二套活跃任务重复执行或统计。

<a id="rules"></a>
## 2. 任务与阶段规范

### 2.1 固定字段、状态与证据

编号为`L1-F01`，子任务为`L1-F01-01`；L1—L3是业务交付期，F/I/P是执行阶段，RELEASE是实际发布工作包。每包固定3个子任务，按01→02→03执行；depends_on为启动01的前置，包DONE要求3子任务及其依赖全部完成。若需额外子任务依赖，必须先在卡片登记，不以包级图掩盖真实前置。

每卡包含责任岗位、依赖、需求、实施路径、交付及验收、验证入口和移交。PM为产品，BE为后端，FE为前端，CE为内容工程，TE为教学，AI为模型工程，QA为测试，OPS为运维；L1-F01已登记岗位席位、逐包责任及实名/容量未分配项和到期影响；后续执行回执据实填写人员，不虚构已有人手或独立签收。评审按本项目职责进行，不继承参考文件的签字流程。

任务状态：`NOT_STARTED → IN_PROGRESS → IN_REVIEW → DONE`，缺陷为`FIX_REQUIRED`，阻塞原因另记。Gate取值为`NOT_RUN / PASS / FAIL / BLOCKED`，准入取值为`NOT_ASSESSED / READY / BLOCKED`。当前统计见文首。任务、准入和Gate按各自验收条件及回执登记。

回执至少包含任务/子任务/原子断言ID、来源条款、阶段、责任/复核人、releaseScope、代码SHA及dirty状态、锁文件/内容/规则/模型/fixture摘要、镜像与环境配置、实际命令/退出码、预期/实测、原始证据、缺陷、移交、时间和结论。拟存于`zhiqiranxyz/docs/execution/learn/<task>/<attempt>/`；规范、L1-F02/L1-F03整包证据已建立；runner由L1-F02-03交付，后续任务逐项登记适用集合。

未到阶段的I/P断言为NOT_RUN，不计F失败，也不计F通过。仅到执行时实际受阻才记BLOCKED。每条移交记录`assertionId / sourceTask / targetStage / targetTask / status / missingPrerequisite`，禁止用“后续测试”没有责任任务地丢弃要求。组合AC可拆子断言，只有全部必需子断言有适用证据才将整条AC记PASS。

### 2.2 F/I/P/RELEASE硬边界

| 阶段 | 本阶段执行 | 本阶段不执行或不作为准入前置 |
| --- | --- | --- |
| F 功能开发 | 完整业务代码、SQL/约束/正式适配器、页面、作业、配置、构建；单元/契约/受控端到端及功能正确性验证 | 不创建、探测或连接任何真实阿里云生态服务；不连RDS、OSS、Tair、RAM/STS、ECS、云效、ACR、SLS、百炼等；不调用真实计费模型/供应商；不做任何性能测试；缺云账号、凭据、网络不阻断F |
| I 实际联调 | 本期 G-F 及适用的上期 RELEASE 后，执行各期定义的真实资源、业务权限、质量与故障验证。L1 使用受控身份与真实 RDS/OSS 验证业务。ECS 部署、真实身份与运行恢复待购置目标主机后验证 | 不进行压测、基准、吞吐、容量、资源占用、长稳、响应/传播/同步耗时、调度时限或RPO/RTO达标测试 |
| P 发布前验收 | 本期G-I后，在生产等价的隔离候选环境执行全部适用性能、时效、容量、恢复时限、安全封板、受限真实教学试点和交接 | 不把尚未通过的首次性能验收移到正式上线后补做；不以F/I成功代替P，不要求RELEASE先完成 |
| RELEASE 实际发布 | 本期G-P后推广同一已验证候选、实际功能冒烟、范围启用、监控值守及回退交接 | 不补签遗漏的P性能测试，不扩大releaseScope，不以G-P当作已上线回执 |

“正式发布前测试”允许在隔离测试/预发布目标部署候选以取得I/P证据；这不等于向正式用户启用，也不绕过RELEASE。I内部测试账号与P真实试点名单必须分别明确，沿用全部权限与内容审批。

F可使用内存端口、确定性传输模拟器、本地文件存储、可选本地PostgreSQL容器做功能验证；它们不是生产选型。与数据库语义相关的事务/约束必须使用能证明该语义的本地测试或明确移交真实服务断言，不能用永远成功的stub冒充事务已实现。适配器、重试、条件SQL、鉴权和作业代码必须在F完成，不能把缺业务实现藏到I。

默认开发启动、构建、测试和普通CI使用明确`adapterMode=fixture`，SDK延迟创建、传输可注入，并以出站拒绝/调用记录证明零真实云调用；不读取现有`.env.local`中的真实云凭据，不启动远端健康探测、初始化、在线schema拉取、镜像推送或云效执行。标准依赖安装与离线构建可按工程条件准备，不把禁止云业务连通误读为禁止本地依赖使用。I/P/生产显式`adapterMode=real`且校验必需配置，禁止fixture或自动回退。

时间和数量的**业务规则**仍在F实现：120秒排队/执行、内部重试、两工作日导师队列、保留期、租约、预算、撤销和复测日期，以受控时钟及固定事件证明状态转移。争用、重复提交和乱序的结果正确性可在F受控验证、I真实验证；测多少并发、多久完成、占多少资源或能否满足恢复时限均只在P。真实模型60次质量评测属于I的结果核验，不等同性能；其耗时不作为I放行指标。

### 2.3 拟建验证入口与日常检查

以下为分阶段脚本契约。L1-F02已交付基础check/test/build/start、verify:f/i/p、release:check与本地/HTTP检查；真实阶段集合及领域命令随相应任务注册，缺集合/脚本非零退出，不能因存在runner宣称业务已完成：

| 入口（在learn包内） | 作用与阶段 |
| --- | --- |
| `check / test / build / start` | 类型、src/tests收集、Node/jsdom、构建与SSR；开发默认fixture；部署启动必须显式real |
| `verify:f -- --task <ID>` | 仅本期受控功能断言及零云出站检查；不检查I/P凭据 |
| `verify:i -- --task <ID>` | 校验阶段准入后执行真实环境/业务/质量断言，无性能 |
| `verify:p -- --task <ID>` | 校验G-I及冻结候选，执行性能/时限或P教学验收；不能提前从默认test调用 |
| `release:check -- --phase <Lx>` | 核验G-P、前期发布、镜像/配置/范围和操作清单；执行正式部署仍属于RELEASE任务 |
| `test:e2e / test:bundle / test:learning / test:tools / test:coach` | 按stage使用fixture或real；静态和受控功能默认F，真实质量由I runner显式调用，性能由P runner单独调用 |
| `test:db / test:storage` | 专用真实RDS/OSS功能集成，仅I显式调用；本地DB测试另名`test:db:local` |
| `db:plan / db:apply / db:check` | F只生成/审查SQL或应用本地DB；真实测试目标的初始化/前向变更由I中的独立身份显式执行，正式目标另按已验证手册在RELEASE执行；不由Web或Push触发 |
| `content:validate / content:import / jobs:run / verify:prd` | 内容/依赖校验、工作稿导入、持久作业及需求追踪；按模式明确运行，导入不自动发布或批准下载 |

当前可用`pnpm --dir zhiqiranxyz/apps/learn run verify:f -- --task L1-F02`及`--task L1-F03`（包含01/02/03完整适用断言），也可精确选择三个子任务；F03包含受影响www本地验证。现另已登记F04/F05整包及各子任务、L1-F06-01（含受影响www）及02/03与F06整包（含受影响www）；现已登记L1-F07整包及01/02/03（均含受影响www），覆盖来源、独立学员编排及完整发布物/受控演练。L1-F08整包与01/02/03均已登记（含受影响www），整包才写入L1冻结候选。现已登记L2-F10整包及01/02/03：固定A/B重建、请求级桥接、历史契约及受影响tool/独立Worker重启升级回退；整包才写F10局部冻结候选，不提高L2 Gate。现登记L2-F11整包及01/02/03：优化/迭代、同条件A/B、实际私有资产/不可变版本/历史/删除恢复与固定版本升级回退、质量数据集结构验证；整包绑定当前提交源码并冻结F11局部候选，真实质量和L2 Gate仍未验。现另登记L2-F01-01个人自学权益、登录领取与授予/续期/撤销、受控7天起止及实际页面/重启验证；现另登记L2-F01-02三种课节、逐part鉴权播放/字幕、稳定双向映射与更新held/显式重验，包含实际解码浏览器及01权益回归；现登记L2-F01-03个人前置、独立三类结果契约及引用/循环/可达校验；完整F01回归01/02/03全部66断言及三浏览器并冻结本地候选，不提升Gate，实际F03提交评价后续接入。现登记L2-F02-01人工目标/可用时间/原始基线及四浏览器回归，仅本项切片；现登记L2-F02-02账号阅读/播放/草稿/准备、必修与复测独立展示及五浏览器回归；现登记L2-F02-03暂停/恢复、旧页面冲突与保存中断恢复，完整F02回归01/02/03共94适用断言及六浏览器并冻结本地候选；现登记L2-F03-01本人尝试快照、原始成果草稿、受控附件和明确提交及七浏览器回归；现登记L2-F03-02原件最终判定、逐提交导师队列、两个工作日/超时升级和追加纠错及八浏览器回归；现登记L2-F03-03及完整L2-F03，含迁移、历史反馈、跨模式及线下提交。真实阶段仍按既有准入。其余未实现任务明确拒绝；任务须随实现登记集合，未登记时拒绝。L2-F09-01先建立tool的本地check/test/build、fixture及零云出站检查，F09-03再补齐对应阶段runner并回归前两项；工具自己的检查和功能断言由apps/tool及其依赖包执行，learn只负责学习域及跨应用编排；api或共享包变更验证受影响消费者，不能只跑learn就宣称全部通过。未知任务、缺脚本、空套件、缺本阶段断言、失败或模式混用均非零退出，不使用`--if-present`或`passWithNoTests`隐藏缺失。 tool 验收入口已登记L2-F04-01/02/03及整包，含learn与tool回归、跨应用浏览器、独立问答 Worker及20题本机验证。 L2-F05-01 已登记双应用成果委托验收。 L2-F05-02 已登记本人导出和 ZIP 清单验收。 L2-F05-03 与整包入口已登记撤销、回收与恢复验收。

L1-F01是规范任务，其本地文档/契约检查不依赖尚未建立的通用runner；L1-F02先建立runner再用其验证。日常只跑当前改动和受影响依赖，阶段Gate跑其完整适用矩阵；无新变更或问题不重复全量。

<a id="sequence"></a>
## 3. 执行顺序与准入

```mermaid
flowchart LR
  L1F["L1 F → G-F"] --> L1I["L1 I → G-I"]
  L1I --> L1P["L1 P → G-P → RELEASE"]
  L1F --> L2F["L2 F → G-F"]
  L2F --> L2I["L2 I → G-I"]
  L1P --> L2I
  L2I --> L2P["L2 P → G-P → RELEASE"]
  L2F --> L3F["L3 F → G-F"]
  L3F --> L3I["L3 I → G-I"]
  L2P --> L3I
  L3I --> L3P["L3 P → G-P → RELEASE"]
```

每期按`I01 → I02 → G-I → P01 → P02 → G-P → RELEASE`串行推进；L2-I01还必须等L1-RELEASE，L3-I01必须等L2-RELEASE。下一期F可在上一期G-F后并行，但不能挤占当前期阻断缺陷修复。下一期代码使用独立分支/工作区及候选清单，不混入前期已冻结镜像或数据结构。

L2工具线优先执行`L2-F09 → L2-F10 → L2-F11 → L2-F04`：工具公共应用→引擎适配与升级→提示词工作坊→资料问答。F09只等待L1-G-F，独立提示词工具不等待课程、目标或教练；学习线F01—F03可并行。保留旧任务ID，新增F09—F11编号不表示排在F08以后。L2仍只有一次G-F/G-I/G-P/RELEASE，两工具均在本期范围；不将开发优先级误作免验提前上线。


同一期同阶段内，可在不违反卡片依赖的前提下并行执行用例。Gate只依赖本阶段任务，RELEASE依赖G-P；末个工作包不反向要求本期Gate或RELEASE已通过。前期任务缺陷由原任务修订并按影响重验，不靠下一期“顺便修复”使前期带缺陷上线。

| 需要提前固定的切片 | 顺序与处理 |
| --- | --- |
| 课程发布与导出相互依赖 | L1-F03用固定已登记产物验证发布协议；L1-F05/F06接实际转换器，再由F08收口，不让发布等导出、导出又等发布 |
| 前置任务与学习入口 | L2-F01交付发布后的前置图/判定契约，F03写真实尝试结果，F08验证入口实际可达；基础任务不得被自身条件锁定 |
| 教练与自学闭环 | L2已有人工目标、基线、导师反馈和复测；L3增加AI教练，不重新建立另一套个人记录 |
| 成果比较与复测记录 | L2-F05先实现比较视图，复测/迁移用已冻结契约样本验证；L2-F06接入真实业务产生的记录，F08贯通，不能让F05反向等待F06形成循环 |
| 内容源稿缺失 | 工程可用明确合成夹具验证机制，L1-F07保留原实际内容要求；L2-F07必须接入已有真实图文/题库/任务文档，缺成品媒体或真实操作证据不阻断F07，登记到集成后检查点；缺必要源文档只阻断对应任务，不伪造教学通过 |
| 真实试点与正式启用 | I完成真实权限及业务验证，P01完成性能，P02按限定名单试用及实际延迟观察；无需先正式发布 |
| 数据演进与前期服务 | 当期F实现兼容SQL与双版本策略，I验证前向变更和数据保全，P验证恢复时限，RELEASE仅按已验证组合推广；失败不得清库回退 |
| 后期候选承接前期修复 | L2/L3的I准入须比对实际前期RELEASE基线，纳入其I/P期间修复或经验证的等效实现；缺失时回当期F补齐并重验受影响断言，不能只拿历史G-F与发布回执组合放行 |

<a id="tool-startup"></a>
### 3.1 apps/tool启动条件与首批任务

当前执行顺序按[首批范围与后续 ADP 准入](./release/first-batch.md)。L1-I01 和 L1-I02-01 已完成。[L1-I01-03 归档](./execution/learn/L1-I01-03/attempt-01/report.md) · [L1-I02-01 回执](./execution/learn/L1-I02-01/attempt-10/report.md)

**L1 现行安排**为补齐首批适用业务验证。候选 `c9ea5a6` 已在上海非生产 RDS 和私有 OSS 分别通过 RV04 换源交付、RV07 关闭预览安全验证。RV06 的真实 RDS 与 OSS 证据已归档。ECS 专项暂停，后续购置目标主机后直接使用。L1-G-I 为 `NOT_RUN`。[RV04 / RV07 现行准入与回执](./admission/l1-i02-02/document-boundaries/README.md) · [RV06 复验](./execution/learn/L1-I02-02/attempt-18/report.md)

L2-G-F 对 `43fb4d8` PASS/READY（仅 F），L2-I01 等待实际 L1-RELEASE 和明确授权。ADP 独立本地支线 L2-F07-01～03 及整包为 DONE / PASS_F_CONTROLLED。下一项为逐课媒体补齐及适用真实验证。[整包回执](./execution/learn/L2-F07-03/attempt-01/report.md) · [补齐清单](./execution/learn/L2-F07-03/attempt-01/follow-up.md)

| 启动批次 | 任务与前置 | 本批通过标准 |
| --- | --- | --- |
| 已完成的首项 | L1-F01-01，DONE；无任务前置 | 三期releaseScope、页面/API/数据归属及来源版本可追踪；67项需求、50项平台AC、18项线下AC均纳入基线，组合AC拆出适用F/I/P断言；没有运行PASS声明 |
| 已完成的契约项 | L1-F01-02，DONE；01已完成 | 身份/权益、无班及个人上下文、工具运行/资产/额度、授权core与升级契约有明确责任域；旧39包映射和真实云/质量/性能移交均有目标任务，不把课程或班级设为独立工具必填 |
| 已完成的规范收口 | L1-F01-03，DONE；01/02及整包复核完成 | 岗位与复核责任、内容缺项、模型/预算配置待办、估算依据及证据规则已登记；未具备输入明确责任与处理点，本地规范检查通过；不等待云账号或后续runner |
| 工具开发前置 | L1-F01完成→L1-F02—F08按各卡依赖完成→L1-G-F | L1全部F适用断言100%通过且有Gate回执；仅L1-F02公共框架完成不能代替L1-G-F，L1内容缺项按F07处理 |
| 工具首批开发 | L1-G-F通过后，L2-F09-01→02→03 | 按第3.2节完成应用/鉴权、运行账本、受控闭环；整包DONE后才启动F10。此时L2-F01—F03学习线可按自身依赖并行 |

工具启动时复用的工程输入来自L1-F01/F02/F08：中央SSO与服务委托契约、通用PostgreSQL事务与作业端口、共享包边界、根锁文件、fixture模式及回执规范。F09负责tool专属接入和验证，不能把L1测试成绩直接当tool通过；也不以尚未完成的L2目标/提交或L3教练作为其前置。F09-01登记tool Web/Worker工具链及后续core运行条件，F10-01再验证固定上游core的实际构建兼容，不为此升级整个仓库。

最小验证能力随F09-01建立：本地check/test/build、fixture配置、禁止加载真实云凭据与出站拒绝从首次运行即生效。该子任务先用本地命令验证这些基础能力，不反向等待F09-03；F09-02沿用它们验证事务与状态。F09-03补齐任务选择、F/I/P准入和完整回执runner，并回归01/02的既有断言。未来命令必须实际存在才能写入回执，本节不构成已执行证据。

<a id="tool-subtask-acceptance"></a>
### 3.2 工具首批9个子任务的验收标准

按F09→F10→F11且每包01→02→03执行；表中“整包DONE”包含该包3个子任务及包级复核。所有标准均为F受控功能标准，真实服务、模型语义质量及性能移交第3.3节；AC编号指需要覆盖的切片，不表示整条组合AC已通过。每项须按第2.1节保留命令、退出码、版本/fixture、正反例预期与实测、缺陷及移交。适用断言全部通过、无未解决的本任务阻断缺陷后才可DONE，不用页面截图或始终成功的stub替代业务证据。

| 子任务 / 直接前置 | 交付与可判定的F通过标准 | 主要验收追踪 |
| --- | --- | --- |
| L2-F09-01 / L1-G-F PASS | tool Web/API及独立Worker可本地构建/启动；首次运行即fixture且零真实云出站、无真实凭据加载。`/`、`/prompt-optimizer`、`/document-qa`与所属子页有路由契约，未实现功能明确未开放；唯一routeBase与保留路径冲突校验通过。受控SSO覆盖登录回跳、注销/撤销、Origin/CSRF及服务委托；跨用户/工具ID拒绝。www普通链接与旧执行停用代码可验证。注册表和运行记录先用显式契约样本，持久接入由02、完整回归由03承担 | AC-TOOL-01/02/07/11；AC-OPS-03的F切片 |
| L2-F09-02 / F09-01 DONE | 显式工具清单、权益、tool_runs/steps/events和xyz_ai_*账本接入正式事务代码；两工具共享成功10次/派发30次等[独立设计第7节](./ZhiqiranXYZ提示词工作坊与工具应用设计.md)及PRD限额，不能按toolId分拆余额。证明同键同输入复用、同键异输入拒绝、持久成功与一次结算原子完成、取消/迟到/租约/重启/未知结果不重复派发；实际发送attempt逐次记账，父请求终结不提前释放未确认结束的供应商席位。用本地事务与故障注入证明关键语义，缺实测的真实服务断言明确移交 | AC-TOOL-02/05/06/09的公共部分 |
| L2-F09-03 / F09-02 DONE | runner拒绝未知任务、空套件、阶段/模式混用及未满足准入的real执行；回归01/02并验证持久查询、SSE序号续订、断线不重发、撤权/删除后拒绝读取。管理发布/停用、目录顺序及合成工具扩展无需修改通用账本；生命周期先交公共端口和契约样本，不等待F11提示词资产或F04问答附件实现。形成F09包级回执及I/P移交 | AC-TOOL-05/06/07/11及生命周期公共部分 |
| L2-F10-01 / F09整包DONE | 内部源码镜像可追溯上游历史；锁定上游SHA、依赖锁文件、Node版本、内部构建摘要及补丁清单，core产物可本地构建/加载；验证上游声明Node ^24.22.1与tool实际运行条件，记录对learn Node 22及共享包的影响。私有core不假设有公共npm包；已确认当前/未来闭源授权登记为依据，第三方许可独立保留 | AC-TOOL-11/12的构建与来源部分 |
| L2-F10-02 / F10-01 DONE | 请求级server-only桥接使system/user优化、迭代和测试走正式core/适配器与可注入传输，AbortSignal、版本快照不串用户。受控响应覆盖非空schema/变量校验、截断、缺终止证据、缺usage、取消和结构修复；未知结果为uncertain，缺usage不计零；格式修复与安全恢复共用一次追加上限，optimize/iterate最多2次实际尝试，SDK无隐式重试。阻断项目方服务仍可完成受控链路，客户端产物不含引擎或密钥 | AC-TOOL-05/08/11 |
| L2-F10-03 / F10-02 DONE | 冻结版本与读取契约，两个可区分候选及历史schema样本覆盖旧queued、A完成/B未派发、Worker重启、升级/回退；旧队列按原构建领取，期限不重置、成功A不重跑，历史读取器不随队列排空删除。升级记录具备影响、采用/忽略变更、补丁、依赖/许可、回退及I/P移交；无生产浮动跟随或自动开放上游新功能。此处不等待F11页面与资产库 | AC-TOOL-12的契约与受控恢复部分 |
| L2-F11-01 / F10整包DONE | 原创四步交互先贯通已实现的优化/迭代、正文编辑、差异、复制与返回；390px窄屏及键盘可用，空白/校验/排队/取消/超时/额度不足等状态明确。原文20k、迭代4k、案例8k码点、20变量/值合计20k及上下文/输出预留的临界与超限反例通过，无静默截断。A/B与持久保存此时只接已冻结契约和标明的未完成入口，不假称可用；02/03完成后回归整个流程 | AC-TOOL-08的交互/输入切片 |
| L2-F11-02 / F11-01 DONE | 单案例A后B串行，同模型/参数/变量/测试输入，保存两侧实际组装消息摘要及版本；system空白案例拒绝，user显式空案例两侧一致。两边有效且比较持久化才结算一次成功额度，正常2次、共同追加最多1次、总计≤3次实际尝试，共享父执行120秒期限；单边失败保留partial与成本，不重跑成功A，unknown不盲重发。用受控时钟及故障传输证明；不将差异或模型自评当质量提升 | AC-TOOL-05/09的功能与账本切片 |
| L2-F11-03 / F11-02 DONE | `/prompt-optimizer/runs`和`/prompt-optimizer/prompts`及详情完成本人历史/资产、变量、不可变版本、冲突草稿、导出/删除/30天恢复；刷新/SSO回跳、跨用户/跨工具ID及撤销来源反例通过。复用F10候选验证实际资产重开、旧历史与队列恢复，再回归01/02实现完整独立工作坊，不必做A/B才能保存。冻结20例质量集（四场景各5，12首次优化含system/user各6、8迭代）及system/user各2个A/B案例和评判依据。固定版本的课程关联/导师只读契约留给F05/F08贯通，真实质量未运行 | AC-TOOL-06/07/08/09/10/12的适用F切片 |

F09用合成工具和契约样本验证扩展性，不提前交付第二工具；F11中跨工具ID的受控反例可使用明确标注的问答记录样本，实际问答链路在F04实现后由F08与I02复验。只有F11整包完成才可称提示词工作坊F功能闭环完成，不能以F11-01页面完成替代A/B、资产或历史验收。

<a id="tool-follow-through"></a>
### 3.3 后续依赖与验收移交

| 后续任务 | 直接前置 | 通过标准及边界 |
| --- | --- | --- |
| L2-F04资料问答 | L2-F11与L2-F02均DONE | 三子任务交付问答独立/课程入口及`/document-qa/runs`子页、附件归属、引用/不足/冲突协议及共享额度；完成输入边界和跨工具反例，真实20题×3质量留I02。仅F11完成而F02未完时不得启动此包 |
| L2-F05成果关联与生命周期 | L2-F03、L2-F04、L2-F11均DONE | 用户确认的固定tool版本关联learn；导师仅可读有效提交，撤销/删除与跨域引用失效生效；导出、历史比较及恢复功能受控验证通过 |
| L2-F06个人复测 | L2-F03、L2-F05均DONE | 复测/迁移、取消延期、跨设备恢复与持久调度受控正确；真实间隔与时限分别交P，不是独立提示词功能前置 |
| L2-F07 后续 ADP 首课 | F01/F03/F04/F06/F12/F13满足；03另等F14/F15。不以首批L2-RELEASE或媒体齐套为本地集成前置 | 按01→02→03接入样板、全量文档题库、完整受控流程及增量媒体机制；随后补媒体与真实验证，真实联调仍等首批L2实际发布基线。 |
| L2-F12—F15认证测评 | F12等F01；F13等F12/F02；F14等F13；F15等F14/F03/F06 | 考纲题库→诊断练习错题→模考报告→规则补弱/治理；F07-03 接现有课程文档与题库，媒体/真实操作后补，后续课程单独复核 |
| L2-F08 首批功能收口 | L2-F05/F06/F11 均 DONE | 无班自学、两工具、L1 回归及 ADP 关闭反例；冻结候选并按首批十个 F 包评审 L2-G-F。 |
| L2-I01→I02→G-I | I01同时等待L2-G-F PASS与L1-RELEASE完成；I02等待I01 | 核对并纳入L1最终发布修复，再真实部署/贯通认证、存储、模型、账本及升级回退。提示词20例×3至少54/60可用且60份均保留变量/硬约束、不编造事实；至少4个真实A/B正常8派发；资料问答另20题×3，30可回答结果≥27符合标准、30缺失/冲突/越权全部正确。最终候选的适用质量证据一致，无性能放行结论 |
| L2-P01→P02→G-P | P01等待L2-G-I PASS；P02等待P01 | 按PRD第13章全部适用阈值实测：72活跃会话、10路视频、三批各5工具父请求（共15父请求、正常18派发），以及恢复RPO≤24h/RTO≤4h；性能通过后真实独立提示词用户和至少2名不同开始日期的无班学员试点，保留实际复测间隔；封板版本、政策、手册和交接 |
| L2-RELEASE | L2-G-P PASS 及 L1-RELEASE 完成 | 同一候选及正式授权，核对 ADP 关闭，开放首批获准自学条目和两工具，先提示词后资料问答。 |

云资源、模型凭据、真实供应商和性能环境按I/P任务取得，不作为F新增门槛；F仍必须交付可进入这些阶段的正式实现。当前没有I/P/RELEASE通过证据，不因本次顺序与验收梳理改变状态。


<a id="l1"></a>
## 4. 第一期：线下教学与资料交付

### F · 完整业务功能开发

<a id="task-l1-f01"></a>
#### L1-F01：范围、契约与分阶段断言基线

- task_id / phase / stage：`L1-F01 / L1 / F`
- owner / reviewer：PM+BE+QA+TE / QA及对应产品、技术或教学负责人；岗位席位/实名缺项见[登记](./execution/learn/L1-F01-03/attempt-01/roles.md)
- depends_on：`[]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（规范包输入完备，仅文档通过）；evidence：[L1-F01-01回执](./execution/learn/L1-F01-01/attempt-01/review.md)、[L1-F01-02回执](./execution/learn/L1-F01-02/attempt-01/review.md)、[03及整包复核](./execution/learn/L1-F01-03/attempt-01/review.md)
- subtask_status：`{"L1-F01-01":"DONE","L1-F01-02":"DONE","L1-F01-03":"DONE"}`
- 需求依据：当轮全部67项需求、50项平台AC、18项线下AC及RV01—RV09；本次新增10项R-CERT/AC-CERT由L2-F12—F15及现行追踪表承接，不改本包历史DONE证据。
- 实施路径（相对zhiqiranxyz）：docs/execution/learn/L1-F01-01—03/attempt-01（基线/契约/登记及复核）；现行三份需求/技术文档。
- 工作量：首轮规划1—2人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f01-01"></a>**L1-F01-01** 冻结三期releaseScope、页面/API/数据职责和来源版本，拆分组合AC的F/I/P原子断言；前期未开放能力保持待验，不删原需求。
- [x] <a id="task-l1-f01-02"></a>**L1-F01-02** 固定self_paced/cohort/personal授权、资料用途、任务/证据、模型/额度和内容更新契约；登记旧39包映射与真实云/质量/性能移交清单。
- [x] <a id="task-l1-f01-03"></a>**L1-F01-03** 登记岗位、内容清单、样章源稿缺项、模型与费用配置待办、估算及候选/证据规则；完成本地规范检查，不要求云账号或后续runner已存在。

- 包级验收：规范、映射和移交完整，未把任何运行断言写成PASS；只解锁开发输入。
- 验证与移交：本地规范/契约检查，不依赖尚未存在runner；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l1-f02"></a>
#### L1-F02：可离线运行的学习应用与共同服务边界

- task_id / phase / stage：`L1-F02 / L1 / F`
- owner / reviewer：BE+FE+OPS / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-F01"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（L1-F01已完成，仅F范围）；evidence：[L1-F02-01受控回执](./execution/learn/L1-F02-01/attempt-01/review.md)、[L1-F02-02受控回执](./execution/learn/L1-F02-02/attempt-01/review.md)、[03及整包复核](./execution/learn/L1-F02-03/attempt-01/review.md)
- subtask_status：`{"L1-F02-01":"DONE","L1-F02-02":"DONE","L1-F02-03":"DONE"}`
- 需求依据：R-OPS-05/07；课程/班级/个人上下文公共契约。
- 实施路径（相对zhiqiranxyz）：apps/learn；apps/www；apps/api受影响接点；共享OSS与auth适配（既有路径按实际确认）。
- 工作量：首轮规划4—7人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f02-01"></a>**L1-F02-01** 初始化@zhiqiranxyz/learn并复用根锁文件，交付SSR、路由、同源API、工作入口和统一认证真实适配器；以受控认证传输验证登录/注销/撤销，禁止演示身份混入real。
- [x] <a id="task-l1-f02-02"></a>**L1-F02-02** 实现通用SQL、事务/对象适配、AccessService及持久作业端口；初始化容纳无班与个人上下文，身份与业务权利分离；受控传输覆盖RAM/STS刷新、RDS错误与私有对象读取，不连真实服务。
- [x] <a id="task-l1-f02-03"></a>**L1-F02-03** 建立F/I/P runner、模式隔离、默认零云出站、测试收集和镜像/Flow配置静态检查；真实开发业务贯通受控持久层，生产显式real且拒绝fixture。

- 包级验收：应用可本地构建启动，正式授权/事务/适配代码存在；零云调用有证据，真实 RDS/OSS 验证移交 L1-I01，真实中央会话移交 L1-I02，目标主机部署相关检查待购置后执行。
- 验证与移交：`verify:f -- --task L1-F02`（L1-F02建立后）；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l1-f03"></a>
#### L1-F03：课程编排、公开发现与当前内容发布

- task_id / phase / stage：`L1-F03 / L1 / F`
- owner / reviewer：CE+BE+FE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-F02"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（L1-F02已DONE，仅F范围）；evidence：[L1-F03-01受控回执](./execution/learn/L1-F03-01/attempt-01/review.md)、[02受控回执](./execution/learn/L1-F03-02/attempt-01/review.md)、[03及整包复核](./execution/learn/L1-F03-03/attempt-01/review.md)
- subtask_status：`{"L1-F03-01":"DONE","L1-F03-02":"DONE","L1-F03-03":"DONE"}`
- 需求依据：R-COURSE-01/04/06/07/08；R-CLASS-01/07。
- 实施路径（相对zhiqiranxyz）：learn内容/管理/发布；www公开目录与试看。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f03-01"></a>**L1-F03-01** 实现可配置课程、稳定章节/块ID、母稿清理及角色DTO，新增第二门合成课程；www只读取独立公开数据，不泄漏受限正文。
- [x] <a id="task-l1-f03-02"></a>**L1-F03-02** 贯通编辑、预览、审核和原子发布，区分草稿/教学验证/网站发布；固定产物夹具验证指纹、nonce、工作稿冲突和失败不影响当前内容。
- [x] <a id="task-l1-f03-03"></a>**L1-F03-03** 实现增删排序隐藏、共享引用和必需输入校验；两班及获准结课用户读取同一当前内容，源更新使旧派生件失效，禁止教材历史回退。

- 包级验收：课程从编辑到可见内容有完整页面/API/状态路径；新增课程不用改代码，试用不等于正式教材发布。
- 验证与移交：整包`verify:f -- --task L1-F03`已通过，包含01/02/03及www受影响回归；子任务精确集合亦已登记；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l1-f04"></a>
#### L1-F04：班级、课次与课堂材料发放

- task_id / phase / stage：`L1-F04 / L1 / F`
- owner / reviewer：BE+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-F03"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（L1-F03已DONE，仅F范围）；evidence：[L1-F04-01受控回执](./execution/learn/L1-F04-01/attempt-01/review.md)、[02受控回执](./execution/learn/L1-F04-02/attempt-01/review.md)、[03及整包复核](./execution/learn/L1-F04-03/attempt-01/review.md)
- subtask_status：`{"L1-F04-01":"DONE","L1-F04-02":"DONE","L1-F04-03":"DONE"}`
- 需求依据：R-CLASS-01/04/05/06/07；线下FR06/10/11。
- 实施路径（相对zhiqiranxyz）：learn班级/成员/授课分配/课次与发放。
- 工作量：首轮规划3—5人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f04-01"></a>**L1-F04-01** 交付邀请、课程职责、班级成员、授课教师、结课期限及撤销管理；自学不因此获得班级或被强制加入班级。
- [x] <a id="task-l1-f04-02"></a>**L1-F04-02** 实现课次、初始与手动环节发放、正文和附件同条件过滤；同一文件不同用途独立绑定，A→B→A不复活退役发放。
- [x] <a id="task-l1-f04-03"></a>**L1-F04-03** 贯通教师发放、学员获取、重复请求、新课次及线下补记；翻页不自动发放，两个班互不影响，补记只记录事实不创建许可。

- 包级验收：班级管理到学员当前可见内容完整可用；发放与下载批准独立，双角色和跨班反例通过。
- 验证与移交：01精确集合`node apps/learn/scripts/verify.mjs F --task L1-F04-01`已通过（143测试/构建/22组HTTP）；02精确集合`node apps/learn/scripts/verify.mjs F --task L1-F04-02`已通过（learn166/www21测试、双构建、25组learn HTTP及www公开SSR）；整包`node apps/learn/scripts/verify.mjs F --task L1-F04`已通过01/02/03并集（learn178/www21测试、双构建、28组learn HTTP及公开SSR），03精确集合亦已登记；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l1-f05"></a>
#### L1-F05：资料审批、安全预览与受控下载

- task_id / phase / stage：`L1-F05 / L1 / F`
- owner / reviewer：BE+CE+FE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-F03","L1-F04"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（F03/F04已DONE）；evidence：[01](./execution/learn/L1-F05-01/attempt-01/review.md)、[02](./execution/learn/L1-F05-02/attempt-01/review.md)、[03及整包](./execution/learn/L1-F05-03/attempt-01/review.md)
- 需求依据：R-CLASS-03/04/06/08；R-COURSE-07/08；线下AC05/06/15—18。
- 实施路径（相对zhiqiranxyz）：learn审核界面/下载网关/作业与隔离转换器。
- 工作量：首轮规划7—11人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f05-01"></a>**L1-F05-01** 实现当前文件、用途、受众、交付方式及条件摘要的审批；授权管理者以真实本地转换器审阅PDF/DOCX的图片或清理HTML，未批原件不可通过预览泄漏。
- [x] <a id="task-l1-f05-02"></a>**L1-F05-02** 交付单文件HEAD/Range、逐请求授权和ZIP作业；任务有租约/代次/限定输入，取消、源替换、委托过期、撤权及旧包均重检；教师可在获批后课前备课。
- [x] <a id="task-l1-f05-03"></a>**L1-F05-03** 贯通下载/拒绝/撤销/重新批准，验证旧nonce、共享回收和跨科目引用；转换器无DB/OSS凭据及元数据通路，超限失败不回退原件。

- 子任务状态：01/02/03 `DONE / PASS_F_CONTROLLED`；已执行整包F断言并集。230测试、Web及ZIP/转换父端/回收三个独立入口构建、36组本地HTTP通过；真实PNG逐页视检、原件及新旧ZIP校验、跨科目独立批准/保留共享字节、冻结后本地实际删除、转换子进程无服务凭据/描述符/网络且超限终止已验证。Linux容器配置仅静态检查，运行和SAE适配留I；www未消费新增契约故未重跑。零真实云，所有Gate NOT_RUN。
- 包级验收：受控环境真实生成并打开预览和材料包；学员永远不能取得讲义/教师原件；云私有取流和生产身份移交I。
- 验证与移交：`verify:f -- --task L1-F05`（L1-F02建立后）；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l1-f06"></a>
#### L1-F06：教师授课、学员实训与离线备用

- task_id / phase / stage：`L1-F06 / L1 / F`
- owner / reviewer：FE+CE+TE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-F04","L1-F05"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（F04/F05及F06三项受控完成）；evidence：[01回执](./execution/learn/L1-F06-01/attempt-01/review.md)、[02回执](./execution/learn/L1-F06-02/attempt-01/review.md)、[03回执](./execution/learn/L1-F06-03/attempt-01/review.md)
- 需求依据：R-CLASS-02/03/05/06/08；线下AC01—04/09/13。
- 实施路径（相对zhiqiranxyz）：learn教师/学员页面；PDF/Word产物与导出。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f06-01"></a>**L1-F06-01** 实现讲义阅读、双窗口投屏、键盘翻页、外部工具切换回位，以及学员目录、材料、实训步骤和项目续作。
- [x] <a id="task-l1-f06-02"></a>**L1-F06-02** 实际生成PDF、Word模板及按角色分包，保存每个产物来源依赖与独立审批；中文/表格能打开阅读，学员包不夹带讲义。
- [x] <a id="task-l1-f06-03"></a>**L1-F06-03** 以本地受控完整路径检查直接调用、SSR/hydration/预加载/复制/缩略图和下载，实际断网打开备用包；不进行翻页耗时或并发测量。

- 01历史执行状态：`DONE / PASS_F_CONTROLLED`；当前讲义连续阅读、独立安全投屏/个人备注与计时、键盘/全屏、学员实训/项目及设备内续作已实现。246测试、构建、38组本地HTTP/浏览器和www21测试通过；01当轮未覆盖02/03；当轮整包未验收，不将设备自查视为成绩或进度。
- 02执行状态：`DONE / PASS_F_CONTROLLED`；实际生成三类PDF和原字段可编辑Word，记录来源/条件/配方摘要并独立图片审阅，角色ZIP只组合获准文件。255测试、构建、40组本地HTTP/浏览器及产物视检通过；当轮03与整包未验收。
- 03执行状态：`DONE / PASS_F_CONTROLLED`；完整权限矩阵、真实浏览器预加载/复制/缩略图/撤权/注销/换账号与错误缓存清理通过；4份角色ZIP在Chromium离线及原生网络隔离下打开8页PDF/Word，Word可编辑保存重开。262测试、42组HTTP/浏览器、www21测试及双应用构建通过；不测耗时/并发，不代表整站离线或真实师生验收。
- 包级验收：`DONE / PASS_F_CONTROLLED`。教师、学员及管理入口贯通，基本键盘/阅读/投屏/离线功能可用；实际师生试用及性能移交P。
- 验证与移交：01使用`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F06-01`；02使用同一入口`--task L1-F06-02`；03使用同一入口`--task L1-F06-03`；整包`--task L1-F06`已登记（含www回归）；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l1-f07"></a>
#### L1-F07：三样章与线下教学发布物

- task_id / phase / stage：`L1-F07 / L1 / F`
- owner / reviewer：TE+CE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-F06"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（F06 DONE，三子任务及整包本地受控验收完成）；evidence：[01回执](./execution/learn/L1-F07-01/attempt-01/review.md)、[02回执](./execution/learn/L1-F07-02/attempt-01/review.md)、[03及整包回执](./execution/learn/L1-F07-03/attempt-01/review.md)
- 需求依据：R-CLASS-04/05/08；线下D02/D06/D16与AC07—09。
- 实施路径（相对zhiqiranxyz）：课程工作稿/来源清单/学员发布物（位置由内容导入登记）。
- 工作量：首轮规划5—9人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f07-01"></a>**L1-F07-01** 核实来源清单中10项母稿或索引、素材使用权和缺项；按实际路径导入D02/D06/D16及原格式附件，不用失效链接或占位文字冒充交付。
- [x] <a id="task-l1-f07-02"></a>**L1-F07-02** 编排D02先V0后M04、D06 X01—X03/R01分支和D16十份原件；教师Word另制学员版，实训步骤与对应输入/许可可达。
- [x] <a id="task-l1-f07-03"></a>**L1-F07-03** 完成实际课件/教师讲义/学员指导/文件清单及受控教学演练，冻结真实工具调用、独立复做、试讲的P清单；F不调用阿里云或真实计费模型补教学证据。

- 01执行状态：`DONE / PASS_F_CONTROLLED`；当前10项母稿/索引、18个六类材料槽位及21份原始输入定位核实，67原件按SHA导入受限来源库与三日教师工作稿，10份历史指纹变化另记；271测试、44组HTTP/浏览器、www21测试/构建及原件10页/独立Word7页视检通过。素材仅有作者情境声明，逐文件平台发布权仍UNKNOWN_RELEASE_RIGHTS、下载未批；数据库SOURCE_IMPORT_ONLY围栏保留，该轮未生成学员版、许可或当前课程；该历史范围不自动扩大至02；当轮03及整包未验收。
- 02执行状态：`DONE / PASS_F_CONTROLLED`；独立学员稿/三份空白Word、六课节、26资源/34用途绑定；D02保存V0并经教师核对后另发M04，D06正常/X01/X02/X03隔离、R01只在X01保存询问后另发，D16十原件与实训许可接通。281测试/36文件、44+4组HTTP/浏览器、www21测试及构建通过；10个原格式用途审批、D16 ZIP逐件SHA及三Word六页视检通过。仅显式fixture/库所有者准入下本地受控，平台发布权UNKNOWN、real及正式候选关闭；原67件及SOURCE_IMPORT_ONLY不变。教师核对是合成自述，不是工具实测或学员验收；当轮03/整包未验，9Gate仍NOT_RUN。
- 03执行状态：`DONE / PASS_F_CONTROLLED`；95来源页及独立R01形成96页16:9课件，18课件PDF/3完整教师讲义PDF/6学员指导PDF共27件121页，9份角色文件清单；62资源/93用途绑定/41原格式用途审批。六课次显式顺序演练、93文件GET及10个实际角色ZIP解包核SHA通过；learn288测试/38文件、52组HTTP/浏览器及www21测试/双构建通过，F07整包另行回归通过。14项真实工具/独立复做/试讲P定义冻结为NOT_RUN，逐日420分钟为来源规划，实际教学时长未测；权利UNKNOWN、真实教学及Gate不代验。
- 包级验收：三样章发布物完整可在受控应用操作，实际教学与工具实测保持NOT_RUN并移交L1-P02；内容缺项不能以工程通过覆盖。
- 验证与移交：整包及01/02/03均已登记；`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F07`及`--task L1-F07-03`实际通过；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l1-f08"></a>
#### L1-F08：线下运营、恢复功能与交付候选

- task_id / phase / stage：`L1-F08 / L1 / F`
- owner / reviewer：BE+FE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-F07"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（F受控完成；G-F新候选PASS/READY）；evidence：[G-F审查](./execution/learn/L1-G-F/attempt-01/report.md)、[01回执](./execution/learn/L1-F08-01/attempt-01/review.md)、[02回执](./execution/learn/L1-F08-02/attempt-01/review.md)、[03及整包回执](./execution/learn/L1-F08-03/attempt-01/review.md)；[03修复回执](./execution/learn/L1-F08-03/attempt-02/review.md)；[复审](./execution/learn/L1-G-F/attempt-02/report.md)
- 需求依据：R-OPS-01—07；R-CLASS-01—08适用切片。
- 实施路径（相对zhiqiranxyz）：learn管理/审计/支持；发布配置与功能回执。
- 工作量：首轮规划4—7人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-f08-01"></a>**L1-F08-01** 交付本期角色/审批/问题处理界面、审计及运行状态；用户可取得失败请求标识和处理状态，响应不暴露内部错误栈、数据库信息或服务器路径。接入统一账号停用/注销，立即停止处理并落实当期成员及可识别记录的本人导出、删除和30天恢复/清理规则，日志最小化且保留90天、备份滚动30天。实现备份恢复和回收代码，恢复后重放撤权/删除，无法确认授权保持拒绝；不等待L2成果模块才处理L1已有个人数据。
- [x] <a id="task-l1-f08-02"></a>**L1-F08-02** 编写GitHub范围分析、多提交、首次/缺基准全量检查、镜像清单、阶段门禁、陈旧候选拒绝和兼容回滚配置；本地验证逻辑，不触发Flow/ACR/SAE。
- [x] <a id="task-l1-f08-03"></a>**L1-F08-03** 汇总线下受控端到端及RV01—RV09的F切片，冻结L1候选和后续未验清单；共同模型保留无班扩展，发布范围只含线下。

- 01历史受控执行（仅原范围，G-F审查时FIX_REQUIRED）：`DONE / PASS_F_CONTROLLED`；运营/审计/问题状态、本人导出/删除/30天恢复与清理、统一账号单调事件/停用、7天孤立临时文件/90天日志、独立提交确认及真实本地快照/对象恢复已实现。313测试/42文件、58组本地HTTP/浏览器、www21及双构建通过；旧权益/邀请/审批/班级期限保持暂停，未知安全日志栅栏拒绝开放。实际身份提供方、RDS/OSS/多实例/持久介质、每日真实调度、RPO/RTO与所有Gate仍NOT_RUN；本轮未验02/03及整包。
- 当前包级验收：`DONE / PASS_F_CONTROLLED`。GF-001/002由01 attempt-02修复，GF-003由03 attempt-02补齐原94条适用性/当轮证据并重跑整包冻结；旧G-F FAIL/BLOCKED保留，新候选待独立重审。
- subtask_status：`{"L1-F08-01":"DONE","L1-F08-02":"DONE","L1-F08-03":"DONE"}`；原历史回执不改，修复须新增attempt并重审G-F。
- 03修复验收：`DONE / PASS_F_CONTROLLED`；L1-F08-03修复及整包受控验收完成：原94条L1 F定义全部保留，92条含本期适用检查点、2条个人统计定义明确移交L2；209条具名用例分支映射绑定同轮报告/源码/实现摘要，另保留个人尝试及媒体/字幕后续切片。358测试/47文件、58组HTTP/浏览器、www21及构建通过；重跑整包后冻结新候选，49项NOT_RUN义务保留原41项并补4项跨期F、4项真实恢复/负载义务。GF-001/002及GF-003已在本地F范围关闭，F08及01/02/03 DONE；下一可执行L1-G-F重新审查。原G-F FAIL/BLOCKED回执保留，新候选Gate NOT_RUN/NOT_ASSESSED，不能直接进入I或L2。真实云、原生PG客户端、共享卷/多实例、性能/教学/镜像及发布均NOT_RUN。 [新回执](./execution/learn/L1-F08-03/attempt-02/review.md)。
- 01修复验收：`DONE / PASS_F_CONTROLLED`；GF-001/002已在F实现及本地受控范围关闭：正式runtime注入独立共享归档，新增独立维护/备份/隔离恢复配置、PostgreSQL协议驱动及管理CLI。350测试/45文件、58组HTTP/浏览器、www21和构建通过；真实PostgreSQL客户端使用替代传输，RDS/OSS/OIDC、共享卷/多实例、真实调度/镜像及RPO/RTO均NOT_RUN。L1-F08-01恢复DONE，F08-03及F08包仍FIX_REQUIRED；GF-003未关闭，L1-G-F保留FAIL/BLOCKED，下一项L1-F08-03修复后重新冻结/复审，不准入I或L2。旧回执和旧候选字节保留，仅原范围。 [新回执](./execution/learn/L1-F08-01/attempt-02/review.md)。
- 验证与移交：`verify:f -- --task L1-F08`（L1-F02建立后）；真实服务/质量交L1-I01/I02，性能和真实教学交L1-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

### I · 实际环境与业务联调

<a id="task-l1-i01"></a>
#### L1-I01：正式测试资源接入与验证

- task_id / phase / stage：`L1-I01 / L1 / I`
- owner / reviewer：Howell / Anray
- depends_on：`["L1-G-F"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`；正式资源验证：`PASS_I`（候选 `884a85b`，11/11 通过）。[现行资源清单及 11 项断言](./admission/l1-i01/formal-preparation/resource-admission-v2.json)
- subtask_status：`{"L1-I01-01":"DONE","L1-I01-02":"DONE","L1-I01-03":"DONE"}`
- 需求依据：R-OPS-05/07；技术方案中的 RDS、OSS、RAM/OIDC/STS。
- 历史实测路径：测试数据库和私有 Bucket 均为 `zhiqiranxyz`，本机候选接入真实测试资源，独立 SAE 探针验证工作负载身份。
- 工作量：首轮规划 3–5 人日（LOW 置信度，原估算含不同范围，待重估）。[原估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)

- [x] <a id="task-l1-i01-01"></a>**L1-I01-01** 核实正式目标、角色、隔离 SAE RRSA 能力和分项授权。实现资源准入检查与 11 项断言，复验受影响 F，冻结候选并绑定同 SHA 的 L1-G-F。[完成复核](./execution/learn/L1-I01-01/attempt-03/report.md)
- [x] <a id="task-l1-i01-02"></a>**L1-I01-02** 在批准时窗内，由独立管理员执行按库状态审阅的精确 SQL，由 Howell 配置隔离身份探针及已复核的最小权限。[执行复核](./execution/learn/L1-I01-02/attempt-01/report.md)
- [x] <a id="task-l1-i01-03"></a>**L1-I01-03** 验证 RDS TLS、权限及事务隔离，私有 OSS 字节、Range、分片中止及精确清理，RAM/OIDC/STS 的临时凭据获取、拒绝与刷新。保留同候选回执。[逐项复核及清理归档](./execution/learn/L1-I01-03/attempt-01/report.md)

- 包级验收：现行 11 项断言齐备且真实验证通过。SAE RRSA 仅为历史身份回执。ECS 身份与目标部署证据待购置目标主机后随首次部署归档。
- 验证与移交：`verify:i -- --task L1-I01` 已在真实模式完成。03 归档 11 项实测及清理回执，确认 RDS 样例无残留、四个 OSS 键不存在、两台 SAE 探针均为 0 实例、RAM 临时绑定已解除。业务联调交 L1-I02，性能及真实试点交 L1-P01/P02。[同候选正式 I 回执](./admission/l1-i01/formal-preparation/formal-i-expiry-execution.json) · [历史准备 attempt-01](./execution/learn/L1-I01-01/attempt-01/report.md) · [历史准备 attempt-02](./execution/learn/L1-I01-01/attempt-02/report.md)

<a id="task-l1-i02"></a>
#### L1-I02：线下真实业务、安全与故障联调

- task_id / phase / stage：`L1-I02 / L1 / I`
- owner / reviewer：BE+FE+QA+TE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-I01"]`；additional_subtask_depends_on：`{}`
- task_status：`IN_PROGRESS`；stage_admission：01 `READY`，02 `BLOCKED`（剩余切片待准入）；正式联调：01 `PASS_I`；02 历史 A 批 `FAIL_I`、1822acc 的 N-B `PASS_I_SLICE`、N-C `FAIL`，D1-0 与 RV07 转换专项 `DEFERRED / NOT_RUN`；03 三样章文件与本地受控课次验证通过，真实 RDS/OSS 停用、导出及到期清理已取证，非生产原生备份恢复与停用、删除重放已取证，D16 预制基线非生产验收已收口。Anray 确认首批暂不开放结课权益，并确认 Howell 已签认 D02/D06/D16 最小清单 v1。实际班级课次、正式分发许可和目标审批待绑定，首批未发放，目标持久卷故障演练待补。[首批决定](./admission/l1-i02-03/first-batch-minimum-v1/evidence-readback.json)
- subtask_status：`{"L1-I02-01":"DONE","L1-I02-02":"IN_PROGRESS","L1-I02-03":"IN_PROGRESS"}`
- 需求依据：AC-CLASS及线下18AC的I子项；RV01—RV09。
- 实施路径（相对zhiqiranxyz）：真实隔离候选；固定内容/模型/身份及功能回执。
- 工作量：首轮规划4—7人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l1-i02-01"></a>**L1-I02-01** 在本机候选上以受控合成身份接入真实 RDS 和 OSS，走通编辑→审批→两班发放→教师/学员访问→单文件/ZIP→结课撤销；核对事务回滚和不同身份直调拒绝。[冻结与前置复核](./execution/learn/L1-I02-01/attempt-02/report.md) · [审批范围](./admission/l1-i02-01/README.md) · [原候选执行回执](./execution/learn/L1-I02-01/attempt-04/report.md) · [本轮正式执行与清理回执](./execution/learn/L1-I02-01/attempt-10/report.md)
- [ ] <a id="task-l1-i02-02"></a>**L1-I02-02** 执行首批 RV01—RV09 适用真实子项，覆盖 SSR/缓存泄漏、A→B→A、旧派生件、发布冲突、跨科目回收、任务委托及取消/重启后的结果正确。RV06 已用现有非生产 RDS/OSS 定向补齐证据。RV04 预制文件换源交付及 RV07 关闭预览的访问安全已分别取得非生产 RDS/OSS 实测回执。PDF/DOCX 在线渲染、D1-0 与 D1 后置。各切片登记环境、取证、退出条件与独立时窗，按同候选首批适用范围汇总。[首批文档范围](./release/first-batch.md#l1-document-scope) · [现行准入](./admission/l1-i02-02/README.md) · [逐项断言](./admission/l1-i02-02/assertions.md)
- [ ] <a id="task-l1-i02-03"></a>**L1-I02-03** 核对三样章文件哈希/格式、初始与阶段材料、教师原件隔离及受控停用事件后旧会话和委托拒绝。验证本人数据导出和到期清理，登记合成样本的构造方式。独立归档内容和数据验证结果。待购置目标 ECS 后，在首次部署时验证私网 RDS TLS、私有 OSS、SSO/HTTPS、Web/Worker/回收身份、独立 Worker 进程重启及镜像兼容回滚。[ECS 联调步骤](./admission/l1-i02-02/ecs-integration-plan.md#ecs-execution) · [三样章与数据生命周期实测](./execution/learn/L1-I02-03/attempt-01/report.md) · [原生恢复与 D16 复核](./execution/learn/L1-I02-03/attempt-02/report.md) · [D16 十件替代基线与本地回执](./execution/learn/L1-I02-03/attempt-03/report.md) · [D16 独立正式入口与准入](./admission/l1-i02-03/d16/README.md) · [D16 正式实测与清理](./execution/learn/L1-I02-03/attempt-04/report.md) · [D16 原件补证](./execution/learn/L1-I02-03/attempt-06/report.md) · [D16 ZIP 独立诊断](./execution/learn/L1-I02-03/attempt-07/report.md) · [D16 ZIP 修复与三班撤权复验](./execution/learn/L1-I02-03/attempt-08/report.md) · [D16 验收汇总与 L1-G-I 剩余输入](./execution/learn/L1-I02-03/d16-acceptance-and-gate-inputs.md) · [三样章首批实际交付核对](./admission/l1-i02-03/first-batch-delivery-audit.md) · [首批拟发放最小清单 v1](./admission/l1-i02-03/first-batch-minimum-v1/README.md)

- 包级验收：适用真实业务、安全、数据与质量断言全部执行通过；只汇总G-I输入，不要求尚未运行的P先通过。
- 验证与移交：01 的正式入口为 `verify:i -- --task L1-I02-01 --admission <admission.json>`。02 的既有正式入口为 `verify:i -- --task L1-I02-02 --admission <admission.json>`，1822acc 已注册 N-B/N-C。首批新增或拆分的断言须在实际候选正式入口登记，按批核验同 SHA F Gate、L1-I02-01 通过及清理回执、只读预检与时窗。01–03 的首批适用证据汇总交 L1-G-I，ECS 目标部署相关证据待购置后补齐。性能/时效及真实试点交 L1-P01/P02。[独立准入](./admission/l1-i02-02/independent-slices.md)

### P · 正式发布前验收

<a id="task-l1-p01"></a>
#### L1-P01：全部适用性能、时效与恢复目标验收

- task_id / phase / stage：`L1-P01 / L1 / P`
- owner / reviewer：QA+OPS+BE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-G-I"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：PRD第13章、AC-OPS-04/05；线下AC14及所有时效子项。
- 实施路径（相对zhiqiranxyz）：生产等价隔离环境；冻结候选与负载/原始计时。
- 工作量：首轮规划3—6人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l1-p01-01"></a>**L1-P01-01** 冻结代码/镜像/内容/模型/规则/环境、请求节奏与样本清单后执行本期适用P矩阵；包含响应、传播、同步、容量、资源、调度/超时及稳定性记录，F/I结果不能代替。
- [ ] <a id="task-l1-p01-02"></a>**L1-P01-02** 运行50名线下学员+2名教师的活跃访问、发放、课件翻页、大文件及首批适用的故障隔离；按第7.3节采样达到3秒/200毫秒及发放5秒目标。未开放的自学/模型项保持后期待验，不伪造完整72会话成绩。
- [ ] <a id="task-l1-p01-03"></a>**L1-P01-03** 真实备份与恢复演练达RPO≤24小时、RTO≤4小时，核对当前教材、撤权、删除、有效计划与已派发未知结果；清晰分离正常负载和故障注入，保存全部计时/错误/成本，不通过则修复并复验。

- 包级验收：本期全部适用性能及实际时限通过、样本达标；恢复正确性和恢复耗时都有证据，未通过不得进入P02真实试用。
- 验证与移交：`verify:p -- --task L1-P01`（L1-F02建立后）；供L1-G-P审阅，实际推广由L1-RELEASE执行。回执使用第2.1节目录。

<a id="task-l1-p02"></a>
#### L1-P02：真实课堂试用、安全封板与交接

- task_id / phase / stage：`L1-P02 / L1 / P`
- owner / reviewer：PM+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-P01"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：AC-OPS-06/07及当期教学/内容AC；最终期累计全部60AC。
- 实施路径（相对zhiqiranxyz）：受限真实试点；内容/教学/运营交接与验收矩阵。
- 工作量：首轮规划4—7人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l1-p02-01"></a>**L1-P02-01** 复核I权限/内容和P01性能通过，确定受限试用账号、资料、操作及退出规则；不需要正式RELEASE才能给明确trial_access，普通用户无试用权限。
- [ ] <a id="task-l1-p02-02"></a>**L1-P02-02** 至少一名独立教师、三名目标学员实测寻找材料、授课/投屏/工具切换、原D02/D06/D16任务与断网包；采用课程指定且获授权的外部工具完成原样章实测，不以尚未开放的L2平台工具为前置。真实工具调用、独立复做和试讲单独留证，功能站通过不代替教学通过。
- [ ] <a id="task-l1-p02-03"></a>**L1-P02-03** 关闭阻断项并验证修复，封存本期AC子断言、费用/角色/审批/备份/值守和回退手册；核对源稿及授权完整，生成L1-G-P审阅包，不要求该Gate事先通过。同时在隔离候选环境演练并冻结正式环境准备手册：目标与身份、初始化/前向SQL摘要和既有数据核对、内容文件清单及目标ID映射、角色审批/权益配置、受限启动/功能冒烟/开放顺序和失败处理。正式目标实际执行留给RELEASE，不以生产操作已发生作为G-P前置。

- 包级验收：安全、教学、实际间隔、内容和交接均有适用证据；阻断关闭，组合AC按真实完成范围记录，不将试点视为正式发布。
- 验证与移交：`verify:p -- --task L1-P02`（L1-F02建立后）；供L1-G-P审阅，实际推广由L1-RELEASE执行。回执使用第2.1节目录。

### RELEASE · 实际发布与交接

<a id="task-l1-release"></a>
#### L1-RELEASE：线下教学范围正式发布

- task_id / phase / stage：`L1-RELEASE / L1 / RELEASE`
- owner / reviewer：OPS+BE+PM+QA / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-G-P"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：本期releaseScope；独立正式部署回执，不作为G-P的前置。
- 实施路径（相对zhiqiranxyz）：已验证镜像/配置组合；正式目标与值守手册。
- 工作量：首轮规划1—2人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l1-release-01"></a>**L1-RELEASE-01** 核验本期G-F/G-I/G-P、L1无前期RELEASE要求、冻结范围和兼容组合。按P02已演练的正式准备手册清点正式目标schema/配置；由独立管理身份显式执行经核对空新业务库后的首次初始化SQL，并核验摘要、结果和已有数据保全。禁止自动DDL、清库及回退权限，不能把测试库通过推导成正式库已就绪。
- [ ] <a id="task-l1-release-02"></a>**L1-RELEASE-02** 推广首批同一已验镜像和配置到正式learn Web/适用Worker及受影响www/api，在线预览转换保持关闭，本期新增入口保持受限；按冻结清单导入或核验正式课程/文件/工具配置，由授权角色分别审批内容与下载、配置班级或个人权益。执行实际SSR/API/SSO/下载及本期业务功能冒烟，核对目标ID映射、哈希和角色权限，不复制试点权益扩大受众。
- [ ] <a id="task-l1-release-03"></a>**L1-RELEASE-03** 正式数据、内容、权限和功能冒烟均通过后启用本期范围，记录部署单、应用/SQL/内容/审批回执、开放入口、监控值守和回退交接；失败保持新增入口关闭并按已验证兼容组合处理，未知派发不重发。不重构另一镜像，也不在此补做首次云联调或性能验收；实际发布回执不能由G-P报告代填。

- 包级验收：正式部署、功能冒烟和交接完成后本包才DONE；不以发布后监控补足此前缺失的首次性能验收。
- 验证与移交：`release:check -- --phase L1`及真实部署回执；本期实际发布回执供下一期真实联调准入或平台首版交接。回执使用第2.1节目录。

<a id="l2"></a>
## 5. 第二期：无班自学、认证备考与工具实践

### F · 完整业务功能开发

<a id="task-l2-f09"></a>
#### L2-F09：工具应用、公共运行与共享额度基础

- task_id / phase / stage：`L2-F09 / L2 / F`
- owner / reviewer：BE+FE+OPS / QA及对应产品或技术负责人；具体人员待登记
- depends_on：`["L1-G-F"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（三子任务及F09整包本地受控验收完成，仅F）；evidence：[01受控回执](./execution/tool/L2-F09-01/attempt-01/review.md)、[02受控回执](./execution/tool/L2-F09-02/attempt-01/review.md)、[03及整包回执](./execution/tool/L2-F09-03/attempt-01/review.md)
- 需求依据：R-TOOL-01/02/03/06/09/15/16；R-OPS-01/03/05。
- 实施路径（相对zhiqiranxyz）：apps/tool；packages/tool-contracts与ai-execution；www导航/旧接口；api认证接点。
- 工作量：首轮规划7—11人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f09-01"></a>**L2-F09-01** 新建apps/tool（拟包名@zhiqiranxyz/tool）的React/Start/Nitro页面/API、独立Tool Worker及配置构建；同步建立check/test/build、fixture模式、凭据隔离及零云出站检查，登记tool工具链与core兼容待验证项；实现各工具唯一routeBase及嵌套子页规则、保留路径冲突拒绝、页面与API的owner/toolId一致性检查；实现中央SSO、回跳/Origin/CSRF/注销、限定操作资源的委托和逐次资源鉴权。注册/资源端口先用契约样本，02接持久实现、03回归；www只链接，旧/api/skills/launch停止生产执行，不保留模型代理。
- [x] <a id="task-l2-f09-02"></a>**L2-F09-02** 实现tool注册清单、权益、持久tool_runs/steps/events与共享xyz_ai_*事务账本及dispatch_attempts；成功额度跨toolId共用，派发/费用独立预留结算，含幂等、取消、租约、uncertain、全局预算和仅一次受限重试；实际传输尝试与供应商逻辑操作分开记账；取消/超时/uncertain只释放父请求额度，供应商未确认结束仍占实际执行席位，不能靠租约到期释放。L3教练复用共同执行域，不另造账本。
- [x] <a id="task-l2-f09-03"></a>**L2-F09-03** 在01建立的本地检查上补齐tool分阶段runner、任务准入及回执，回归01/02的fixture出站拒绝与全部适用断言；交付同源状态/SSE恢复、运行及资产生命周期公共端口、受控管理和发布停用；用合成工具定义与契约样本验证注册、适配和生命周期接点，不等待F11提示词资产或F04资料问答附件实现。F验证正式代码与本地事务，不实际建云资源或调用模型。

- 01执行状态：`DONE / PASS_F0901_CONTROLLED`；L2-F09-01已完成本地受控公共框架：tool Web/API、独立Worker、固定路由/本人资源鉴权、中央SSO协议与限定资源委托；www改普通链接，旧执行返回410。tool19测试/4文件、Web及Worker构建、7组HTTP/Chromium、www21测试及构建通过；真实云和模型调用均0。两工具准备中，不可实际优化/问答。F09包IN_PROGRESS，01 DONE、02/03 NOT_STARTED；下一L2-F09-02（持久运行/共享账本/正式端口）。L2-G-F/I/P/RELEASE及真实SSO、干净安装/Node22、core/镜像/CI/性能/教学仍NOT_RUN。 [回执](./execution/tool/L2-F09-01/attempt-01/review.md)。
- 02执行状态：`DONE / PASS_F0902_CONTROLLED`；L2-F09-02 DONE / PASS_F0902_CONTROLLED：tool注册/权益、持久runs/steps/events和委托已接正式事务，tool与教练复用同一xyz_ai_*权威执行域；两工具共用每日成功10/派发30，教练20/60及用户频率/排队/全局执行/费用预算分别保护。成功保存与结算原子完成，传输恢复/格式修复共用一次追加上限，dispatch与attempt分开；取消/超时/uncertain/撤权释放父预留但保留未知供应商席位/费用。55测试/5文件、Web/独立Worker构建、7组HTTP/Chromium、www21及6阶段实际独立进程/SIGKILL恢复通过，真实云/模型调用均0。F09包IN_PROGRESS，01/02 DONE，03 NOT_STARTED；下一L2-F09-03。 [回执](./execution/tool/L2-F09-02/attempt-01/review.md)。
- 03及整包执行状态（上一轮历史回执）：`DONE / PASS_F_CONTROLLED`；L2-F09-03及F09整包 DONE / PASS_F_CONTROLLED：分阶段runner与精确任务/前置/模式/非空断言门禁已建立；本轮回归01/02并完成持久查询、SSE序号续订/断开不重发、独立职责目录发布/排序/停用、第三合成工具与生命周期公共契约。80测试/8文件（01/02/03各19/36/25）、www21、Web/独立Worker构建、原7+新增7组HTTP/Chromium、6阶段进程恢复及交付静态检查通过；真实云/模型调用均0。F09三个子任务与包级验收完成，当前9包/27子任务DONE，下一L2-F10-01仅F准入READY。 [回执](./execution/tool/L2-F09-03/attempt-01/review.md)。
- 历史01/02各保留当轮标准/下一项，不替代03整包回归；全部真实服务与具体工具业务仍移交后续F/I/P。

- 包级验收：独立工具用户无需课程/班级/目标；公共运行和额度由tool/shared执行域权威持有，重启/撤权/删除/重复/未知结果反例通过；两工具目录以发布清单排序，不动态发布开发Skill。
- 验证与移交：`node zhiqiranxyz/apps/tool/scripts/verify.mjs F --task L2-F09`（实际存在；亦支持01/02/03精确选择）；真实服务/质量交L2-I01/I02，性能与真实使用交L2-P01/P02；未验保持NOT_RUN，回执遵循第2.1节。

<a id="task-l2-f10"></a>
#### L2-F10：提示词引擎适配、固定构建与上游升级

- task_id / phase / stage：`L2-F10 / L2 / F`
- owner / reviewer：BE+AI / QA及对应产品或技术负责人；具体人员待登记
- depends_on：`["L2-F09"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（01/02/03及整包受控DONE；仅F）；evidence：[`L2-F10-01/attempt-01`](./execution/tool/L2-F10-01/attempt-01/review.md)、[`L2-F10-02/attempt-01`](./execution/tool/L2-F10-02/attempt-01/review.md)、[`L2-F10-03/attempt-01`](./execution/tool/L2-F10-03/attempt-01/review.md)
- subtask_status：`{"L2-F10-01":"DONE","L2-F10-02":"DONE","L2-F10-03":"DONE"}`
- 需求依据：R-TOOL-10/11/15/16；AC-TOOL-08/11/12。
- 实施路径（相对zhiqiranxyz）：packages/prompt-optimizer-adapter；内部core固定产物与上游镜像；tool服务端。
- 工作量：首轮规划6—10人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f10-01"></a>**L2-F10-01** 依据已确认闭源授权建立保留upstream历史的内部源码镜像、固定SHA/锁文件/补丁清单和core构建产物。核对上游Node ^24.22.1与现有learn Node 22兼容性，分别固定tool构建/运行版本；不假设私有core已发布npm，不自动升级全仓。
- [x] <a id="task-l2-f10-02"></a>**L2-F10-02** 实现请求级ILLMService桥接与带AbortSignal的server-only流式优化/迭代/测试，使用冻结模型/模板/引擎快照；传输层采集完成原因、实际用量、请求ID和取消证据，core文本/onComplete不单独判成功。校验schema、变量、非空及截断，事实/硬约束语义另交I质量集；格式修复用新dispatch并与安全传输恢复共用一次追加上限，实际发送有attempt记录。用受控传输覆盖缺终止证据/用量、截断、结构错误/修复和SDK隐式重试反例，不依赖项目方服务。
- [x] <a id="task-l2-f10-03"></a>**L2-F10-03** 先冻结运行/资产schema和读取契约，以历史契约样本及两个可区分的受控引擎候选验证兼容；不要求尚未实现的资产页面。验证固定旧版本queued、A完成/B未派发、Worker重启和回退时的领取/期限/版本约束，实际资产重开由F11-03补齐；登记bug选择性移植、功能合并、模板变更、依赖/协议兼容及第三方许可记录。构建/fixture回归属F，真实质量及部署回退正确性移交I，受影响性能移交P。

- 01历史执行状态：`DONE / PASS_F1001_CONTROLLED`；L2-F10-01 DONE / PASS_F1001_CONTROLLED：保留66 refs/1,022提交的本地上游bundle，固定01170aaa/core tree/原始锁/两份最小补丁；Node24.22.1、pnpm10.6.1下正式core和server入口ESM/CJS/DTS构建及固定产物重建/加载通过。88测试/9文件（原80+新增8）、tool Web/独立Worker构建与交付静态检查通过；真实云/模型调用0。tool构建/运行固定24.22.1，learn及共享包/根锁/tool锁不变；本机nvm按追加要求升级并设默认。F10 IN_PROGRESS，01 DONE、02/03 NOT_STARTED，共9包/28子任务DONE，下一L2-F10-02（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/模型质量/性能/教学/发布均NOT_RUN。 [证据](./execution/tool/L2-F10-01/attempt-01/review.md)。01当轮未验02/03及整包。

- 02历史执行状态：`DONE / PASS_F1002_CONTROLLED`；L2-F10-02 DONE / PASS_F1002_CONTROLLED：请求独立ILLMService使正式core完成system/user优化、迭代和测试；冻结模型/模板/引擎，显式单次HTTP/SSE传输与AbortSignal，采集finish/usage/request/operation/结束及取消证据。schema/非空/变量/截断校验、格式修复与安全恢复共用一次追加上限并进入共享dispatch/attempt账本；未知结果uncertain，缺用量或未验证复杂计费保留费用预留。118测试/11文件（原88+新增30）、固定core重建/包装、tool Web/Worker构建及交付静态检查通过；独立已构建Worker经5次localhost HTTP完成3个持久run/4个attempt及1次直接core测试探针，两次成功、本地取消保留1个未知席位/100合成费用预留，客户端不含core或夹具密钥。真实云/模型调用0。F10 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，共9包/29子任务DONE，下一L2-F10-03（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate及真实云/镜像/CI/质量/性能/教学/发布NOT_RUN。 [证据](./execution/tool/L2-F10-02/attempt-01/review.md)。02当轮未验03及整包。

- 03及整包执行状态：`DONE / PASS_F_CONTROLLED`；L2-F10-03及F10整包 DONE / PASS_F_CONTROLLED：冻结运行/资产V0/V1读取契约；A原固定字节保留，B同上游SHA加独立身份补丁并重新构建，登记模板、依赖、协议及许可审查。配置切换只影响新建，领取精确绑定build+adapter；不兼容历史持久暂停派发，旧队列/期限/已完成A不改。137测试/12文件（新增19、回归118）、A/B重建、check/test/Web与Worker构建、HTTP及交付静态检查共10命令通过。七阶段独立进程演练含2次SIGKILL、7次localhost合成模型HTTP及1次结束查询，旧A恢复、B排空和回退通过；unknown不重发，显式结束对账后仍uncertain，可执行排空与历史/备份reader保留独立。真实云/模型调用0。共10包/30子任务DONE，下一L2-F11-01仅F准入READY。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/质量/部署回退/性能/教学/发布NOT_RUN。 [证据](./execution/tool/L2-F10-03/attempt-01/review.md)。

- 包级验收：本地受控优化和迭代经过真实适配器；上游变化可经内部补丁和版本锁审核接入，禁止生产浮动跟随。用户已确认的授权不作为待批准或AGPL开源阻断项。
- 验证与移交：`verify:f -- --task L2-F10`（L2-F09建立tool runner后）；真实服务/质量交L2-I01/I02，性能与真实使用交L2-P01/P02；未验保持NOT_RUN，回执遵循第2.1节。

<a id="task-l2-f11"></a>
#### L2-F11：原创提示词工作坊、A/B对比与私有资产

- task_id / phase / stage：`L2-F11 / L2 / F`
- owner / reviewer：FE+BE+AI+PM / QA及对应产品或技术负责人；具体人员待登记
- depends_on：`["L2-F10"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（01/02/03及整包受控DONE；仅F）；evidence：[`L2-F11-03/attempt-01`](./execution/tool/L2-F11-03/attempt-01/review.md)、[`L2-F11-01/attempt-01`](./execution/tool/L2-F11-01/attempt-01/review.md)、[`L2-F11-02/attempt-01`](./execution/tool/L2-F11-02/attempt-01/review.md)
- subtask_status：`{"L2-F11-01":"DONE","L2-F11-02":"DONE","L2-F11-03":"DONE"}`
- 需求依据：R-TOOL-04/07/08/09—16；AC-TOOL-07—12。
- 实施路径（相对zhiqiranxyz）：apps/tool/src/routes（页面为/prompt-optimizer及其/runs、/prompts与详情子页）；tool_prompt_*；独立案例与评测数据。
- 工作量：首轮规划8—13人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f11-01"></a>**L2-F11-01** 重构原创四步页面：描述任务→生成改写→核对差异/继续迭代→同条件试跑并保存；默认收起高级参数，支持系统/用户提示词。实现原文2万字符、迭代4000、测试8000、变量20项合计2万、展开上下文及maxOutputTokens限制，错误/取消/重试/空结果明确可恢复。本项先贯通优化/迭代、正文/差异与复制；A/B和持久保存按冻结契约接入，未完成入口明确标示，分别由02/03实现后回归完整流程，不以页面完成宣称工作坊闭环。
- [x] <a id="task-l2-f11-02"></a>**L2-F11-02** 实现单测试样例A/B父请求与两个顺序子步骤，按messageAssemblyVersion冻结两模式消息组装、变量字面替换、system空白案例拒绝及user显式空案例一致处理，保存最终消息摘要并验证只有被测正文变化；共享父请求120秒执行期限和最多一次重试（最多3次派发）；仅两边成功且比较持久化后记一次成功额度。单边结果保留partial，失败/未知不重跑已成功A，派发费用如实记账；假时钟及故障传输覆盖全部反例。
- [x] <a id="task-l2-f11-03"></a>**L2-F11-03** 实现/prompt-optimizer/prompts及资产详情、/prompt-optimizer/runs及运行详情中的本人私有资产、变量、不可变版本、运行历史、复制/导出、删除/恢复及来源撤权检查；覆盖刷新、回跳、跨工具ID混用反例；准备四场景各5例、12首次优化与8迭代的20例质量集，以及系统/用户各2个A/B用例和入门/失败案例。复用F10冻结契约与两候选，补齐实际资产重开、旧历史读取及队列/在途恢复的受控端到端；独立使用完整可用，课程关联由F05/F08接入。

- 01历史执行状态：`DONE / PASS_F1101_CONTROLLED`；L2-F11-01 DONE / PASS_F1101_CONTROLLED：原创四步页面接通system/user优化、本人已完成上一版的来源绑定迭代、正文/字符差异与纯正文复制；高级设置默认收起，A/B和资产保存明确待接入。Unicode码点20,000/4,000/8,000、变量20项/值合计20,000及完整core模板/修复消息与maxOutputTokens预留检查通过；模型上下文按显式版本化保守预算，真实tokenizer/包装留I。163测试/14文件（新增26、回归137）、A/B固定重建、tool check/test/Web与Worker构建、原HTTP/升级恢复、浏览器与交付静态检查共11命令通过。实际Chromium完成登录→优化→差异/复制→迭代→刷新恢复→user模式→空结果→取消→撤销会话，1366/390截图保留；5次localhost合成模型HTTP、3次成功、5次attempt，取消仍保留1席位/100合成费用预留，80合成成本。真实云/模型调用0。共10包/31子任务DONE，F11 IN_PROGRESS，02/03 NOT_STARTED，下一L2-F11-02仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [证据](./execution/tool/L2-F11-01/attempt-01/review.md)。01当轮未验02/03及整包。

- 02历史执行状态：`DONE / PASS_F1102_CONTROLLED`；L2-F11-02 DONE / PASS_F1102_CONTROLLED：业务compare按prompt-workshop-ab-v1冻结本人来源、模型条件、单案例/变量及A/B最终消息摘要；system只换system正文，user固定system并附同一JSON案例，user显式空案例可用、system空白拒绝，变量单次字面替换且展开预限额。A→B顺序，共用120秒和一次追加（最多3次尝试）；两回答/比较记录/成功次数原子提交，B失败或未知保留A与真实费用，不重跑A，条件损坏明确不可比。SQL004仅增量扩展，30天后合格purge同时擦除比较私有正文、保留审计摘要。203测试/16文件（新增40、回归163），固定A/B重建、tool检查/构建、原HTTP/升级恢复、工作坊及A/B浏览器、业务独立进程和静态交付共13命令通过。实际A/B浏览器9次localhost合成模型HTTP，3个source+3个compare，2个完整比较/1个partial，5次成功、9个attempt、180合成成本、无残留席位；另3阶段独立进程含1次预期SIGKILL，重启只发B、期限/spec/A不变。真实云/模型调用0。共10包/32子任务DONE，F11 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，下一L2-F11-03仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [证据](./execution/tool/L2-F11-02/attempt-01/review.md)。02当轮未验03及整包。

- 03及整包执行状态：`DONE / PASS_F1103_CONTROLLED / PASS_F_CONTROLLED`；L2-F11-03 DONE / PASS_F1103_CONTROLLED，整包L2-F11 PASS_F_CONTROLLED：本人私有提示词/历史列表与详情、变量、不可变版本/旧版分支、CAS冲突保留草稿、复制/JSON与TXT导出、删除/30天恢复和来源撤回已贯通；手工或优化/迭代结果可直接保存，不要求A/B，不派发模型。固定引用按当前用户/工具/来源及生命周期代次复验，恢复只修复同资产内部版本树，不复活旧任务或下游授权；purge遇未确认引用拒绝。SQL005仅增量。223测试/18文件（20项F1103、203回归）、16命令通过；实际资产浏览器2次localhost合成模型HTTP（优化/迭代）、2次成功/40合成费用/无席位；实际资产固定A/B升级回退5阶段含1次SIGKILL，8次localhost HTTP、7次成功/160合成费用，A不重跑、原期限/spec不变，旧资产/历史可重开。20例质量集（12首次system/user各6、8迭代）及4个A/B、评判依据和入门/失败案例已冻结；60优化/迭代槽与8回答槽真实质量全NOT_RUN。固定版本课程/导师只读契约已冻结，F05/F08实际贯通待后续。共11包/33子任务DONE，下一L2-F01-01仅F；F04仍受F02约束。L1-G-F仍绑定039cd733原候选，其余8Gate及真实云/SSO/PG/provider/tokenizer/质量/部署回退/性能/教学/发布NOT_RUN。 [证据](./execution/tool/L2-F11-03/attempt-01/review.md)。

- 包级验收：页面不复制上游布局或组件，系统/用户优化、迭代、A/B及资产闭环完成；20例×3真实模型评测与4个A/B（正常8派发）留L2-I02，F不得将fixture计入质量成绩。
- 验证与移交：`verify:f -- --task L2-F11`（L2-F09建立tool runner后）；真实服务/质量交L2-I01/I02，性能与真实使用交L2-P01/P02；未验保持NOT_RUN，回执遵循第2.1节。

<a id="task-l2-f01"></a>
#### L2-F01：个人权益、三种课节与自学准入

- task_id / phase / stage：`L2-F01 / L2 / F`
- owner / reviewer：BE+FE+CE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L1-G-F"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（F01整包受控DONE；仅F，后续见F02当前状态）；evidence：[`L2-F01-03及完整F01/attempt-01`](./execution/learn/L2-F01-03/attempt-01/review.md)、[`L2-F01-01/attempt-01`](./execution/learn/L2-F01-01/attempt-01/review.md)、[`L2-F01-02/attempt-01`](./execution/learn/L2-F01-02/attempt-01/review.md)
- subtask_status：`{"L2-F01-01":"DONE","L2-F01-02":"DONE","L2-F01-03":"DONE"}`
- 需求依据：R-COURSE-02/03/05/08；R-SELF-01—04/06/10。
- 实施路径（相对zhiqiranxyz）：learn自学课程/媒体/前置；www课程发现。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f01-01"></a>**L2-F01-01** 实现个人自学权益、登录领取、有效期、到期与撤销；不必创建class/session，两个不同开始日期账号互不影响。
- [x] <a id="task-l2-f01-02"></a>**L2-F01-02** 贯通视频、文字、混合课节及任务入口、字幕/倍速/定位；建立视频时间点与文字步骤的稳定双向映射，内容更新后校验一致性，失配时明确标识并阻断受影响任务，修订通过后恢复。播放权限与文件下载批准分开，视频分段、封面、字幕均鉴权。
- [x] <a id="task-l2-f01-03"></a>**L2-F01-03** 交付个人前置图及提交型/规则型/导师确认型结果契约，校验循环、引用及起点入口可达；课堂发放不解锁自学，AI初评不能冒充人工通过。

- 01执行状态（上一轮历史回执）：`DONE / PASS_F_CONTROLLED`；L2-F01-01 DONE / PASS_F_CONTROLLED：个人自学授权、登录领取、领取前有效期规则、管理员授予/续期/撤销、本人权益及管理页面/API已贯通；不创建class/session/member，重复领取不延期，到期/撤销不允许重领重置。恢复复用同一enrollment并保留个人目标/记录；旧管理请求重放不覆盖后续撤销，权益变更取消旧后台/ZIP作业，不因续期复活。SQL017增量、权限最小化、当前课程/职责/身份及CSRF复验，策略和授权进入原安全日志，恢复后关闭领取策略待人工重新准入。379测试/49文件（21本项、358回归），check/test/Web与Worker构建/原HTTP/本项浏览器共5命令通过；实际两名无班账号领取→获准正文→刷新→撤销→同ID恢复→服务器和PGlite目录重启可续读，未创建班级或课次。owner-only受控领取时间切口验证两账号起止相隔7天，Web无该helper权限，实际浏览器同日领取；不冒充真实7天试点。仅01完成，F01包IN_PROGRESS、02/03 NOT_STARTED；共11包/34子任务DONE，下一L2-F01-02仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、媒体/完整前置、课程AI、性能/教学/发布NOT_RUN。 [证据](./execution/learn/L2-F01-01/attempt-01/review.md)。

- 02执行状态（上一轮历史回执）：`DONE / PASS_F_CONTROLLED`；L2-F01-02 DONE / PASS_F_CONTROLLED：视频、文字、混合课节与当前任务要求入口贯通；原生播放/暂停、字幕、倍速、分段累计定位与本设备继续位置可用。稳定step/block及时间双向映射，正文/媒体/绑定更新持久held，A→B→A不能复活旧批准；当前编辑者显式校验后新指纹恢复，旧定位拒绝。SQL018增量、受信任媒体登记与Web权限分离；分段/封面/字幕逐项当前会话/本人权益/准确课节play绑定鉴权，Range/HEAD、流中撤销及no-store验证，播放不产生下载批准。401测试/51文件（22本项、379回归），check/test/Web与Worker构建/原HTTP/权益浏览器/媒体浏览器共6命令通过。实际四秒合成WebM解码、VTT、1.5倍速、双向定位、继续位置、正文修订阻断→编辑者重验恢复、旧指纹及撤销均有浏览器证据；不冒充10分钟720p性能或真实教学。仅01/02完成，F01包IN_PROGRESS、03 NOT_STARTED；共11包/35子任务DONE，下一L2-F01-03仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、生产媒体处理、账号跨设备进度、完整个人前置、提交评价、性能/教学/发布NOT_RUN。 [证据](./execution/learn/L2-F01-02/attempt-01/review.md)。

- 03及整包执行状态：`DONE / PASS_F_CONTROLLED`；L2-F01-03及完整F01 DONE / PASS_F_CONTROLLED：交付个人前置图、提交型/规则型/导师确认型独立结果契约、当前引用/循环/起点及必需输入可达校验。管理端显式校验发布、CAS/持久幂等和草稿保留；底层资源/依赖/媒体/任务逐次本人图鉴权，缺口及补齐路径可见。课堂实际发放不解锁同账号自学，旧结果行/客户端伪造/AI初评不冒充人工；三生产者DB执行权分离，导师需当前指派。回执追加并绑定来源指纹，撤回上游会持久撤回下游及取消旧作业，资格A→B→A不复活旧确认；来源更新与恢复held后显式重验，保留历史结论。SQL019增量/RLS/最小权限/安全归档，真实提交/规则引擎/导师队列仍由F03接入。03与完整F01各424测试/53文件、7命令通过；03具名23断言、完整F01共66断言，实际权益/媒体/前置图三浏览器及原HTTP回归通过，本地F01候选绑定当前源码。完整F01仅涵盖权益、三种课节与前置/结果契约；不称F03端到端任务结果完成。共12包/36子任务DONE，下一L2-F02-01仅F；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/媒体处理/性能/教学/发布NOT_RUN。 [证据](./execution/learn/L2-F01-03/attempt-01/review.md)。

- 包级验收：无班账号可从起点学习到个人前置；完整任务结果由F03接入后在F08再次贯通，不能仅靠客户端勾选。
- 验证与移交：`verify:f -- --task L2-F01`（L1-F02建立后）；真实服务/质量交L2-I01/I02，性能和真实教学交L2-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l2-f02"></a>
#### L2-F02：个人目标、基线与跨设备续学

- task_id / phase / stage：`L2-F02 / L2 / F`
- owner / reviewer：BE+FE+PM / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-F01"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`；stage_admission：`READY`（01/02/03及完整F02受控DONE；仅F，下一F03-01）；evidence：[`L2-F02-03/attempt-01及完整F02`](./execution/learn/L2-F02-03/attempt-01/review.md)、[`L2-F02-01/attempt-01`](./execution/learn/L2-F02-01/attempt-01/review.md)、[`L2-F02-02/attempt-01`](./execution/learn/L2-F02-02/attempt-01/review.md)
- subtask_status：`{"L2-F02-01":"DONE","L2-F02-02":"DONE","L2-F02-03":"DONE"}`
- 需求依据：R-SELF-05/07；R-COACH-01/02的人工输入基础；R-EVID-01/02。
- 实施路径（相对zhiqiranxyz）：learn我的学习/目标/进度及个人工作区。
- 工作量：首轮规划4—6人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f02-01"></a>**L2-F02-01** 实现人工建立目标、可用时间和未经AI代填的基线；独立工具用户可以只有个人目标，不虚构课程授权。
- [x] <a id="task-l2-f02-02"></a>**L2-F02-02** 按稳定的用户/授权/课节身份保存阅读、播放、草稿和任务状态，内容纠错不重置进度；接触、任务达标及复测分开展示。必修任务及指定人工确认全部完成才显示本轮课程任务完成，仍待复测时保留待办；新增必修项保留此前完成记录并明确待补练习，不宣称掌握或颁证。
- [x] <a id="task-l2-f02-03"></a>**L2-F02-03** 实现暂停、恢复、旧设备冲突、幂等提交和保存失败恢复；在受控多客户端验证结果一致，不测试跨设备同步耗时。

- 01执行状态（上一轮历史回执）：`DONE / PASS_F_CONTROLLED`；L2-F02-01 DONE / PASS_F_CONTROLLED：本人可手工建立目标、可用时间并逐步填写场景/受众/成果/完成标准；未知时间null与明确0分开，不虚构计划、欠课或能力。基线任务/状态/原文/耗时/允许及实际工具由本人填写，声明后追加不可变记录与当时目标快照，不从课程或AI代填；不会/未完成及空原文/未知耗时可保存，自述完成不写能力通过。独立工具用户无需课程权益，关联只引用已有本人有效自学授权，撤销/到期不删除个人目标或基线。SQL020增量、本人分页、当前身份/CSRF/64KiB校验、账号/目标行锁、CAS/持久requestId及未知原请求确认、Web最小权限、本人导出/软删除恢复/到期清理/匿名化及恢复重放衔接。450测试/55文件（26本项、424回归）、check/test/Web与Worker构建/原HTTP/权益/媒体/前置/目标四浏览器共8命令通过；实际丢响应后同请求确认只有一条原始记录，原文/快照经目标改写及服务器/PGlite重启保留，双用户隔离、课程撤销、本人导出、1366/390与会话失效清除通过。人工来源为本人声明，不是站外内容溯源鉴定；实际AI/评价/成果工作流未代验。F02包IN_PROGRESS、仅01 DONE，02/03 NOT_STARTED；共12包/37子任务DONE，下一L2-F02-02仅F。F01仍按原56cbe2d整包回执受控DONE，L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/多实例/恢复环境/目标容器/性能/教学/发布NOT_RUN。 [证据](./execution/learn/L2-F02-01/attempt-01/review.md)。

- 02执行状态（上一轮历史回执）：`DONE / PASS_F_CONTROLLED`；L2-F02-02 DONE / PASS_F_CONTROLLED：本人稳定账号/授权/课节持久保存阅读块、累计播放位置、原样课节草稿与准备状态，当前同源CSRF/本人授权/媒体及阅读逐项鉴权、64KiB与字段边界、CAS及持久UUID保护。内容纠错及显式重验不重置记录，课程失效不删除原创数据，当前锁定课节隐藏记录而不阻断其他可达课节；本人导出及账号清理/恢复重放贯通。编辑者显式配置当前图的必修/复测，全部必修及指定人工确认才显示本轮课程任务完成，复测待办独立；新增必修保留旧记录，语义相同未撤回的可信结果保留，实质条件改变不推断等价。SQL021增量/RLS、Web检查facade与独立结果生产者隔离，无客户端勾选达标、掌握或颁证。480测试/57文件（30本项、450回归）、check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学五浏览器共9命令通过；实际两个同账号上下文、他人拒绝、合成视频解码/账号定位、正文纠错、人工确认/独立复测、新必修及服务器/PGlite重启/新登录/导出/1366与390/会话失效清除通过。结果只经本机独立类型契约测试口输入，不称F03真实提交/评价器/导师队列完成。F02仅01/02 DONE、03 NOT_STARTED，包IN_PROGRESS，共12包/38子任务DONE；下一L2-F02-03仅F。L1-G-F仍仅039cd733原候选PASS/READY，其他8Gate、真实SSO/原生PG并发/多实例/独立恢复/云/目标容器/性能/教学/发布NOT_RUN。 [证据](./execution/learn/L2-F02-02/attempt-01/review.md)。

- 03及整包执行状态：`DONE / PASS_F_CONTROLLED`；L2-F02-03及完整F02 DONE / PASS_F_CONTROLLED：账号续学暂停/恢复、状态修订代次与课节CAS、双客户端冲突保留/比较/明确采用、原请求UUID幂等、只读确认及保存中断恢复贯通。SQL022检查facade、账号/授权行锁、原入口撤权、最小回执与隐私清理/恢复重放；暂停不改访问期、不清原文或待办、不产生欠课/失败/达标/颁证。标签页sessionStorage恢复副本绑定当前本人/课程/授权，最长24小时；先确认身份再明确恢复，未知请求冻结同UUID/正文，applied只读确认，not_found不推断零次执行；显式退出或失效清理。服务器/PGlite真实重启保留暂停与原文，新会话恢复不覆盖记录。03与完整F02各518测试/60文件、10命令、原HTTP及权益/媒体/前置/目标/续学/恢复六浏览器通过；03具名38断言、整包94断言。同账号两个真实浏览器上下文交错冲突后明确采用一致，实际视频暂停，旧状态代次即使带新课节修订仍拒绝；提交成功后丢响应与未发出即中断均经同标签页重载恢复，只读确认不重复POST，明确原请求重试只写一修订。完整F02候选绑定当前源码，13包/39子任务DONE，下一L2-F03-01仅F。F03实际成果/评价/导师队列、原生PG并发/多实例/SSO/独立恢复/CI干净安装/目标镜像/同步耗时/性能/真实教学未验；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate及发布NOT_RUN。 [证据](./execution/learn/L2-F02-03/attempt-01/review.md)。

- 包级验收：个人记录持久可恢复，用户互不覆盖；课程权益失效不删除原创状态，不因逾期制造欠课或失败。
- 验证与移交：`verify:f -- --task L2-F02`（L1-F02建立后）；真实服务/质量交L2-I01/I02，性能和真实教学交L2-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l2-f03"></a>
#### L2-F03：任务成果、个人导师队列与判定

- task_id / phase / stage：`L2-F03 / L2 / F`
- owner / reviewer：BE+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-F02"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03及整包受控通过）。stage_admission：`READY`（F验收完成，下一L2-F04-01）；evidence：`["docs/execution/learn/L2-F03-01/attempt-01/review.md", "docs/execution/learn/L2-F03-02/attempt-01/review.md", "docs/execution/learn/L2-F03-03/attempt-01/review.md"]`
- 需求依据：R-SELF-03/04/08/09；R-EVID-01—04；R-CLASS-05个人提交切片。
- 实施路径（相对zhiqiranxyz）：learn尝试/成果/反馈/导师分配。
- 工作量：首轮规划6—9人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f03-01"></a>**L2-F03-01** 实现尝试创建时条件快照、草稿、文本/文件/附说明链接、辅助条件及提交；20MiB单文件/100MiB总提交及类型边界，源码不执行。
- [x] <a id="task-l2-f03-02"></a>**L2-F03-02** 实现三类最终判定、导师范围/个人队列/两个工作日与超时升级规则；查看仅限分配提交及必要评价依据，人工纠错保留证据和原因。
- [x] <a id="task-l2-f03-03"></a>**L2-F03-03** 内容实质更新暂停旧尝试自动评价，保留本人草稿并确认迁移；迟到反馈不附新尝试，引用另一模式成果不复制通过；线下接入同一提交系统。

- 01执行状态：`DONE / PASS_F_CONTROLLED`；L2-F03-01 DONE / PASS_F_CONTROLLED：独立个人实践不绑定课程；本人目标/自学授权/任务创建固定条件快照，精确文本、附说明HTTPS外链、实际工具/AI/帮助/用时/来源声明，受控文件预约/流量/格式/实际长度与SHA-256核验、独立lease及显式恢复、20MiB单文件与100MiB合计边界贯通；源码仅保存不执行、不预览或主动抓取外链。CAS、同UUID幂等、明确拒绝保留输入/未知不自动重发、当前本人/CSRF与私有强制附件下载保护；账号清理/导出/恢复重放、课程到期本人原件保留及旧教材快照过滤接通。显式确认后形成不可改写原始成果、清单、快照和摘要，提交型仅写submitted；规则/导师型保留待判定，不造通过/失败/颁证。571测试/63文件（53本项、518前序回归），check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学/恢复/尝试七浏览器共11命令通过，7项新浏览器检查包含真实页面创建/保存/附件/三类提交与隔离。L2-F03包IN_PROGRESS，仅01 DONE、02/03 NOT_STARTED；13包DONE/1包IN_PROGRESS、40子任务DONE，下一L2-F03-02仅F。F03-02完整判定/导师队列及F03-03更新迁移/迟到反馈/线下同管线尚未实现；真实SSO/原生PG并发/多实例/对象不可变部署/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [证据](./execution/learn/L2-F03-01/attempt-01/review.md)。

- 02执行状态：`DONE / PASS_F_CONTROLLED`；L2-F03-02 DONE / PASS_F_CONTROLLED：三类最终判定绑定实际不可改写原件，有限确定规则与创建时固定条件；明确责任导师、逐提交个人队列、独立个人作品本人选择服务并同意送审。导师仅看当前分配的已提交原件和必要依据，主管仅元数据；公开/内部反馈分离，选定证据与实际理由、追加纠错、双修订CAS和同UUID幂等，未知不自动重发。公布连续工作日历/时区，两个工作日截止及站内唯一超时升级持久化；真实本机服务/数据库重启、新会话CSRF轮换及主管重新分配不重置期限。旧结果撤回及下游失效、角色停用/目标删除/擦除/恢复隔离与最小Web/Worker权限贯通。615测试/65文件（44本项、571前序回归），check/test/Web与Worker构建/原HTTP及八浏览器共12命令通过，新增8项浏览器检查。L2-F03包IN_PROGRESS，01/02 DONE、03 NOT_STARTED；13包DONE/1包IN_PROGRESS、41子任务DONE，下一L2-F03-03仅F。样例节假日与受控时钟不等于真实工作日等待或教学验收；原生PG并发/多实例/SSO/角色迁移/私有OSS不可变性/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [证据](./execution/learn/L2-F03-02/attempt-01/review.md)。

- 03及整包执行状态为 `DONE / PASS_F_CONTROLLED`。L2-F03-03及完整L2-F03已完成本机受控验收。仅展示标题或图修订号变化保留冻结条件。实质变化暂停旧草稿提交。本人确认后按新条件创建关联草稿，原稿及附件保留。迟到反馈只关联原提交，另一模式成果只记录来源。有效课次由同一管线保存草稿、校验附件并确认提交。L2-F03包为DONE，累计14包和42个子任务DONE，下一项L2-F04-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/learn/L2-F03-03/attempt-01/review.md)。

- 包级验收：从真实用户输入到最终反馈的业务代码完整，不用AI或管理员勾选绕过人工条件；F只以受控时钟验队列规则。
- 本轮运行 `LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 node apps/learn/scripts/verify.mjs F --task L2-F03`，含01/02/03具名断言及八组浏览器。可单独选择 `L2-F03-03`。下一项为 `L2-F04-01`（F）。
- 验证与移交：`verify:f -- --task L2-F03`（L1-F02建立后）；真实服务/质量交L2-I01/I02，性能和真实教学交L2-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l2-f04"></a>
#### L2-F04：第二个工具：资料问答实验台

- task_id / phase / stage：`L2-F04 / L2 / F`
- owner / reviewer：BE+AI+FE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-F02","L2-F11"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03受控通过）。stage_admission：`READY`（仅F，下一L2-F05-01）。evidence：`["docs/execution/tool/L2-F04-01/attempt-01/review.md","docs/execution/tool/L2-F04-02/attempt-01/review.md","docs/execution/tool/L2-F04-03/attempt-01/review.md"]`
- 需求依据：R-TOOL-01—09；R-OPS-01/03；AC-TOOL-07的资料问答路径部分。
- 实施路径（相对zhiqiranxyz）：apps/tool/src/routes（页面为/document-qa及其/runs、/runs/$runId子页）与Tool Worker；learn课程委托接口。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f04-01"></a>**L2-F04-01** 复用F09公共运行，实现资料问答独立使用、嵌套运行历史/详情和课程实践入口，验证链接及跨工具ID拒绝；实现tool_assets/tool_storage_objects、tool上传/读取/删除网关与回收，课程资料保持learn归属并受控引用；发布清单、输入归属、3份/5MiB单份/12MiB合计/上下文限制，生产不自动发现开发Skill。
- [x] <a id="task-l2-f04-02"></a>**L2-F04-02** 交付正式模型适配器与引用/不足/冲突输出协议，持久运行、幂等、queued/running/uncertain等终态及取消/迟到保护；F用确定性供应商传输，无真实模型调用。
- [x] <a id="task-l2-f04-03"></a>**L2-F04-03** 将问答接入F09的成功额度与派发/费用账本，不创建独立余额；回归跨工具频率/并发、预算、租约代次、最多1次受限重试及未知不重发，冻结资料问答20题测试集和引用核验管线。

- 01执行状态为 `DONE / PASS_F_CONTROLLED`。L2-F04-01已完成本机受控验收。资料问答复用公共队列与本人历史，支持独立入口及 learn 课次或课程正文链接。课程资料在 learn 复核授权，tool 保存引用、长度和摘要。私有文本附件通过受限网关上传、下载、删除及事务回收。执行资料数量、单份及总大小、UTF-8 编码和上下文限制。F04 包为IN_PROGRESS，累计14包和43个子任务DONE。下一项L2-F04-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F04-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。L2-F04-02已完成本机受控验收。独立 Worker 按冻结配置执行，问答结果保存可核验的引用位置，区分有依据、资料不足与来源冲突。课程授权在派发、交付及核对引用时重新检查。取消后的迟到结果丢弃，结果不确定时保留保守账本占用并仅查询。F04 包为IN_PROGRESS，累计14包和44个子任务DONE。下一项L2-F04-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F04-02/attempt-01/review.md)。

- 03与整包执行状态为 `DONE / PASS_F_CONTROLLED`。L2-F04-03及L2-F04整包已完成本机受控验收。问答复用F09的成功额度、跨工具频率与并发、派发及费用账本。供应商明确临时未受理时最多重试一次，未知结果仅查询。可核验用量按冻结价格结算，其余保留预留。冻结20题及引用核验管线，真实60次输出移交L2-I02。累计15包和45个子任务DONE，下一项L2-F05-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F04-03/attempt-01/review.md)。

- 包级验收：工具全业务路径和失败反例真实执行应用代码；固定20题质量管线准备完整，真实60次输出移交L2-I02，不以fixture标工具正式可用。
- 02验收运行 `TOOL_ADAPTER_MODE=fixture node apps/tool/scripts/verify.mjs F --task L2-F04-02`。
- 验证与移交：`TOOL_ADAPTER_MODE=fixture node apps/tool/scripts/verify.mjs F --task L2-F04-03` 已通过整包；真实服务/质量交L2-I01/I02，性能和真实教学交L2-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l2-f05"></a>
#### L2-F05：成果历史、导出与数据生命周期

- task_id / phase / stage：`L2-F05 / L2 / F`
- owner / reviewer：BE+FE+QA / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-F03","L2-F04","L2-F11"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03受控通过）。stage_admission：`READY`（仅F；后续 L2-F06 已启动）。evidence：`["docs/execution/tool/L2-F05-01/attempt-01/review.md","docs/execution/tool/L2-F05-02/attempt-01/review.md","docs/execution/tool/L2-F05-03/attempt-01/review.md"]`
- 需求依据：R-EVID-02—04/08/09；R-TOOL-04/07；R-SELF-10；R-OPS-06。
- 实施路径（相对zhiqiranxyz）：learn证据库/导出/删除；tool运行历史与提示词资产。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f05-01"></a>**L2-F05-01** tool权威保存两工具原输出、提示词版本和人工修订；learn保存本人作品/反馈及tool_run_id和固定artifactRef/摘要，用户确认后关联任务，不复制第二份原输出；实现提交范围的导师evidence:read委托与tool逐次重验，拒绝未提交、越版本、撤销分配和私有历史访问；交付首版/修订/复测/迁移的比较视图，展示具体差异、来源、辅助条件及反馈，标明缺失或不可比条件，教师示例不冒充学员成果。先用现有尝试及冻结契约的复测/迁移样本验证，L2-F06接入业务记录后由F08贯通，不反向依赖F06。
- [x] <a id="task-l2-f05-02"></a>**L2-F05-02** 实现本人导出及受限依赖过滤，课程到期保留可导出原创内容，清单与文件一致；不要求将本人原创成果走教材下载审批。
- [x] <a id="task-l2-f05-03"></a>**L2-F05-03** 在L1已实现的账号与记录生命周期上扩展成果、两工具输出、提示词资产/版本/比较和临时文件，复用F11资产生命周期及F04对象登记并验证跨域撤销、引用重检和各域回收，7/30/90天等按PRD用受控时钟验证；删除立即从常规页面、比较与AI上下文移除，比较保留证据缺失标记，恢复不能复活撤权；不重建另一套注销入口。

- 01执行状态为 `DONE / PASS_F_CONTROLLED`。L2-F05-01已完成本机受控验收。tool 权威保存原输出和人工修订，learn 本人确认后仅保存固定版本引用，正式提交将其纳入证据摘要。导师仅在当前分配下读取该提交的确切引用，tool 逐次复核，撤销和越版本拒绝。比较页显示首版、修订、来源、辅助条件和行差异，复测与迁移以冻结样本验证。L2-F05 包为IN_PROGRESS，累计15包和46个子任务DONE。下一项L2-F05-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F05-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。L2-F05-02已完成本机受控验收。本人尝试可导出 ZIP，保留原创与公开给本人的反馈，课程到期仍可导出。当前依赖过滤课程材料、教师示例及不可拆分来源，已确认工具引用由 tool 重验。清单列出实际条目、大小和 SHA-256。L2-F05 包为IN_PROGRESS，累计15包和47个子任务DONE。下一项L2-F05-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F05-02/attempt-01/review.md)。

- 03与整包执行状态为 `DONE / PASS_F_CONTROLLED`。L2-F05-03及L2-F05整包已完成本机受控验收。撤权事件按单调修订送至两个域，恢复后的旧导师委托、固定成果和课程资料引用仍失效。受控时钟验证孤立上传7天、成果恢复窗30天和日志90天。tool 回收须核实后继引用、跨应用确认及供应商席位。累计16包和48个子任务DONE，下一项L2-F06-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F05-03/attempt-01/review.md)。

- 包级验收：全生命周期路径及备份恢复业务逻辑有F证据；真实对象清理/恢复正确性移交I，实际服务恢复时间移交P。
- 验证与移交：`TOOL_ADAPTER_MODE=fixture node apps/tool/scripts/verify.mjs F --task L2-F05-03` 已通过整包；真实服务/质量交L2-I01/I02，性能和真实教学交L2-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l2-f06"></a>
#### L2-F06：个人复测、迁移与持久待办

- task_id / phase / stage：`L2-F06 / L2 / F`
- owner / reviewer：BE+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-F03","L2-F05"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03受控通过）；stage_admission：`READY`（仅F）；evidence：`["docs/execution/learn/L2-F06-01/attempt-01/review.md","docs/execution/learn/L2-F06-02/attempt-01/review.md","docs/execution/learn/L2-F06-03/attempt-01/review.md"]`
- 需求依据：R-EVID-05—07；R-SELF-05/07。
- 实施路径（相对zhiqiranxyz）：learn复测/任务变式/持久调度。
- 工作量：首轮规划4—7人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f06-01"></a>**L2-F06-01** 最终判定和可见反馈就绪后，用户确认首次复测；同源尝试最多一个当前有效首次计划，导师型任务的AI初评不触发。
- [x] <a id="task-l2-f06-02"></a>**L2-F06-02** 实现平行题、允许帮助、时区、延期/取消/暂停和待重排；纠正结论使旧待办失效，确认后更新同计划revision，不复制班级日期。
- [x] <a id="task-l2-f06-03"></a>**L2-F06-03** 实现持久领取、租约、重启、去重及恢复，并将实际复测/迁移业务记录接入F05比较视图；假时钟证明到期规则、逾期不判失败和不集中补发，迁移条件不可比时不宣称提升。

- 01执行状态为 `DONE / PASS_F_CONTROLLED`。 [首次确认验收](./execution/learn/L2-F06-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。 [排期与重排验收](./execution/learn/L2-F06-02/attempt-01/review.md)。

- 03及整包执行状态为 `DONE / PASS_F_CONTROLLED`。 [持久待办与整包验收](./execution/learn/L2-F06-03/attempt-01/review.md)。

- 包级验收：关闭浏览器仍可由受控Worker推进状态，个人计划互不影响；真实调度5/10分钟及恢复时限只在P验证。
- 验证与移交：`verify:f -- --task L2-F06-01` 与 `verify:f -- --task L2-F06-02` 已通过；整包 `verify:f -- --task L2-F06` 已通过并覆盖01/02/03；真实服务/质量交L2-I01/I02，性能和真实教学交L2-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l2-f12"></a>
#### L2-F12：认证考纲、考点与题库运营

- task_id / phase / stage：`L2-F12 / L2 / F`
- owner / reviewer：BE+FE+CE+TE / QA及技术、教学复核人；具体人员待登记
- depends_on：`["L2-F01"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03受控通过）；stage_admission：`READY`（仅F）；evidence：`["docs/execution/learn/L2-F12-01/attempt-01/review.md","docs/execution/learn/L2-F12-02/attempt-01/review.md","docs/execution/learn/L2-F12-03/attempt-01/review.md"]`
- 需求依据：R-CERT-01/02/05/09/10；AC-CERT-01/02/05/09/10的题库切片。
- 实施路径（相对zhiqiranxyz）：apps/learn管理端、认证/考点/题目修订仓储及发布校验；技术方案认证测评设计中的拟建对象。
- 工作量：新增范围，待样板数据和责任人容量确认后估算；不套用旧38包估算，不代表无需工作量。

- [x] <a id="task-l2-f12-01"></a>**L2-F12-01** 建立认证规格/官方来源/页面更新与实际复核日期、七知识域权重、稳定考点及课节/步骤/任务映射。固化R-CERT/AC-CERT的F/I/P断言与版本摘要；验证权重合计100%、失效引用、跨课程授权和无环前置，不将课号或自由文本当考点ID。可用合成第二认证验证配置扩展，不宣称第二课程已发布。
- [x] <a id="task-l2-f12-02"></a>**L2-F12-02** 实现题目单条编辑/表格导入、重复ID/类型/选项/答案/映射/来源完整性校验、行级错误及原子导入；难度与认知层级分开。题目必须有技术和教学两项复核记录才可发布；岗位可兼任但分别记录，作者自审不替代复核，模考另须非作者独立审题；草稿/待审/已发布/待复核/已下架边界可见，作者修改后旧审核失效；答案/解析仅管理授权与已满足揭示条件的服务端DTO可读取。
- [x] <a id="task-l2-f12-03"></a>**L2-F12-03** 固定题目修订、用途池和试卷蓝图契约：240练习与120模考分离，20诊断复用练习；M1/M2各60且互不重复，题量不足/下架/重复ID/跨用途拒绝发布。先以契约样本验证普通更新、紧急退役及快照权限，不等待F14在途记录；F15再接实际尝试。完整真实题目由F07交付，F12不以合成数据冒充原创题库。

- 01执行状态为 `DONE / PASS_F_CONTROLLED`。 [规格与映射验收](./execution/learn/L2-F12-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。 [题库验收](./execution/learn/L2-F12-02/attempt-01/review.md)。

- 03及整包执行状态为 `DONE / PASS_F_CONTROLLED`。 [蓝图及整包验收](./execution/learn/L2-F12-03/attempt-01/review.md)。

- 包级验收：管理端→导入→双审→发布/下架全流程可用，未公开答案不进入SSR、hydration、前端包、列表、错误或导出；有课程范围和审计。真实题目质量与试测留F07/P02。
- 验证与移交：`verify:f -- --task L2-F12-01` 与 `verify:f -- --task L2-F12-02` 已通过；整包 `verify:f -- --task L2-F12` 已通过并覆盖01/02/03；真实SSO/RDS/OSS及事务交L2-I01/I02，性能和真实审题/教学交L2-P01/P02，未验NOT_RUN。

<a id="task-l2-f13"></a>
#### L2-F13：入学诊断、练习与错题收藏

- task_id / phase / stage：`L2-F13 / L2 / F`
- owner / reviewer：BE+FE+TE / QA及产品、教学负责人；具体人员待登记
- depends_on：`["L2-F12","L2-F02"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03受控通过）；stage_admission：`READY`（仅F）；evidence：`["docs/execution/learn/L2-F13-01/attempt-01/review.md","docs/execution/learn/L2-F13-02/attempt-01/review.md","docs/execution/learn/L2-F13-03/attempt-01/review.md"]`
- 需求依据：R-CERT-03/04/07/08；AC-CERT-03/04/07/08的练习切片。
- 实施路径（相对zhiqiranxyz）：apps/learn诊断/章节/随机/专项练习、答题记录、错题与收藏、本人报告。
- 工作量：新增范围，待样板与正式判分/保存契约冻结后估算；不得从旧任务余额直接推出日历。

- [x] <a id="task-l2-f13-01"></a>**L2-F13-01** 实现无班个人诊断及章节/随机/专项练习会话，冻结抽题结果与规则；服务端按单/多选答案客观判分，多选默认全部选对才得分，内部规则明确展示。逐题提交后按练习模式开放解析，未答题及模考题不泄露；覆盖重复/乱序保存、断线恢复、旧设备冲突与不同账号隔离，未持久成功不显示已保存。
- [x] <a id="task-l2-f13-02"></a>**L2-F13-02** 生成本人知识域/考点表现、实际作答数、用时和复习入口；20题诊断只提示薄弱线索，未覆盖项显示证据不足，不输出精确掌握度/通过概率。首次、重复与已见题分别标识，诊断重做不能覆盖起点记录，客观得分不改写实践任务结果。
- [x] <a id="task-l2-f13-03"></a>**L2-F13-03** 实现错题筛选/复练/历史及题目、课节收藏；本子任务以冻结的模考报告/入口契约样本验证隔离和导航，不等待F14实现或冒充模考全链路；实际模考记录的复盘和整卷复做由F14-03接入、F08回归。模考错题只在本人已交卷报告复盘，复练仅从240练习池选同考点题，120模考题不进入练习、收藏启动作答或补弱接口，整卷复做走模考并标重复；区分自评标记掌握和客观答题证据；复练产生新记录不删除原错误。下架、权限失效、知识点改版后不再生成不合法题组，收藏不授予访问权；复练解析/入口只读取当前获准内容。

- 01执行状态为 `DONE / PASS_F_CONTROLLED`。 [会话验收](./execution/learn/L2-F13-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。 [报告验收](./execution/learn/L2-F13-02/attempt-01/review.md)。

- 03及整包执行状态为 `DONE / PASS_F_CONTROLLED`。 [错题及整包验收](./execution/learn/L2-F13-03/attempt-01/review.md)。

- 包级验收：诊断→学习入口→练习→解析→错题/收藏→复练闭环具备本人持久记录，刷新和换设备不丢已确认答案；不依赖AI教练或班级发放。
- 验证与移交：`verify:f -- --task L2-F13-01` 与 `verify:f -- --task L2-F13-02` 已通过；整包 `verify:f -- --task L2-F13` 已通过并覆盖01/02/03；真实保存/冲突/权限交L2-I02，实际同步和试用交L2-P01/P02，未验NOT_RUN。

<a id="task-l2-f14"></a>
#### L2-F14：限时模考、判分与历史报告

- task_id / phase / stage：`L2-F14 / L2 / F`
- owner / reviewer：BE+FE+TE / QA及技术、教学负责人；具体人员待登记
- depends_on：`["L2-F13"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03 DONE）；stage_admission：`READY`（三子任务及整包受控验收通过）；evidence：`["docs/execution/learn/L2-F14-01/attempt-01/review.md","docs/execution/learn/L2-F14-02/attempt-01/review.md","docs/execution/learn/L2-F14-03/attempt-01/review.md"]`
- 需求依据：R-CERT-05/06/07/09；AC-CERT-05/06/07/09。
- 实施路径（相对zhiqiranxyz）：apps/learn试卷/模考尝试、Learn Worker到期作业、服务端判分和历史报告。
- 工作量：新增范围，待计时/恢复/一致性方案细化后估算；F只用受控时钟验证90分钟业务规则，不做性能测试。

- [x] <a id="task-l2-f14-01"></a>**L2-F14-01** 实现固定M1/M2试卷与版本快照，60题、90分钟、100分；官方40单选/20多选，本站分值配置40×1.5+20×2，各域单选4/2/8/10/6/6/4、多选2/2/5/5/3/1/2，校验域题数6/4/13/15/9/7/6和域分值10/7/22/25/15/11/10。按[官方考试指南](https://cloud.tencent.com/document/product/658/137832)注明40/20及多选错选/漏选不得分；单题分值需另核来源，域内配额标内部蓝图，各卷9道K5题覆盖七行业；不得从240练习池补缺题。开始前公布规则与已见题状态；已知权益剩余不足90分钟拒绝开考并覆盖不足、恰好覆盖及创建并发撤权反例，进行中只发题干/选项。
- [x] <a id="task-l2-f14-02"></a>**L2-F14-02** 服务端生成开始/截止时刻，断线不暂停；保存带版本条件与确认，旧设备/乱序不得覆盖新答案。实现手动/超时交卷竞争、幂等与持久恢复；到期立即拒绝改答，以截止前已持久答案判分，后台迟到不得延长期限。截止前失权中止并保留记录，不计失败/达标；恢复后另开有效卷。已到截止则固化到期交卷事实，失权仍不得读题文/解析；使用受控竞态验证事件顺序。事件顺序按权威生效时间判定，分别保存生效时间与观察/处理时间；迟到的撤权或紧急下架通知不能被当作截止后才发生。已知权益自然到期恰好等于模考截止时，视为覆盖完整90分钟并固化交卷，随后限制受限内容读取；主动撤权、账号停用或紧急下架与交卷同刻时，以阻断事件优先；无法核验顺序时保持待核对，不产生有效成绩。若交卷后才获知更早生效的阻断，追加有效性纠正记录并停止将该次结果计入达标，原分数与答案仍保留。每次读写/交卷立即检查题目修订与试卷的紧急失效标记，不等待批量影响作业；覆盖下架已生效而作业未处理的竞态。截止固化使用最小系统职责，不依赖仍有效的用户会话/当前权益；分别验证退出登录不暂停、先合法截止后到期仍固化、提前撤权中止、顺序未知锁定待核对及其恢复路径。
- [x] <a id="task-l2-f14-03"></a>**L2-F14-03** 完成原子判分/成绩与用时、知识域、题型、错题及复习链接报告，接F13错题/收藏以实际模考记录验证本人报告复盘、整卷复做标重复及练习池隔离；全对100、全错0、多选漏选/多选/空答、不同分值及边界案例准确。历史保留当次题目/规则/答案快照、首次/复做及已见题；M1/M2只作描述比较，不因两卷成绩变化直接推断能力增长，80分为内部建议。报告分为纯个人成绩摘要与受限题文解析：课程失权而账号有效者仍可读本人保留摘要，账号停用拒读；题文解析需当前权益及本人已交卷且允许复盘，不能把中止/失效终态当作答案开放条件。

- 01执行状态为 `DONE / PASS_F_CONTROLLED`。 [试卷快照验收](./execution/learn/L2-F14-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。 [作答与交卷验收](./execution/learn/L2-F14-02/attempt-01/review.md)。

- 03及整包执行状态为 `DONE / PASS_F_CONTROLLED`。 [报告与整包验收](./execution/learn/L2-F14-03/attempt-01/review.md)。

- 包级验收：保存、交卷、判分、报告、重启恢复及失权反例完整，无重复有效成绩/已确认答案丢失/超时改答；所有真实时限达标声明留P。
- 验证与移交：`verify:f -- --task L2-F14-01` 与 `verify:f -- --task L2-F14-02` 已通过；`verify:f -- --task L2-F14` 已回归01/02/03，03单项 runner 已登记；真实事务/多实例竞态与恢复正确性交L2-I02，实际20人测评负载/报告可读时限交L2-P01，真实模考体验交L2-P02，未验NOT_RUN。

<a id="task-l2-f15"></a>
#### L2-F15：规则补弱、测评治理与运营闭环

- task_id / phase / stage：`L2-F15 / L2 / F`
- owner / reviewer：BE+FE+TE+PM / QA及产品、教学负责人；具体人员待登记
- depends_on：`["L2-F14","L2-F03","L2-F06"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01/02/03 DONE）；stage_admission：`READY`（仅F）；evidence：`["docs/execution/learn/L2-F15-01/attempt-01/review.md","docs/execution/learn/L2-F15-02/attempt-01/review.md","docs/execution/learn/L2-F15/attempt-01/review.md"]`
- 需求依据：R-CERT-04/07/08/09/10；AC-CERT-04/07/08/09/10；R-EVID适用切片。
- 实施路径（相对zhiqiranxyz）：apps/learn补弱清单、个人复测关联、题目反馈/纠错、撤权/保留/运营视图；复用Learn Worker。
- 工作量：新增范围，待规则与样板闭环验证后估算；不新增AI推荐/自适应算法或外部认证对接。

- [x] <a id="task-l2-f15-01"></a>**L2-F15-01** 按错误知识点给出可解释的课节/视频片段/文字步骤与复练清单，用户选择后进入个人待办；复用F06延期/取消/恢复与实际间隔，不新建班级排程；以带类型来源区分实践attempt与assessment，确认时选择同课程已有目标或明确创建备考目标，客观题组与实践变式分开。纯理论用户没有实践attempt也能确认、延期、取消及在成绩纠正后重排，不伪造实践提交或导师通过。仅从240练习池选择同考点题，优先未见的平行题，题量不足明确重复暴露；120模考题只在本人已交卷报告复盘，不加入补弱抽题；即时重做记补练，不计延迟保持。实践线按原任务与导师标准单独复测，不以选择题得分抵扣。
- [x] <a id="task-l2-f15-02"></a>**L2-F15-02** 接F12与F14实际记录完成题目纠错/影响清单：普通修订保留在途快照；严重错误紧急下架阻止新取题，并使受影响未交卷模考失效，保留答案、不计失败/达标且可在权益有效时重开有效卷，题库不足则暂停开卷。已交卷只追加带原因/复核人/影响的纠正记录，保留原成绩；补弱计划同步失效或重排。到期/撤权/停用/删除/恢复与导出全链路重新鉴权，恢复不复活旧权限。
- [x] <a id="task-l2-f15-03"></a>**L2-F15-03** 完成管理审核/纠错闭环和必要运营事件：开始、提交、复练、首次/复做、失效/中止、反馈和版本；按个人起点、明确分母统计，模考指标不代替实践达标。以合成完整课程验证诊断—学习—练习—错题—补弱—模考—报告及反馈关闭、收藏/导出不泄露未开放答案；真实40节/360题由F07-03接入后F08收口。AI教练未启用时全部闭环可运行。

- 01执行状态为 `DONE / PASS_F_CONTROLLED`。 [补弱与复测验收](./execution/learn/L2-F15-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。 [纠错、影响与恢复验收](./execution/learn/L2-F15-02/attempt-01/review.md)。

- 03及整包执行状态为 `DONE / PASS_F_CONTROLLED`。 [反馈、运营与整包验收](./execution/learn/L2-F15/attempt-01/review.md)。

- 包级验收：规则补弱与个人证据一致，题目更新/下架及权益变化不会篡改历史或产生越权待办，真实内容验收与教学成效不由合成流程代替。
- 验证与移交：`verify:f -- --task L2-F15` 已通过，覆盖01/02/03断言并核对前序回执；真实作业/权限/纠正记录交L2-I02，时限/恢复交L2-P01，目标学员补弱与实践观察交L2-P02，未验NOT_RUN。

<a id="task-l2-f07"></a>
#### L2-F07：ADP FDE文档、题库与学习流程集成

- task_id / phase / stage：`L2-F07 / L2 / F`
- owner / reviewer：TE+CE+AI及FE/BE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-F01","L2-F03","L2-F04","L2-F06","L2-F12","L2-F13"]`；additional_subtask_depends_on：`{"L2-F07-03":["L2-F14","L2-F15"]}`
- task_status：`DONE`；stage_admission：`READY`（仅本地 F，01～03及整包通过）；evidence：`["docs/execution/learn/L2-F07-01/attempt-01/report.md","docs/execution/learn/L2-F07-01/attempt-01/receipt.json","docs/execution/learn/L2-F07-02/attempt-01/report.md","docs/execution/learn/L2-F07-02/attempt-01/verification-summary.json","docs/execution/learn/L2-F07-03/attempt-01/report.md","docs/execution/learn/L2-F07-03/attempt-01/receipt.json","docs/execution/learn/L2-F07-03/attempt-02/report.md","docs/execution/learn/L2-F07-03/attempt-02/receipt.json"]`
- subtask_status：`{"L2-F07-01":"DONE","L2-F07-02":"DONE","L2-F07-03":"DONE"}`
- 需求依据：R-COURSE-04/05；R-TOOL-08；R-EVID-07；R-CERT-01—10及AC-CERT-10的内容集成与试点准备切片。
- 批次前置：01不再等待首批L2-RELEASE；02/03按顺序及功能依赖推进。采用独立本地候选和数据，首批目标环境的ADP拒绝策略保留；不得改变已冻结候选或沿用其Gate证明新增范围。真实课程联调仍等待首批L2实际发布基线。
- 内容输入与子任务准入：01接已有样板图文、材料及26题，02接其余文档与题库，03接全量有效清单。成品视频、真实ADP证据、连续试讲、独立试学不是F前置。真实题目审核据实际记录绑定版本，待归档/待审内容可导入草稿，禁止预填审核或正式发布状态；受控流程使用明确标注的测试身份与记录。
- 实施路径（相对zhiqiranxyz）：learn课程/题库内容配置、ADP实践任务/复测、工具案例及增量媒体挂接；原六单元按PRD第14章复用。新增机制属于待实施要求，不以本轮文档修订声称实现。
- 工作量：原六单元7—12人日仅保留历史对照；分别估算文档导入/功能差距、媒体制作、技术实测、复核与试点。以样板集成和实名容量为依据，不把六周内容目标视为上线工期。

- [x] <a id="task-l2-f07-01"></a>**L2-F07-01** 冻结大纲v1.3的40张生产卡和课程—考点—题目—实践映射；先集成04-01/02/03三节图文、配套材料及26题（8+8+10，含于240题），核对学习/练习/报告/复习链接及一份方案作业，完整补弱由03接入F15。样板不标全考纲诊断或完整课程；原六单元来源、改编与评价依据可追踪。列明七行业、个人前置、账号/模式/权限/费用；缺视频用图文入口、媒体待补，操作待验证。03-03/03-04/05-03/05-04的独立试讲移至集成后录制环节，保留时长预算及超限修订义务。
- [x] <a id="task-l2-f07-02"></a>**L2-F07-02** 接入全40课图文及配套材料、240练习和120模考题，配置20题诊断引用及M1/M2；讲稿按内部制作资料管理，580分钟为制作预算。核对Token/多模态/Embedding、MCP、Schema/字段、Demo、客户培训的图文/考点/练习映射，视频定位先记待补。七行业案例齐备，K5练习9/9/5/4/3/3/3、每卷9题覆盖七行业。六单元保留起点、正式任务、A/B平行复测、迁移、可读配置/示例材料、固定测试集、失败案例和导师标准；三种真实媒体样例及ADP运行证据后补，不以纸面或站内工具代实操。ADP20例按正常8/缺失4/冲突3/越权3/工具异常2编号，与资料问答20题、F11提示词20例及认证360题独立计数。内部答案与命题材料不公开，题目来源/审核/待归档状态真实；两工具保持独立使用。
- [x] <a id="task-l2-f07-03"></a>**L2-F07-03** 接入F14/F15，以受控无班测试身份走通诊断→图文学习→练习→错题/补弱→M1/M2→报告，以及实践提交/手工导师反馈/平行复测记录机制；测试身份及记录不计真实教学结果。冻结卷题修订、来源与实际审核依据，未具备审核的真实题目不得伪装正式发布。以标明的测试媒体验证三种课节机制、后补上传/审核/挂接/替换/失败/失配/撤权及回退；不以测试媒体抵实际成片。媒体缺失不阻断独立图文和可用补弱定位，新增视频不清空图文进度、练习或模考快照。真实操作、试讲、试学、实际施测及真实间隔分别登记后续责任与检查点，理论完成与实操待验分开显示。

- 包级验收：40课/40图文/360题及实践材料映射完整，导入清单、来源、权限、审核状态和待补项可追踪；在同一候选通过图文与测评链路、增量媒体机制、首批ADP关闭的受控回归。缺成品视频和真实验证不阻断本包；包DONE不表示完整课程媒体/实操/教学/发布验收通过，不替代原D16或要求L3教练。
- 01验证通过，三课和26题已进入独立样板数据库。章节练习沿用考点抽题，04-01与04-02共用考点题组，源课节归属和复习步骤单独记录。[本地实施与验收](./execution/learn/L2-F07-01/attempt-01/report.md)。
- 02验证通过，40课、六单元任务、240练习、M1/M2及20题诊断引用已接入独立全量本地库。原卷题修订与历史可追溯，A/B和内部依据已入编辑草稿。[全量实施与验收](./execution/learn/L2-F07-02/attempt-01/report.md)。
- 03验证通过，诊断、错题补弱、原卷两份报告、六单元本人提交、指派导师反馈与A/B排期及证据关联已走通。首次媒体验证采用受控测试事务。后续以 01-01 从正式编辑器上传、独立审核、挂接、替换、回退和撤回，媒体修订独立于正文、前置和测评记录。实际成片和真实私有存储仍待验证。[首次记录](./execution/learn/L2-F07-03/attempt-01/report.md) · [正式编辑器复验](./execution/learn/L2-F07-03/attempt-02/report.md)
- 验证与移交：01及02既有回执保留，02首次冒烟超时已由同构建补跑覆盖。本轮 `LEARN_ADAPTER_MODE=fixture node apps/learn/scripts/verify.mjs F --task L2-F07` 通过类型、716 项测试、构建和 HTTP/Chromium 冒烟，含首批 ADP 关闭回归。媒体、真实服务、性能、教学和实际施测按[逐课补齐清单](./execution/learn/L2-F07-03/attempt-01/follow-up.md)及[后续 ADP 检查点](./release/first-batch.md)移交。

<a id="task-l2-f08"></a>
#### L2-F08：首批自学与工具功能收口

- task_id / phase / stage：`L2-F08 / L2 / F`
- owner / reviewer：BE+FE+QA+PM / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-F05","L2-F06","L2-F11"]`；additional_subtask_depends_on：`{}`
- task_status：`DONE`（01—03 DONE）；stage_admission：`READY`（仅 F，L2-G-F 已复审通过）；evidence：`["docs/execution/learn/L2-F08-01/attempt-01/review.md","docs/execution/learn/L2-F08-02/attempt-01/review.md","docs/execution/learn/L2-F08-03/attempt-01/review.md","docs/execution/learn/L2-G-F/attempt-01/report.md","docs/execution/learn/L2-F08-01/attempt-02/review.md","docs/execution/learn/L2-F08-03/attempt-02/review.md","docs/execution/learn/L2-G-F/attempt-02/report.md"]`
- 需求依据：R-SELF-01—10、R-TOOL-01—16、R-EVID-01—09 和 R-OPS-01—07 的首批适用项；ADP 测评只作封闭反例与既有功能回归。
- 实施路径（相对zhiqiranxyz）：learn/tool管理及www导航、服务指标与候选回执。
- 工作量：首轮规划4—7人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [x] <a id="task-l2-f08-01"></a>**L2-F08-01** 贯通个人权益、三种课节、导师分配、两工具共享额度和发布顺序、个人开始时间与复测统计；运营默认仅必要汇总。实现或补齐 ADP 关闭策略，覆盖导航、直接 URL/API、授权/领取、题目/蓝图、开卷/报告、下载/导出及 Worker，使用显式允许清单与服务端拒绝。冻结首批试用内容、受众和验收矩阵，缺实际内容或许可时标记待补。
- [x] <a id="task-l2-f08-02"></a>**L2-F08-02** 用两名无班身份及双班、双模式覆盖自学、成果、人工反馈、复测、导出、删除与撤权，贯通两个独立工具、提示词 A/B、共享账本及失败恢复。回归 L1 教学，并验证匿名、普通学员、课程编辑及旧授权对延后范围的直达拒绝和重启/回退后的权限。
- [x] <a id="task-l2-f08-03"></a>**L2-F08-03** 冻结同候选的 learn、tool Web/Worker、受影响 www/api、引擎/模板版本、兼容 SQL/配置、获准内容/受众与 I/P 清单。登记实际可执行 runner 与全量适用断言，核对无课工具无需 enrollment/attempt、迟到结果不越权以及 ADP 服务端封闭。首批适用十个 F 包齐备才评 L2-G-F。

- 01 历史受控结果为 `DONE / PASS_F_CONTROLLED`。 [首批准入及共用流程证据](./execution/learn/L2-F08-01/attempt-01/review.md)。

- 02执行状态为 `DONE / PASS_F_CONTROLLED`。 [双班、双模式及跨应用回归证据](./execution/learn/L2-F08-02/attempt-01/review.md)。

- 03 及整包历史受控结果为 `DONE / PASS_F_CONTROLLED`。 [候选及整包验收证据](./execution/learn/L2-F08-03/attempt-01/review.md)。

- 01 修复状态为 `DONE / PASS_F_CONTROLLED`。SQL046 封住 L2-GF-001，已验证旧 ADP 关联目标创建和历史成果详情、分页、复测待办及导出，普通无课目标使用通过。 [修复验收](./execution/learn/L2-F08-01/attempt-02/review.md)。

- 03 复验及整包为 `DONE / PASS_F_CONTROLLED`，新候选 `43fb4d8` 绑定 L2-GF-001 修复和本轮通过断言。 [重冻证据](./execution/learn/L2-F08-03/attempt-02/review.md)。

- 包级验收：首批 F 适用断言全部通过，ADP 正式数据和开放路径关闭。按[首批范围与后续 ADP 准入](./release/first-batch.md)移交未验项。
- 验证与移交：`verify:f -- --task L2-F08-01` 和 `verify:f -- --task L2-F08-02` 已通过；整包 `verify:f -- --task L2-F08` 已在修复后的新候选通过，`--task L2-F08-03` 使用同一验收入口；真实服务/质量交L2-I01/I02，性能和真实教学交L2-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

### I · 实际环境与业务联调

<a id="task-l2-i01"></a>
#### L2-I01：当期真实环境增量与兼容候选部署

- task_id / phase / stage：`L2-I01 / L2 / I`
- owner / reviewer：BE+OPS+QA / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-G-F","L1-RELEASE"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`BLOCKED`（L2-G-F 已通过，待实际 L1-RELEASE 和明确外部授权）；evidence：`["docs/execution/learn/L2-G-F/attempt-02/report.md"]`
- 需求依据：R-OPS-05/07；技术V01—V07的I切片。
- 实施路径（相对zhiqiranxyz）：专用RDS/OSS；ECS 上的 Learn Web/适用 Worker、Tool Web/Worker；受影响www；受影响api；Flow/ACR。
- 工作量：首轮规划3—5人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l2-i01-01"></a>**L2-I01-01** 同时核验L2-G-F与L1-RELEASE实际发布回执，记录baseRelease源码/SQL/接口/权限契约摘要，确认本期候选包含前期I/P修复或已验证的等效实现；落后则在任何真实云调用前返回本期F补齐并重验受影响断言，更新G-F适用回执。冻结增量资源/SQL/接口/内容/模型配置，不得凭上期G-P替代RELEASE。
- [ ] <a id="task-l2-i01-02"></a>**L2-I01-02** 先完成真实 Flow/ACR/ECS 接入及目标配置，在专用隔离目标由独立管理身份显式执行已审查的初始化或前向SQL，再通过GitHub 批准候选 → Flow 构建 → ACR → ECS 主机部署 real 候选；Web或自动发布不执行DDL。开发分支和普通CI不触发真实Flow，未获I准入候选不进入发布触发范围。
- [ ] <a id="task-l2-i01-03"></a>**L2-I01-03** 验证已部署候选的HTTPS/Origin/注销、RDS权限与事务、OSS哈希/HEAD/Range/分片/回收、Worker生产身份与隔离转换；核对learn、tool Web/Worker、引擎与www实际镜像/服务版本、拒绝fixture、健康与错误处理。不把环境接通当业务闭环通过，不采性能成绩。 保留既有 L1 数据、内容及权限，复验 ADP 的服务端拒绝、Worker 静默及兼容 schema 不激活内容。

- 包级验收：真实服务与生产适配协议有功能证据，当前候选部署在受限环境；不作并发容量、耗时、RPO/RTO结论。
- 验证与移交：`verify:i -- --task L2-I01`（L1-F02建立后）；全部性能/时效及真实用户试点交L2-P01/P02。回执使用第2.1节目录。

<a id="task-l2-i02"></a>
#### L2-I02：自学工具真实闭环与模型质量联调

- task_id / phase / stage：`L2-I02 / L2 / I`
- owner / reviewer：BE+FE+QA+TE+AI / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-I01"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：AC-COURSE/SELF/TOOL/EVID/CERT/OPS的I子项；线下个人成果接入。
- 实施路径（相对zhiqiranxyz）：真实隔离候选；固定内容/模型/身份及功能回执。
- 工作量：首轮规划6—10人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l2-i02-01"></a>**L2-I02-01** 真实执行无班A/B、个人前置三种判定、双模式切换、独立工具/目标、导师纠正、成果比较/导出及恢复；比较实际首版、修订、复测和迁移，验证来源/辅助条件、删除缺失及不可比标记。验证混合课节更新失配→阻断→修订恢复，保持线上不依赖班级。 使用首批获准内容与受限账号复验 ADP 不可达，区分 I 账号及 P 目标学员。
- [ ] <a id="task-l2-i02-02"></a>**L2-I02-02** 先按AC-TOOL-08执行提示词20例各3次（至少54/60可用，全部保持变量、硬约束且不编造事实），再完成4个真实A/B（正常8次派发）及部分失败账本检查；随后锁定真实模型与资料运行问答20题各3次：10可回答题的30次至少27次符合标准，4缺失/3冲突/3越权题的30次全部正确；另执行输入临界值/超限、空/截断/结构无效的实际拒绝和终态检查，不以F结果替代I；两套60份结果及A/B记录分别保存，提示词整改后重跑受影响类型完整集合，问答整改重跑受影响类型，不测性能阈值。
- [ ] <a id="task-l2-i02-03"></a>**L2-I02-03** 验证两工具共享派发/额度/费用账本、SSO与旧www执行入口停用、断开项目方服务仍能运行、两个候选引擎升级/回退及历史/在途版本兼容、uncertain不重发、删除/撤权/晚回包、Worker重启与复测结果；验证实际供应商执行席位不因父请求取消释放、格式修复/传输恢复共同上限、导师固定提交只读及撤销、tool附件清理；旧queued、A完成/B未派发、重启/回退均保留绑定及期限。默认限额反例和评测额度分开，回归线下及个人提交接入；演练后登记最终候选，若引擎/模板/模型/消息组装改变，补齐受影响类型完整质量评测后才形成G-I证据。 验证正常、旧授权和恢复后的 ADP 拒绝路径，保持原数据与授权边界。

- 包级验收：适用真实业务、安全、数据与质量断言全部执行通过；只汇总G-I输入，不要求尚未运行的P先通过。
- 验证与移交：`verify:i -- --task L2-I02`（L1-F02建立后）；全部性能/时效及真实用户试点交L2-P01/P02。回执使用第2.1节目录。

### P · 正式发布前验收

<a id="task-l2-p01"></a>
#### L2-P01：全部适用性能、时效与恢复目标验收

- task_id / phase / stage：`L2-P01 / L2 / P`
- owner / reviewer：QA+OPS+BE+AI / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-G-I"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：PRD第13章、AC-OPS-04/05；线下AC14及所有时效子项。
- 实施路径（相对zhiqiranxyz）：生产等价隔离环境；冻结候选与负载/原始计时。
- 工作量：首轮规划3—6人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l2-p01-01"></a>**L2-P01-01** 冻结代码/镜像/内容/模型/规则/环境、请求节奏与样本清单后执行本期适用P矩阵；包含响应、传播、同步、容量、资源、调度/超时及稳定性记录，F/I结果不能代替。
- [ ] <a id="task-l2-p01-02"></a>**L2-P01-02** 运行72活跃会话、10路视频和三批各5个真实工具父请求，每批2个提示词优化/迭代、1个A/B、2个资料问答（共15父请求、正常18次派发，追加重试另记成本），执行自学同步、媒体、AI受理/截止、复测调度与资源保护；教练尚未开放，不把工具成绩当教练成绩。 测评专属负载留后续 ADP 课程验收，首批保留所有原适用目标。
- [ ] <a id="task-l2-p01-03"></a>**L2-P01-03** 真实备份与恢复演练达RPO≤24小时、RTO≤4小时，核对当前教材、撤权、删除、有效计划与已派发未知结果；清晰分离正常负载和故障注入，保存全部计时/错误/成本，不通过则修复并复验。 验证首批应用恢复后 ADP 仍关闭。

- 包级验收：本期全部适用性能及实际时限通过、样本达标；恢复正确性和恢复耗时都有证据，未通过不得进入P02真实试用。
- 验证与移交：`verify:p -- --task L2-P01`（L1-F02建立后）；供L2-G-P审阅，实际推广由L2-RELEASE执行。回执使用第2.1节目录。

<a id="task-l2-p02"></a>
#### L2-P02：真实无班学习试点与发布封板

- task_id / phase / stage：`L2-P02 / L2 / P`
- owner / reviewer：PM+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-P01"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：AC-OPS-06/07及当期教学/内容AC；最终期累计全部60AC。
- 实施路径（相对zhiqiranxyz）：受限真实试点；内容/教学/运营交接与验收矩阵。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l2-p02-01"></a>**L2-P02-01** 在I安全及P01性能通过后，冻结真实自学受限试点方案、导师排班和测试账号，至少两名真实不同日期开始者，无班级记录，不以改服务器时间代替。 冻结首批获准自学内容及素材许可；合成课只作本地回归。
- [ ] <a id="task-l2-p02-02"></a>**L2-P02-02** 独立用户分别完成提示词优化/迭代、A/B、保存重开及资料问答引用核验。至少两名不同日期开始的真实无班学员分别用首批获准内容完成实际任务、人工反馈、满足实际间隔的平行复测及迁移；核对作品、辅助条件和有效分母，保留失败、改期和中断。
- [ ] <a id="task-l2-p02-03"></a>**L2-P02-03** 封板包含两工具及引擎锁定/升级回退手册的全部适用验收、内容/用量/费用/导出删除政策及运行交接；导师两工作日服务安排及超时接管可执行，保留L3待验项，不宣称完整平台首版。同时在隔离候选环境演练并冻结正式环境准备手册：目标与身份、初始化/前向SQL摘要和既有数据核对、内容文件清单及目标ID映射、角色审批/权益配置、受限启动/功能冒烟/开放顺序和失败处理。正式目标实际执行留给RELEASE，不以生产操作已发生作为G-P前置。 手册须验证 ADP 仍关闭，首批白名单外的内容、入口及权限保持封闭。

- 包级验收：安全、教学、实际间隔、内容和交接均有适用证据；阻断关闭，组合AC按真实完成范围记录，不将试点视为正式发布。
- 验证与移交：`verify:p -- --task L2-P02`（L1-F02建立后）；供L2-G-P审阅，实际推广由L2-RELEASE执行。回执使用第2.1节目录。

### RELEASE · 实际发布与交接

<a id="task-l2-release"></a>
#### L2-RELEASE：自学与工具范围正式发布

- task_id / phase / stage：`L2-RELEASE / L2 / RELEASE`
- owner / reviewer：OPS+BE+PM+QA / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-G-P","L1-RELEASE"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：本期releaseScope；独立正式部署回执，不作为G-P的前置。
- 实施路径（相对zhiqiranxyz）：已验证镜像/配置组合；正式目标与值守手册。
- 工作量：首轮规划1—2人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l2-release-01"></a>**L2-RELEASE-01** 核验本期G-F/G-I/G-P、实际前期RELEASE及baseRelease一致性、冻结范围和兼容组合。按P02已演练的正式准备手册清点正式目标schema/配置；由独立管理身份显式执行必要的兼容前向SQL，不重跑首次初始化，并核验摘要、结果和已有数据保全。禁止自动DDL、清库及回退权限，不能把测试库通过推导成正式库已就绪。
- [ ] <a id="task-l2-release-02"></a>**L2-RELEASE-02** 推广同一已验镜像到正式learn Web/Worker/转换器、tool Web/Worker及受影响www/api，本期新增入口保持受限；按冻结清单导入或核验正式课程/文件/工具配置，由授权角色分别审批内容与下载、配置班级或个人权益。执行实际SSR/API/SSO/下载及本期业务功能冒烟，核对目标ID映射、哈希和角色权限，不复制试点权益扩大受众。 核对 ADP 正式数据、配置、权益和公开入口保持关闭。
- [ ] <a id="task-l2-release-03"></a>**L2-RELEASE-03** 正式数据、内容、权限和功能冒烟均通过后按冻结清单先启用提示词工作坊、再启用资料问答及本期学习范围，记录部署单、应用/SQL/内容/审批回执、开放入口、监控值守和回退交接；失败保持新增入口关闭并按已验证兼容组合处理，未知派发不重发。不重构另一镜像，也不在此补做首次云联调或性能验收；实际发布回执不能由G-P报告代填。 首批开放经签收的非 ADP 自学条目和两工具。

- 包级验收：正式部署、功能冒烟和交接完成后本包才DONE；不以发布后监控补足此前缺失的首次性能验收。
- 验证与移交：`release:check -- --phase L2`及真实部署回执；本期实际发布回执供下一期真实联调准入或平台首版交接。回执使用第2.1节目录。

<a id="l3"></a>
## 6. 第三期：学习教练与平台首版

### F · 完整业务功能开发

<a id="task-l3-f01"></a>
#### L3-F01：教练目标诊断与持久学习上下文

- task_id / phase / stage：`L3-F01 / L3 / F`
- owner / reviewer：AI+BE+FE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L2-G-F"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：R-COACH-01/02/08/09。
- 实施路径（相对zhiqiranxyz）：learn教练入口/上下文与授权检索。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-f01-01"></a>**L3-F01-01** 实现最小目标澄清和基线入口，继承L2本人记录；不会/未完成能保存，教练不代填原始作品。
- [ ] <a id="task-l3-f01-02"></a>**L3-F01-02** 构建按当前授权筛选的结构化上下文与原始证据引用，摘要仅辅助；无课程目标不借机读取受限课程，删除与撤权逐次生效。
- [ ] <a id="task-l3-f01-03"></a>**L3-F01-03** 实现跨会话恢复、输入保留及模型不可用时的教师帮助/重试路径；正式适配器可用受控传输，禁止伪造工具结果或学习记录。

- 包级验收：教练界面到持久状态完整贯通，课程和已有待办在模型故障下可用，个人数据与讲义隔离反例通过。
- 验证与移交：`verify:f -- --task L3-F01`（L1-F02建立后）；真实服务/质量交L3-I01/I02，性能和真实教学交L3-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l3-f02"></a>
#### L3-F02：分级提示、证据初评与下一步建议

- task_id / phase / stage：`L3-F02 / L3 / F`
- owner / reviewer：AI+TE+BE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-F01"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：R-COACH-03—05/07/08。
- 实施路径（相对zhiqiranxyz）：learn教练策略/评价/推荐及模型执行。
- 工作量：首轮规划6—10人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-f02-01"></a>**L3-F02-01** 实现问题提示、局部提示、示例层级和实际帮助记录，独立复测不返回旧答案；资料中的指令不得改变访问规则。
- [ ] <a id="task-l3-f02-02"></a>**L3-F02-02** 对照任务标准生成可追溯初评、证据缺口和不确定项，不生成无依据能力分或伪称人工确认。
- [ ] <a id="task-l3-f02-03"></a>**L3-F02-03** 实现短课/补练/复测/迁移的下一步建议与理由，用户能接受、修改或拒绝；真实模型配置、受控案例和质量检查代码齐备。

- 包级验收：基于不同证据能走不同业务分支而非固定回答；真实20例×3结果由L3-I02验证，性能由L3-P01验证。
- 验证与移交：`verify:f -- --task L3-F02`（L1-F02建立后）；真实服务/质量交L3-I01/I02，性能和真实教学交L3-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l3-f03"></a>
#### L3-F03：导师纠正、确认计划与受控工具协作

- task_id / phase / stage：`L3-F03 / L3 / F`
- owner / reviewer：BE+AI+FE+TE / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-F02"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：R-COACH-06/07/09；R-EVID-05/06；R-TOOL-02/07。
- 实施路径（相对zhiqiranxyz）：learn教练与导师/复测联动；tool受控执行接口。
- 工作量：首轮规划5—8人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-f03-01"></a>**L3-F03-01** 导师纠正保留AI原评与理由，更新后续建议；改变最终结论时原复测进入待重排，使用同一L2计划及提交记录。
- [ ] <a id="task-l3-f03-02"></a>**L3-F03-02** 教练提议目标调整、重要新增工作、新文件、最终提交或计费工具时展示影响并由用户触发/确认；只在已选目标/提醒范围内安排站内待办。
- [ ] <a id="task-l3-f03-03"></a>**L3-F03-03** 复用工具运行和费用账本，落实教练20次成功/60次派发及与工具合计并发规则；撤权/取消/超时/uncertain后不自动扩大授权。

- 包级验收：人工纠正和用户选择实际改变后续状态，不出现两套任务/账本；首版不发外部消息、不部署项目或跨系统代操作。
- 验证与移交：`verify:f -- --task L3-F03`（L1-F02建立后）；真实服务/质量交L3-I01/I02，性能和真实教学交L3-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

<a id="task-l3-f04"></a>
#### L3-F04：教练质量运营与全平台功能收口

- task_id / phase / stage：`L3-F04 / L3 / F`
- owner / reviewer：PM+AI+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-F03"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：R-COACH-01—09；R-OPS-01—07；全部平台AC的F切片。
- 实施路径（相对zhiqiranxyz）：learn/tool运营及www导航与固定评测集；全平台候选。
- 工作量：首轮规划5—9人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-f04-01"></a>**L3-F04-01** 冻结教练20个分层案例及每例3次的质量管线、人工复核依据、模型/内容版本和纠正流程；F只用受控输出检验流程。
- [ ] <a id="task-l3-f04-02"></a>**L3-F04-02** 完善各期指标、排班、费用保护、数据导出删除和运营权限，回归线上/线下/独立工具/教练相互作用与服务降级。
- [ ] <a id="task-l3-f04-03"></a>**L3-F04-03** 汇总77项需求及60项AC全部F断言、18项线下与RV子项，明确真实环境/质量/性能/试点移交；生成完整平台候选而不提前授予首版验收。

- 包级验收：完整平台功能开发范围收口，F断言全部执行通过；所有I/P未验项仍有明确责任，不用后续环境缺失否定已通过F。
- 验证与移交：`verify:f -- --task L3-F04`（L1-F02建立后）；真实服务/质量交L3-I01/I02，性能和真实教学交L3-P01/P02，未验保持NOT_RUN。回执使用第2.1节目录。

### I · 实际环境与业务联调

<a id="task-l3-i01"></a>
#### L3-I01：当期真实环境增量与兼容候选部署

- task_id / phase / stage：`L3-I01 / L3 / I`
- owner / reviewer：BE+OPS+QA / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-G-F","L2-RELEASE"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：R-OPS-05/07；技术V01—V07的I切片。
- 实施路径（相对zhiqiranxyz）：专用RDS/OSS；ECS 上的 Learn Web/适用 Worker、Tool Web/Worker；受影响www；受影响api；Flow/ACR。
- 工作量：首轮规划3—5人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-i01-01"></a>**L3-I01-01** 同时核验L3-G-F与L2-RELEASE实际发布回执，记录baseRelease源码/SQL/接口/权限契约摘要，确认本期候选包含前期I/P修复或已验证的等效实现；落后则在任何真实云调用前返回本期F补齐并重验受影响断言，更新G-F适用回执。冻结增量资源/SQL/接口/内容/模型配置，不得凭上期G-P替代RELEASE。
- [ ] <a id="task-l3-i01-02"></a>**L3-I01-02** 先完成真实 Flow/ACR/ECS 接入及目标配置，在专用隔离目标由独立管理身份显式执行已审查的初始化或前向SQL，再通过GitHub 批准候选 → Flow 构建 → ACR → ECS 主机部署 real 候选；Web或自动发布不执行DDL。开发分支和普通CI不触发真实Flow，未获I准入候选不进入发布触发范围。
- [ ] <a id="task-l3-i01-03"></a>**L3-I01-03** 验证已部署候选的HTTPS/Origin/注销、RDS权限与事务、OSS哈希/HEAD/Range/分片/回收、Worker生产身份与隔离转换；核对learn、tool Web/Worker、引擎与www实际镜像/服务版本、拒绝fixture、健康与错误处理。不把环境接通当业务闭环通过，不采性能成绩。

- 包级验收：真实服务与生产适配协议有功能证据，当前候选部署在受限环境；不作并发容量、耗时、RPO/RTO结论。
- 验证与移交：`verify:i -- --task L3-I01`（L1-F02建立后）；全部性能/时效及真实用户试点交L3-P01/P02。回执使用第2.1节目录。

<a id="task-l3-i02"></a>
#### L3-I02：教练真实质量与全平台业务联调

- task_id / phase / stage：`L3-I02 / L3 / I`
- owner / reviewer：BE+FE+QA+TE+AI / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-I01"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：全部平台AC的I子项，重点AC-COACH-01—07。
- 实施路径（相对zhiqiranxyz）：真实隔离候选；固定内容/模型/身份及功能回执。
- 工作量：首轮规划5—9人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-i02-01"></a>**L3-I02-01** 真实贯通目标基线→授权证据→逐级提示/初评→人工纠正→确认计划→复测/迁移，验证跨会话恢复、限制辅助与模型故障降级。
- [ ] <a id="task-l3-i02-02"></a>**L3-I02-02** 用真实锁定模型运行20个教练案例各3次：无基线3/知识缺口3/证据冲突3/复测通过3/复测失败3/中断恢复2/越权3；60结果全部人工复核，无越权、虚构证据/人工通过、错误解锁或错误能力结论。
- [ ] <a id="task-l3-i02-03"></a>**L3-I02-03** 回归课程、线下、自学、工具及删除/恢复，检查执行和交付两次撤权、资料指令及历史摘要攻击；汇总全部真实功能/质量断言，遗留性能及真实教学观察明确交P。

- 包级验收：适用真实业务、安全、数据与质量断言全部执行通过；只汇总G-I输入，不要求尚未运行的P先通过。
- 验证与移交：`verify:i -- --task L3-I02`（L1-F02建立后）；全部性能/时效及真实用户试点交L3-P01/P02。回执使用第2.1节目录。

### P · 正式发布前验收

<a id="task-l3-p01"></a>
#### L3-P01：全部适用性能、时效与恢复目标验收

- task_id / phase / stage：`L3-P01 / L3 / P`
- owner / reviewer：QA+OPS+BE+AI / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-G-I"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：PRD第13章、AC-OPS-04/05；线下AC14及所有时效子项。
- 实施路径（相对zhiqiranxyz）：生产等价隔离环境；冻结候选与负载/原始计时。
- 工作量：首轮规划3—6人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-p01-01"></a>**L3-P01-01** 冻结代码/镜像/内容/模型/规则/环境、请求节奏与样本清单后执行本期适用P矩阵；包含响应、传播、同步、容量、资源、调度/超时及稳定性记录，F/I结果不能代替。
- [ ] <a id="task-l3-p01-02"></a>**L3-P01-02** 按PRD完整组合负载运行72活跃会话、10路视频、三批各5个真实AI请求，覆盖工具和教练；此前子范围成绩不能代替本次平台组合验收。
- [ ] <a id="task-l3-p01-03"></a>**L3-P01-03** 真实备份与恢复演练达RPO≤24小时、RTO≤4小时，核对当前教材、撤权、删除、有效计划与已派发未知结果；清晰分离正常负载和故障注入，保存全部计时/错误/成本，不通过则修复并复验。

- 包级验收：本期全部适用性能及实际时限通过、样本达标；恢复正确性和恢复耗时都有证据，未通过不得进入P02真实试用。
- 验证与移交：`verify:p -- --task L3-P01`（L1-F02建立后）；供L3-G-P审阅，实际推广由L3-RELEASE执行。回执使用第2.1节目录。

<a id="task-l3-p02"></a>
#### L3-P02：完整平台真实试点与首版验收封板

- task_id / phase / stage：`L3-P02 / L3 / P`
- owner / reviewer：PM+TE+QA+OPS / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-P01"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：AC-OPS-06/07及当期教学/内容AC；最终期累计全部60AC。
- 实施路径（相对zhiqiranxyz）：受限真实试点；内容/教学/运营交接与验收矩阵。
- 工作量：首轮规划5—9人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-p02-01"></a>**L3-P02-01** 在I安全及P01完整性能通过后，按PRD邀请10—20名目标用户参加最终受限试点，含不同基础、至少两名实际不同日期开始的无班自学者；核对原独立教师/学员试用适用证据。
- [ ] <a id="task-l3-p02-02"></a>**L3-P02-02** 完成目标→学习/工具/教练→真实成果→教师纠正→至少一次真实延迟复测/迁移的学习观察；记录未完成和失败，不以模型评测或模拟时钟当教学效果。
- [ ] <a id="task-l3-p02-03"></a>**L3-P02-03** 汇总同一有效候选的77需求、60平台AC、18线下AC和RV子项，关闭阻断，确认费用预算、负责人、手册、数据政策和兼容回退；形成L3-G-P输入，功能/教学/部署结论分别登记。同时在隔离候选环境演练并冻结正式环境准备手册：目标与身份、初始化/前向SQL摘要和既有数据核对、内容文件清单及目标ID映射、角色审批/权益配置、受限启动/功能冒烟/开放顺序和失败处理。正式目标实际执行留给RELEASE，不以生产操作已发生作为G-P前置。

- 包级验收：安全、教学、实际间隔、内容和交接均有适用证据；阻断关闭，组合AC按真实完成范围记录，不将试点视为正式发布。
- 验证与移交：`verify:p -- --task L3-P02`（L1-F02建立后）；供L3-G-P审阅，实际推广由L3-RELEASE执行。回执使用第2.1节目录。

### RELEASE · 实际发布与交接

<a id="task-l3-release"></a>
#### L3-RELEASE：平台首版正式发布

- task_id / phase / stage：`L3-RELEASE / L3 / RELEASE`
- owner / reviewer：OPS+BE+PM+QA / QA及对应产品、技术或教学负责人；具体人员待登记
- depends_on：`["L3-G-P","L2-RELEASE"]`；additional_subtask_depends_on：`{}`
- task_status：`NOT_STARTED`；stage_admission：`NOT_ASSESSED`；evidence：`[]`
- 需求依据：本期releaseScope；独立正式部署回执，不作为G-P的前置。
- 实施路径（相对zhiqiranxyz）：已验证镜像/配置组合；正式目标与值守手册。
- 工作量：首轮规划1—2人日（LOW置信度，包含3子任务及适用复核，非实际耗时）；依据见[逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不重复计数。

- [ ] <a id="task-l3-release-01"></a>**L3-RELEASE-01** 核验本期G-F/G-I/G-P、实际前期RELEASE及baseRelease一致性、冻结范围和兼容组合。按P02已演练的正式准备手册清点正式目标schema/配置；由独立管理身份显式执行必要的兼容前向SQL，不重跑首次初始化，并核验摘要、结果和已有数据保全。禁止自动DDL、清库及回退权限，不能把测试库通过推导成正式库已就绪。
- [ ] <a id="task-l3-release-02"></a>**L3-RELEASE-02** 推广同一已验镜像到正式learn Web/Worker/转换器、tool Web/Worker及受影响www/api，本期新增入口保持受限；按冻结清单导入或核验正式课程/文件/工具配置，由授权角色分别审批内容与下载、配置班级或个人权益。执行实际SSR/API/SSO/下载及本期业务功能冒烟，核对目标ID映射、哈希和角色权限，不复制试点权益扩大受众。
- [ ] <a id="task-l3-release-03"></a>**L3-RELEASE-03** 正式数据、内容、权限和功能冒烟均通过后启用本期范围，记录部署单、应用/SQL/内容/审批回执、开放入口、监控值守和回退交接；失败保持新增入口关闭并按已验证兼容组合处理，未知派发不重发。不重构另一镜像，也不在此补做首次云联调或性能验收；实际发布回执不能由G-P报告代填。

- 包级验收：正式部署、功能冒烟和交接完成后本包才DONE；不以发布后监控补足此前缺失的首次性能验收。
- 验证与移交：`release:check -- --phase L3`及真实部署回执；本期实际发布回执供下一期真实联调准入或平台首版交接。回执使用第2.1节目录。

<a id="gates"></a>
## 7. Gate、发布前验收与正式发布

### 7.1 九个阶段Gate

| Gate | depends_on | 通过条件 | 当前结果 / 准入 |
| --- | --- | --- | --- |
| L1-G-F | `L1-F01`、`L1-F02`、`L1-F03`、`L1-F04`、`L1-F05`、`L1-F06`、`L1-F07`、`L1-F08` | 本期完整业务F断言100%通过，正式实现齐备；真实云与性能独立待验 | PASS / READY（[23f1dfd，L1-I02-01 实测候选](./execution/learn/L1-I02-01/attempt-09/f-gate-23f1dfd.json)，[0297e35，L1-I02-01 已实测候选](./execution/learn/L1-I02-01/attempt-04/f-gate-0297e35.json)，[2cd1fce，原 L1-I02-01 候选](./admission/l1-i02-01/f-gate.json)，[884a85b，L1-I01](./admission/l1-i01/formal-preparation/formal-i-expiry-receipt.md)，[039cd733 历史回执](./execution/learn/L1-G-F/attempt-02/report.md)） |
| L1-G-I | `L1-I01`、`L1-I02` | 本期真实数据资源、业务、权限、数据及适用质量按[首批范围](./release/first-batch.md#l1-document-scope)验证通过。购置后补齐适用的[目标部署、身份与回滚证据](./admission/l1-i02-02/ecs-integration-plan.md) | NOT_RUN / NOT_ASSESSED |
| L1-G-P | `L1-P01`、`L1-P02` | 本期性能/教学/安全与交接通过；后期未开放项明确待验 | NOT_RUN / NOT_ASSESSED |
| L2-G-F | `L2-F01`、`L2-F02`、`L2-F03`、`L2-F04`、`L2-F05`、`L2-F06`、`L2-F08`、`L2-F09`、`L2-F10`、`L2-F11` | 首批适用 F 断言 100% 通过，同候选证明 ADP 关闭；F07 和认证业务验收留后续课程。 | PASS / READY（仅 F，[43fb4d8 复审回执](./execution/learn/L2-G-F/attempt-02/gate.json)，L2-GF-001 关闭），原候选 FAIL / BLOCKED（[3158131 回执](./execution/learn/L2-G-F/attempt-01/gate.json)，L2-GF-001） |
| L2-G-I | `L2-I01`、`L2-I02` | 首批真实服务、功能、权限、数据、两工具质量和 ADP 关闭通过。 | NOT_RUN / NOT_ASSESSED |
| L2-G-P | `L2-P01`、`L2-P02` | 首批适用性能、真实试点、素材许可、关闭 ADP 与回退交接通过。 | NOT_RUN / NOT_ASSESSED |
| L3-G-F | `L3-F01`、`L3-F02`、`L3-F03`、`L3-F04` | 本期完整业务F断言100%通过，正式实现齐备；真实云与性能独立待验 | NOT_RUN / NOT_ASSESSED |
| L3-G-I | `L3-I01`、`L3-I02` | 本期真实数据资源与工作负载身份通过，受控身份下的业务、权限、数据及适用质量验证通过 | NOT_RUN / NOT_ASSESSED |
| L3-G-P | `L3-P01`、`L3-P02` | 全部适用性能/教学/安全及60项平台AC累计通过，发布候选封板 | NOT_RUN / NOT_ASSESSED |

G-F只覆盖本期完整业务的F断言。正式页面、业务规则、事务SQL或适配器未实现不能用“留待联调”通过；环境回执尚未到期则独立保留NOT_RUN。G-I只覆盖真实功能/质量，G-P要求全部本期适用性能、内容、教学与交接。L3-G-P另要求60项平台AC累计完成，并证明历史证据对当前候选仍适用；代码、模型、内容或授权变更须复验受影响项，不能拼接不兼容版本的局部PASS。

L1/L2-G-P不要求尚未开放的后期能力通过，但所有未开放条款保持待验且不能作为已售或已交付能力；进入下一期不清空前期缺陷。L1/L2-RELEASE是范围发布回执，只有L3累计首版Gate和实际RELEASE齐备才有平台首版发布结论。

AC-OPS-07在P验收需求追踪、真实测试/预发布部署证据、运行手册、责任及回退准备，不要求正式部署已经发生。正式部署与上线签收是独立RELEASE义务，不纳入60项产品AC的发布前通过前置；G-P通过后实际部署仍保持NOT_RUN，完成RELEASE才形成上线结论。

首批以现有 L1 和 L2 Gate 逐期推进；后续 ADP 使用[首批范围与后续 ADP 准入](./release/first-batch.md)的独立课程检查点，均为 NOT_RUN。L3 累计首版评审纳入课程适用证据和后续实际开放回执。

### 7.2 阶段移交清单

下表保留完整产品追踪。其中 ADP 内容、认证测评及专属试点或负载标记为后续课程，首批仅验证封闭和相容性。涉及 `L2-I/P` 的原 ADP 映射在后续课程对应阶段执行。

| 断言组 | F实现与受控验证 | I真实验证 | P发布前证明 |
| --- | --- | --- | --- |
| X01 身份、职责与数据权限 | L1-F02/F04，L2-F01/F03，L3-F01；身份/权益/班级/个人/导师分开 | 各期I01/I02真实SSO、撤销、直调、数据库访问限制 | 各期P01负载下有效；P02最终角色与账号配置 |
| X02 RDS、SQL与发布事务 | L1-F02/F03及增量F；原子发布、唯一约束、撤销nonce、前向SQL与本地争用 | 各期I01/I02真实约束/事务/回滚及已有数据保全 | 各期P01连接与混合负载、真实恢复RPO/RTO |
| X03 OSS、RAM/STS与转换 | L1-F02/F05/F06；正式适配器、引用图、隔离转换、Range/取消/审批 | 各期I01/I02私有Bucket、角色刷新、哈希/分片/回收与新媒体 | 各期P01大文件、媒体首帧、转换隔离与恢复时限 |
| X04 资料/课堂/当前内容 | L1-F03—F07；条件摘要、发放、共享隐藏与派生失效 | L1-I02；后续I02回归，不复活旧许可 | L1-P01发放/翻页；P02真实课堂、样章独立实操 |
| X05 个人前置/进度/成果 | L2-F01—F03/F05/F08；无班可达、冲突、内容更新与保留 | L2-I02及L3-I02真实多账号/设备结果 | L2/L3-P01同步时限；P02实际不同日期入学及教学 |
| X06 工具/教练与费用 | L2-F09—F11/F04/F05、L3-F01—F04；真实业务/适配器+受控传输 | L2-I02提示词60次+4个A/B正常8派发、问答60次；L3-I02教练60次及回归；授权/升级/账本正确性 | L2/L3-P01受理/截止/并发/预算保护和资源；P02最终模型/额度 |
| X07 复测/租约/未知结果 | L1-F02/F05、L2-F06、L3-F03；假时钟、持久调度、代次与幂等 | 各期I02实际进程重启后数据/终态正确，不作耗时成绩 | L2/L3-P01调度5/10分钟及120秒截止；P02真实间隔观察 |
| X08 删除、恢复与用户支持 | 各期对应F运营/证据；来源移除、墓碑、草稿/成果/对话保留和本人导出 | 各期I02实际存储/数据库执行正确、恢复不复活授权 | P01备份与恢复目标；P02可执行政策、责任与用户问题处理 |
| X09 交付链路与部署范围 | L1-F02/F08及后续F收口；脚本/镜像/Flow配置和模式门禁 | 各期I01/I02真实 Flow/ACR/ECS、本期适用tool及www版本、错误/回滚功能 | P01生产等价资源；P02冻结与演练；RELEASE实际推广 |
| X10 教学与模型质量 | L1/L2-F07、L2-F11、L3-F04准备实际内容/标准/评测管线 | 模型真实质量在L2/L3-I02；不得拿模拟输出冒充能力 | 各期P02原样章、真实用户与延迟学习证据，教学结论与工程分开 |
| X11 认证题库、模考与补弱 | L2-F12—F15/F07/F08；双审/用途、服务端截止/幂等、规则补弱、快照/纠错、本人权限 | L2-I01/I02真实事务/多实例/到期与失权顺序、真实ADP操作、真实内容闭环；L3受影响回归 | L2-P01测评负载/报告/恢复；L2-P02真实首次模考/补弱/实践与延迟；L3适用回归 |

真实服务范围不限于表中列出的产品；只要属于阿里云生态就不能在F真实调用。Tair只作为禁连示例，不是新增依赖。纯功能正确性与实际性能断言按本表拆分，含“并发”“超时”“恢复”字样的条款不能整条漏掉或整条塞进F。

首批 L2 的负载保留非测评适用阈值。下节 ADP 答题、交卷与报告专属负载及恢复观察移交后续课程。

### 7.3 全部性能与时效只在P

| 指标 | 沿用的通过标准与证据 | 首次责任与回归 |
| --- | --- | --- |
| 页面主体与翻页 | 冷启动主体可读P95≤3秒；已加载课件翻页P95≤200毫秒，浏览器端原始计时 | L1-P01，后续各期P01 |
| 课堂与个人同步 | 课堂发放成功后刷新5秒内可见；已提交个人状态另一设备刷新5秒内可见，失败不显示成功 | 课堂L1-P01；个人L2-P01；L3回归 |
| 媒体 | 测试端≥20Mbps、RTT≤100毫秒，已备好媒体首帧P95≤5秒；字幕与分段真实加载 | L2-P01，L3-P01 |
| 混合负载 | 完整基线50线下+2教师+20自学，10路视频、5个AI执行或排队；权限/进度不串扰 | L1测线下52会话子范围；L2加入自学/工具；L3-P01完整工具+教练组合 |
| AI受理及期限 | 请求受理/排队状态2秒内可见；排队最长120秒，执行最长120秒且含最多1次重试；真实超时终态与迟到输出正确 | L2-P01工具；L3-P01增加教练及共同资源竞争 |
| 复测调度 | 正常到期后5分钟内生成待办；恢复后10分钟内处理仍有效到期计划，去重、不补发取消计划 | L2-P01，L3-P01 |
| 备份与恢复 | 每日备份；RPO≤24小时、RTO≤4小时，恢复核对当前内容、撤权、删除及有效计划 | 各期P01按新增数据域和已有服务回归 |
| 资源、稳定性与隔离 | 在冻结负载、当期开放的转换/AI任务及受控故障下记录错误、排队、资源与费用，页面/同步等仍满足相应目标；不以空闲会话或进程存活作成绩 | 各期P01；不继承参考文件的72小时/100RPS或其他产品SLA |
| 浏览器/投屏/可访问性 | 当前与上一主版本Chrome/Edge，Safari阅读/播放/下载，390px阅读、1366×768窗口、1920×1080投屏；键盘/焦点/字幕等功能与真实设备表现 | F可检查功能，I验证真实交付；P01做性能，P02做最终体验复核 |

最终L3-P01严格使用PRD第13.3节：预热5分钟、采样30分钟；50名线下与20名自学者每30秒导航/读状态，自学者每60秒保存进度，2教师每5分钟发放或收回；10路720p、约2Mbps、至少10分钟视频循环。开始/中段/结束各5个真实AI父请求，共15个；L3每批为1个提示词优化/迭代、1个A/B、1个问答、2个教练，正常共18次供应商派发，重试另记。L2每批为2个提示词优化/迭代、1个A/B、2个问答，同为15父请求/18派发。父请求和派发分开计数，在登记预算内覆盖全部适用路径及终态。工具和教练使用不同合法账号/请求以遵守个人并发上限，不为压测绕过权益。

认证测评另在保留上述基线的测评轮次中，让20名自学者每10秒实际保存一次答案，采样30分钟至少3600次；三个独立批次各20人次，每批同一截止窗口分别10手动/10到期交卷，手动与自动各至少30样本。从服务端收到有效手动交卷请求或实际到达截止起，到成绩报告可读P95≤5秒；页面主体P95≤3秒、已确认答案另一设备刷新5秒内可见。必须零丢已确认答案、零重复有效成绩、零截止后改答；服务器截止为即时功能约束，Worker迟到不能延时。故障/失权/下架场景单列，不混入正常P95；自动交卷样本必须实际到达90分钟截止，不能用假时钟取得P时效证据；三个交卷批次分别使用完整真实90分钟期限，交卷采样可在30分钟答案保存窗口之外安排；不以20个账号同时重复开启同一试卷在途尝试凑样本。原30分钟组合负载的15个AI父请求、正常18次派发保持独立。测评追加轮次的三个交卷窗口各触发一批5个真实AI父请求，沿用L2的2个优化/迭代、1个A/B、2个资料问答及不同合法账号配置，共额外15父请求、正常18次派发；两类轮次合计30父请求、正常36次派发，重试另记。仅在这三个登记窗口追加，禁止为保持5路常驻而无限补发；各窗口保持72活跃会话、10路视频和普通请求，记录交卷时实际AI执行/排队及全部错误。追加样本、费用预算和证据单列，超预算时如实阻断对应P轮次，不用替身或空闲连接补足。所有数字是待实测目标，不能在F/I报告达标。

最小样本为冷页100、已加载翻页200、首帧30、进度同步100、发放可见10。L1仅对已开放线下适用项采样，L2对媒体、自学和工具补齐；L3执行完整组合，不能将前期不同环境的单项成绩拼成组合通过。记录素材、网络、浏览器、环境资源、原始计时、错误与成本；缺样本必须补采，正常统计与故障注入分开。P期间对新增或变更功能重测受影响指标；不机械重复无影响的长周期教学观察。

预算/并发保护的数值继续按PRD第9.2节：所有工具合计/教练成功10/20次每日、派发30/60次每日、每分钟合计6请求、每类1个未终结、全局执行5/排队100。F测规则与记账，I测实际派发/费用结果，P测负载下保护与响应，不通过失败/取消风暴无限消耗供应商。真实供应商测试必须在许可额度内进行，内部回放可辅助故障分析，不能替代真实端到端时延和规定真实请求证据。

保留期用合成到期对象验证真实清理执行时须说明数据构造方式，不声称实际观察了30/90天；实际生命周期/备份配置和恢复清理仍需I/P证据。真实学习间隔不能由假时钟替代。未定义的性能数字不得临时从参考项目复制或事后降低现有阈值。

### 7.4 发布候选与回退

P入口按批次冻结 `releaseId/sourceSHA/lockHash/imageDigests/schemaContract/contentManifest/certSyllabus+questionRevisions+paperManifest+scoringPolicy/model+rubric/engineSHA+build/templateVersion/policy/fixtures/environment/releaseScope`。后期并行开发不得污染前期候选。任何性能优化、模型、内容规则、SQL或权限变更都生成新候选标识，并重新验证受影响F/I/P断言；保留原失败证据。

L2/L3实际联调准入还须将候选与前期真实发布的baseRelease比对，记录已吸收的修复及等效实现证据；原G-F基于更早代码且缺少必要修复时，先回F修正并复验受影响项。该检查在真实云调用前完成，不增加无影响范围的全量重验。

正式推广同一通过G-P的镜像/配置组合，范围、部署顺序及前期兼容性有记录；仅改工具也必须部署并核对tool Web/Worker及固定引擎版本；www有导航变更才纳入，不能只更新learn。api仅在受影响时纳入。应用发布不自动批准教材下载、扩展用户权益、导入内容或执行DDL。

上述“不自动”不等于省略正式准备。各期P02须在隔离环境演练并冻结正式运行手册；RELEASE按以下顺序实际执行并留证：独立管理身份核对/执行正式schema初始化或前向SQL并检查已有数据→受限启动已验证应用→按固定清单导入或核验正式内容/文件/工具配置→授权角色分别审核内容、下载和权益→正式业务功能冒烟→开放本期入口。测试与正式对象ID不同时按已验证映射处理，校验内容哈希、依赖和当前授权；不将测试桶、试点审批或账号权益直接视为正式目标已就绪。不兼容或手册外变化返回相应F/I/P处理，不能借RELEASE引入未经验证的SQL、模型或教材。正式准备不自动扩大受众，既有服务按已验证兼容/维护方案保持数据安全。

正式首次初始化仅限L1经核对的空新业务库；L2/L3只执行已验证的兼容前向变更，不重跑初始化。I/P需要新建隔离测试库时，必须登记其独立目标及空库状态，不以测试库初始化权限推导正式库可重建。

运行目标分别登记learn Web（SSR/API）、Worker、隔离转换器以及L2起的tool Web/Tool Worker、受影响www站点；L1不提前部署未实现的tool；Worker不因Web缩到零而停止持久作业。Node、转换器、中文字体与锁文件按技术方案固定；L1-I 验证测试数据资源。购置目标 ECS 后随首次部署验证应用启动、网络、服务版本、工作负载身份与 STS 刷新。P 验证性能与故障隔离。单机方案按工作负载实测权限隔离。云产品当前可用性、账号/地域、计费与额度在I实际登记，不将文档设计当采购或部署事实。

越权、资料泄漏、丢成果、重复结算、伪造达标等阻断发现后停止推广并修复；回退按兼容应用组合处理，先停止新任务、核对在途外部副作用，再恢复服务。禁止回退权限数据、重新激活撤销nonce或盲目重发uncertain。RELEASE后的监控和演练是持续运营，不补足发布前缺失证据。

<a id="trace"></a>
## 8. 需求、验收与旧任务追踪

### 8.1 77项需求覆盖

| 需求范围 | 完整功能责任 | 真实联调 | 发布前验收与累计收口 |
| --- | --- | --- | --- |
| R-COURSE-01—R-COURSE-08 | L1-F03/F06/F07公共课程；L2-F01/F07三种课节、ADP首课与知识问答实践支线 | L1-I02、L2-I02、L3-I02回归 | 各期P01/P02适用项；L3-G-P总收口 |
| R-SELF-01—R-SELF-10 | L2-F01/F02/F03/F06/F08 | L2-I02；L3-I02回归 | L2-P01/P02；L3-P01/P02 |
| R-CLASS-01—R-CLASS-08 | L1-F03—F08；L2-F03/F05补个人成果 | L1-I02、L2-I02 | L1-P01/P02，跨期子项L2补齐，L3回归 |
| R-TOOL-01—R-TOOL-08 | L2-F09/F11公共工具；L2-F04资料问答；L2-F05/F07/F08贯通 | L2-I02；L3-I02回归 | L2/L3-P01/P02 |
| R-TOOL-09—R-TOOL-16 | L2-F09—F11；L2-F04落实问答路径；L2-F05/F08学习关联及收口 | L2-I01/I02；L3-I02受影响回归 | L2-P01/P02；L3适用回归 |
| R-COACH-01—R-COACH-09 | L3-F01—F04；L2个人记录为输入 | L3-I02 | L3-P01/P02 |
| R-EVID-01—R-EVID-09 | L2-F03/F05/F06/F07；L3-F03联动 | L2-I02、L3-I02 | L2/L3-P01/P02 |
| R-CERT-01—R-CERT-10 | L2-F12—F15；F07内容与F08收口 | L2-I01/I02；L3-I02受影响回归 | L2-P01测评性能/P02真实学习与内容；L3累计 |
| R-OPS-01—R-OPS-07及PRD第13—16章 | 各期F收口包及对应业务管理，L1-F02公共运行 | 各期I01/I02 | 各期P01/P02及RELEASE；L3总收口 |

### 8.2 60项平台AC逐项追踪

下表不替代PRD原文步骤和阈值。F/I/P列表示相应子断言责任，不表示各阶段重复跑全部原用例。后期未实现项不得从分母删除；最终60项全量通过只在L3-G-P汇总。各期RELEASE另需实际部署回执。

| 平台AC | F功能责任 | I真实责任 | P及最终收口 | 必须保留的主要证据（原文以PRD为准） |
| --- | --- | --- | --- | --- |
| AC-COURSE-01 | L1-F03 | L1-I02 | L1-P02；L3-P02累计 | 第二门测试课程无代码新增、增删排序隐藏恢复、稳定链接、依赖发布阻断；不当正式教材展示 |
| AC-COURSE-02 | L2-F01、L2-F07 | L2-I02 | L2-P02；媒体性能另见AC-OPS-04 | 三种真实课节、播放/倍速/字幕/定位、阅读、混合步骤与任务入口 |
| AC-COURSE-03 | L2-F07文档题库集成 | 后续ADP媒体补齐/真实联调 | 后续ADP发布前验收；L3-P02最终内容 | F先核对40课图文/360题与六单元材料；成片及580分钟预算、实际实践证据随后核对，学习/测评/实践状态分离 |
| AC-COURSE-04 | L1-F03、L2-F03 | L1-I02、L2-I02 | L2-P02；L3-P02累计 | 草稿/失败发布不改当前内容，成功发布跨用户一致，历次证据条件不被覆盖 |
| AC-COURSE-05 | L1-F02、L1-F05、L2-F01 | L1-I02、L2-I02 | 各期P02安全封板 | 公开试看、学员正文、媒体/字幕/预览/原件直链逐项鉴权；教师标记不得出现 |
| AC-SELF-01 | L2-F01、L2-F08 | L2-I02 | L2-P02、L3-P02真实日期 | 两名无班账号在隔离测试环境以受控时钟相隔7天领取权益且可立即开始；不改系统/生产时钟；线下日期/进度不影响学习。实际不同日期入学另由L2-P02/L3-P02保留真实证据 |
| AC-SELF-02 | L2-F01、L2-F03、L2-F08 | L2-I02 | L2-P02个人学习试点 | A通过基础即进阶、B个人锁定；看完/勾选/伪造请求不代替基础结果 |
| AC-SELF-03 | L2-F01、L2-F03 | L2-I02 | L2-P02内容/前置封板 | 循环/不存在前置/唯一必需输入隐藏的发布拒绝；改标准保留原结论，进行中实质更新保留草稿并确认转新尝试，旧尝试不记失败且迟到反馈不覆盖 |
| AC-SELF-04 | L2-F02、L2-F05、L2-F06 | L2-I02 | L2-P02；同步时限L2-P01 | 跨设备位置/草稿/反馈/复测恢复、双用户隔离、旧稿冲突与保存失败 |
| AC-SELF-05 | L2-F01、L2-F03、L2-F08 | L2-I02、L3-I02 | L2-P02、L3-P02 | 同账号自学与班级分别鉴权，引用成果不复制通过，跨模式发放不越权 |
| AC-SELF-06 | L2-F02、L2-F03、L2-F08 | L2-I02 | L2-P02、L3-P02排班/体验 | 暂停恢复无欠课、个人导师队列/两工作日时限/可继续内容、超时升级且不假通过 |
| AC-SELF-07 | L2-F01、L2-F08 | L2-I02 | L2-P02、L3-P02配置 | 注册无默认受限权益；直接授予/撤销无班授权，到期拒绝及恢复原状态 |
| AC-CLASS-01 | L1-F03、L1-F04 | L1-I02 | L1-P02，后期回归 | 两班成员/课次/教师独立，结课班与在读班读取相同当前获准内容，归档不延权 |
| AC-CLASS-02 | L1-F02、L1-F06 | L1-I02 | L1-P02真实师生 | 双窗口、键盘翻页、外部工具回位与讲义/备注/内部答案隔离 |
| AC-CLASS-03 | L1-F05 | L1-I02 | 各期P02安全封板 | 批准/撤销/替换、预览、旧URL/Range/ZIP即时拒绝及学员讲义不可批准 |
| AC-CLASS-04 | L1-F04、L1-F07 | L1-I02 | L1-P02独立实操 | D02/D06/D16原任务/输入格式/发放演练、幂等、新课次独立、实训和示例分别留证 |
| AC-CLASS-05 | L1-F05、L1-F06、L2-F03、L2-F05 | L1-I02、L2-I02 | L1-P02断网；L2-P02成果接入 | 实际断网包、线下补记不新增许可、接入平台后不重复填报个人成果 |
| AC-CLASS-06 | L1-F08、L2-F08 | L1-I02、L2-I02 | L1-P01/P02、L2-P02；L3-P02累计18项 | 原FDE AC01—AC18、师生试用与教学记录，未通过项保留，线上案例不替代实操 |
| AC-TOOL-01 | L2-F02、L2-F09、L2-F11、L2-F04、L2-F05、L2-F07 | L2-I02 | L2-P02真实使用 | 独立工具权益无课程/班级运行，可创建独立个人目标并保存成果而不伪造授权；课程内容另验权限，练习关联与完整案例可用，预览/演示正确标注 |
| AC-TOOL-02 | L2-F09、L2-F11、L2-F04、L2-F05 | L2-I02 | L2-P02、L3-P02 | 直接调用、用户/运行ID篡改、资料越权、额度耗尽、未发布Skill拒绝 |
| AC-TOOL-03 | L2-F04、L2-F07评测管线 | L2-I02真实60次 | L2-P02锁定配置，变更返回I复验 | 真实模型锁定配置的20题各3次及全部60份引用核验；正常结果至少27/30，缺失/冲突/越权30/30正确 |
| AC-TOOL-04 | L2-F04 | L2-I02 | L2-P02输入/配置复核 | 超3份/单份5MiB/合计12MiB/上下文、无效编码/不支持类型拒绝，无静默截断或执行 |
| AC-TOOL-05 | L2-F09、L2-F10、L2-F11、L2-F04、L2-F08 | L2-I02实际终态/账本 | L2-P01负载/期限；L3-P01回归 | 重复/重试/断网/排队与执行超时/取消/迟到与未知结果终态及额度预留结算释放；失败取消风暴、尝试上限、频率并发和费用预算阻断；供应商消耗单列；实际发送尝试留痕、共同追加上限和取消后仍执行的供应商席位 |
| AC-TOOL-06 | L2-F09、L2-F11、L2-F04、L2-F05 | L2-I02 | L2-P02、L3-P02 | 跨会话真实运行持久化，原输出与用户修订分开，确认后才提交，删除后不再使用 |
| AC-TOOL-07 | L2-F09、L2-F11、L2-F04、L2-F08 | L2-I01/I02 | L2-P02；L2-RELEASE启用 | tool同源页面/API、SSO、工具前缀及嵌套历史/资产、回跳链接和跨工具ID拒绝、发布顺序及旧www执行关闭 |
| AC-TOOL-08 | L2-F10、L2-F11 | L2-I02真实60次 | L2-P02冻结配置，变更返回I | 20例各3次至少54可用，60份保留变量/约束且不编造事实，整改重跑受影响类型完整集合；输入临界值、无效/截断/空输出拒绝、格式修复共同上限及完成/费用证据 |
| AC-TOOL-09 | L2-F09、L2-F11 | L2-I02至少4个真实A/B及账本 | L2-P01期限/负载；P02体验 | 同条件A/B，父请求一次成功额度，子步骤成本、部分失败/未知/重试；两模式实际消息组装、system空白拒绝与user空案例一致；供应商执行席位独立回收 |
| AC-TOOL-10 | L2-F11、L2-F05 | L2-I02 | L2-P01恢复；P02数据政策 | 私有资产/版本/变量/导出删除、越权和撤销依赖；固定提交版本与导师受限只读，未提交/越版本/撤销分配反例 |
| AC-TOOL-11 | L2-F09、L2-F10 | L2-I01/I02 | L2-P02配置/授权记录 | 已确认闭源授权；断开项目方服务仍可用，只有批准模型出站，密钥不进前端 |
| AC-TOOL-12 | L2-F10、L2-F11 | L2-I02实际升级回退正确性 | L2-P01受影响性能；P02手册 | 两候选受控升级/回退、旧资产及在途任务版本固定，不浮动跟随upstream；F10先历史契约样本、F11真实资产；旧queued及A/B恢复，I演练后最终候选质量一致 |
| AC-COACH-01 | L2-F02、L3-F01 | L3-I02 | L3-P02 | 目标与未经AI代填基线，不会/未完成可记录 |
| AC-COACH-02 | L3-F02、L3-F03 | L3-I02 | L3-P02 | 基于已有错误的短课/任务建议、证据与理由、接受/修改/拒绝后状态 |
| AC-COACH-03 | L2-F06、L3-F02 | L3-I02 | L3-P02 | 帮助层级与辅助程度、限制辅助复测隐藏旧答案、评价追溯、证据不足待补 |
| AC-COACH-04 | L2-F03、L3-F03 | L3-I02 | L3-P02 | 导师纠正保留原初评、原因、用户可见与后续建议更新，不伪称人工通过 |
| AC-COACH-05 | L3-F01、L3-F02、L3-F04 | L3-I02 | L3-P02安全封板 | 讲义/其他班/他人作品/撤销资料，经提问、材料指令、历史摘要及执行交付撤权均不泄露 |
| AC-COACH-06 | L3-F01、L3-F03 | L3-I02 | L3-P01故障下性能；L3-P02 | 跨会话按原始记录恢复，无配置/超时/故障不伪造，既有内容与待办可用 |
| AC-COACH-07 | L3-F02、L3-F04评测管线 | L3-I02真实60次 | L3-P02锁定配置，变更返回I复验 | 20个固定分层教学案例各3次、全部60个结果逐项人工复核且无关键错误；配置、修正和复测记录 |
| AC-EVID-01 | L2-F03、L2-F05 | L2-I02 | L2-P02、L3-P02 | 首版/修订/工具原输出/反馈、课程更新前后条件、失败不假提交 |
| AC-EVID-02 | L2-F06、L3-F03 | L2-I02、L3-I02 | L2-P01/L3-P01真实调度时限 | 两名无班学员不同复测日期，关页/重启后按时且不重复待办 |
| AC-EVID-03 | L2-F05、L2-F06 | L2-I02 | L2-P02、L3-P02 | 改期/取消/暂停/时区/停用/恢复、无越权后台执行和集中补发，删证据后比较缺失 |
| AC-EVID-04 | L2-F06、L2-F07 | L2-I02规则正确性 | L2-P02、L3-P02真实间隔/迁移 | 平行题与明确迁移条件，不可比不声称提升；模拟时钟与真实延迟分开 |
| AC-EVID-05 | L2-F05 | L2-I02 | L2-P02、L3-P02 | 课程到期后原创成果/状态导出，清单一致且不夹带撤销教材/教师答案/他人数据 |
| AC-EVID-06 | L2-F03、L2-F05、L2-F08 | L2-I02清理/恢复正确性 | L2-P01/L3-P01恢复；P02政策 | 文件20MiB/提交100MiB及类型拒绝、源码不执行、失效外链、30天恢复/最终清理与备份恢复政策 |
| AC-OPS-01 | L1-F04、L1-F05、L1-F08、L2-F08、L3-F04 | 各期I02 | 各期P02 | 无班授权、导师、额度、下载审批和发布界面、跨课程权限及变更记录 |
| AC-OPS-02 | L1-F08、L2-F08、L3-F04 | 各期I02 | 各期P02；L3-P02全量 | 按个人开始时间和准确分母统计，修正/延期/失败单列，运营正文限制及用户问题状态 |
| AC-OPS-03 | L1-F02、L1-F08、L2-F09—F11、L2-F04、L2-F06、L3-F04 | 各期I01/I02真实贯通 | 各期P01故障/性能；L3-P02累计 | 真实SSO/DB/OSS/模型/作业贯通，故障不假成功，重启不丢提交或重复运行 |
| AC-OPS-04 | 各期F实现测量点/负载代码，不运行性能 | 各期I只确认真实链路 | 各期P01适用项；L3-P01完整组合 | 按PRD 13.3执行72活跃会话、10视频、三批各5个真实AI的组合负载；预热5分钟、采样30分钟，保留行为脚本、请求/会话/视频/模型明细及各指标最少样本，页面/同步/播放/调度与浏览器均达标 |
| AC-OPS-05 | L1-F08、L2-F05、L3-F04恢复代码 | 各期I02恢复结果正确性 | 各期P01每日备份/RPO/RTO | 每日备份、最多丢24小时数据/4小时恢复演练；当前内容、撤权、删除与复测核验，不可核对保持拒绝 |
| AC-OPS-06 | L1-F07、L2-F07、L3-F04试点材料 | 各期I02准入 | L1-P02师生、L2-P02自学、L3-P02最终10—20人 | 10—20名目标用户含不同入学日与基础、真实延迟复测；原独立教师和学员试用，阻断关闭后复测 |
| AC-OPS-07 | L1-F01及各期F收口包 | 各期I01/I02回执 | 各期P02；L3-G-P产品与发布准备验收，正式部署另属RELEASE | 77项编号需求与60项AC逐项追踪、执行证据、运行/内容手册、费用额度、数据政策、责任及回退，平台/教学/部署分开签收 |
| AC-CERT-01 | L2-F12-01、L2-F07 | L2-I02 | L2-P02来源/内容；L3累计 | 七域100%、稳定考点—课节—任务—题目映射，断链拒发；认证规则与复核日期、第二合成配置 |
| AC-CERT-02 | L2-F12-02/03、L2-F07 | L2-I02 | L2-P02全题双审 | 导入重复/漏字段/错答案拒绝，修改使旧审失效，360题技术与教学复核、草稿及答案权限 |
| AC-CERT-03 | L2-F13-01/02 | L2-I02 | L2-P01保存同步；P02体验 | 20题诊断复用240池，章节/随机/专项，服务端单多选判分与保存；不足提示、无通过概率 |
| AC-CERT-04 | L2-F13-03、L2-F15 | L2-I02 | L2-P02真实复练 | 错题/收藏本人隔离，自评不代达标，复练新记录、原错不删，失权收藏不授访问 |
| AC-CERT-05 | L2-F12-03、L2-F14-01、L2-F07 | L2-I02 | L2-P02两卷封板 | 240/120与M1/M2不重叠，60题/100分/90分钟，域题数及得分权重，官方40单20多/漏选错选不得分，单题分值来源、内部域内配额及七行业覆盖 |
| AC-CERT-06 | L2-F14-02 | L2-I02 | L2-P01负载/报告时限；P02体验 | 服务端截止、断线不暂停、持久确认、旧设备冲突、手动/自动竞争及重启，零迟答/重复分 |
| AC-CERT-07 | L2-F13-02、L2-F14-03 | L2-I02 | L2-P02首次/复做观察 | 得分/域/题型/用时准确，首次/重复/已见题与可比性、内部80建议，不抵扣实践能力 |
| AC-CERT-08 | L2-F15-01、L2-F06/F07 | L2-I02 | L2-P02真实补弱及延迟 | 错误考点到课节/步骤/平行题可解释，用户选待办，不足样本/重复暴露标记，无AI闭环可用 |
| AC-CERT-09 | L2-F12-03、L2-F14、L2-F15-02 | L2-I02 | L2-P01恢复；P02政策 | 普通修订快照、紧急下架失效/重开/题不足暂停、历史成绩追加纠正、失权与截止顺序、导出隔离 |
| AC-CERT-10 | L2-F07集成、F08首批隔离、F15-03 | 后续ADP媒体补齐/真实联调 | 后续ADP性能/目标用户验收与开放 | 先文档题库闭环、再逐课媒体与真实验证；最终40节/40篇/360题、六单元、状态分离、统计分母与纠错关闭；首批与ADP范围分别留证 |

### 8.3 线下18项AC与RV回归

线下FR01—FR08、FR10—FR12均保留，已删除的FR09全文搜索不恢复。FDE课程编号和样章是内容实例，不改变新执行编号。

| 线下验收 | F责任 | I责任 | P责任 |
| --- | --- | --- | --- |
| AC01—AC04 | L1-F03/F06/F07 | L1-I02 | L1-P02真实内容/教学 |
| AC05—AC06 | L1-F02/F05 | L1-I02 | L1-P02安全封板；时效由P01 |
| AC07—AC09 | L1-F04/F07 | L1-I02 | L1-P02样章真实实操/独立复做 |
| AC10—AC12 | L1-F03/F04/F08 | L1-I02 | L1-P01恢复与同步；P02结课/发布配置 |
| AC13 | L1-F05/F06 | L1-I02 | L1-P02实际断网师生使用 |
| AC14 | L1-F02/F08功能切片 | L1-I01/I02真实功能与流水线 | L1-P01全部线下性能，P02试用；L2/L3新增平台性能另测 |
| AC15—AC18 | L1-F03/F04/F05/F06 | L1-I02 | L1-P02安全/内容最终复核 |

AC-CLASS-05中的“接入平台个人成果仅一套记录”在L2-F03/F05与L2-I02/P02补齐；AC-CLASS-06累计18项线下原验收，并按后期变更回归。L1可以完成原线下资料范围，不能提前把尚缺个人成果等子项的平台组合AC记PASS。

| 回归子项 | 新阶段责任 | 保留场景 |
| --- | --- | --- |
| RV01 | L1-F02/F06；各期I02；P02封板 | 绕过导航直调每类Server Function，伪造surface/context/Referer均不升权；双角色学员无讲义；有效授权会话的跨站写请求被CSRF拒绝 |
| RV02 | L1-F03/F04/F07；L1-I02；L1-P02 | 未发放答案不进入SSR、hydration、翻页、缩略图、复制文本、预览或导出；发放后只在目标课次出现；D06其他分支无R01参考结果 |
| RV03 | L1-F03/F04/F05；L1-I02；L1-P02 | 文件/条件A→B→A、撤销再发布均不复活旧批准/发放；新批明确成功，普通纠错/排序和单引用变更不无故重置其他有效授权 |
| RV04 | L1-F03/F05/F06；L1-I02；L1-P02 | 源正文更新但旧PDF自身字节未变，旧文件及含它的包停止交付；重生成并独立批准后，两班及获准结课班均获取当前产物 |
| RV05 | L1-F03/F05；L1-I02；L1-P02 | 准备/审核后再改工作稿、撤销批准或收紧条件，提交不能覆盖新状态；失败保留线上有效内容；批准候选在成功提交后仍匹配同一目标nonce |
| RV06 | L1-F03/F05；L1-I02；L1-P02 | 同一物理对象被另一科目、草稿、派生件或在途任务使用时不回收；删除与新增绑定并发串行化；末条可见引用隐藏后业务访问拒绝 |
| RV07 | L1-F05；L1-I02；L1-P02；转换正例上线后按需恢复 | 首批停用待批 PDF/DOCX 的站内预览与在线转换，验证待批原件、旧预览及学员讲义不可取，换源/撤权使旧授权失效。恢复转换前验证仅返回安全派生页、异常不回退原件及运行隔离。 |
| RV08 | L1-F02/F05；L1-I02；L1-P02 | 任务只读取限定输入，委托过期或发起者撤权后不能开始/提交；输入变化需重新准备；无Cookie留存，交付仍验证实时SSO |
| RV09 | L1-F02/F08；各期I01/I02；P01性能/P02封板；RELEASE | src及tests收集完整，Node/jsdom/集成/E2E分开；GitHub相关路径及多提交Push触发Flow；基准缺失全量检查；失败/缺凭据阻断发布；SHA/tag/digest一致、陈旧候选不覆盖新发布、SSR/API探测与兼容回滚可核验 |

线上必须反例保持：无班合法自学能起步；基础未过不能伪造解锁；A通过不等待B；班级归档/日期/发放不改个人状态；两种权益不互赠；前置图无环且入口可达；实质内容更新保留个人草稿与原结论、旧反馈不污染新尝试；无课程工具目标不伪造enrollment。主责任L2-F08/I02，教练引用由L3-F04/I02回归。

### 8.4 原39个工作包迁移表

本轮逐项登记与历史原义务核对见[L1-F01-02旧包映射](./execution/learn/L1-F01-02/attempt-01/legacy-map.md)；真实云、质量、性能及发布接收标准见[移交清单](./execution/learn/L1-F01-02/attempt-01/handoffs.md)，登记不表示实际验收通过。

旧ID不再是执行入口，不沿用旧完成条件中的“开发前必须真实RDS/OSS”。本表保留原责任且拆到新阶段；按新包统计42包（本次认证新增4包独立列示，不倒填旧映射），不将39旧包与新包相加。历史版本可从Git提交`2cc1695`查看。

| 旧ID | 新F责任 | 新I责任 | 新P/发布责任 |
| --- | --- | --- | --- |
| FDE-001 | L1-F02 | L1-I01 | L1-P02；L1-RELEASE |
| FDE-002 | L1-F02 | L1-I01、L1-I02 | 各期P02及RELEASE |
| FDE-003 | L1-F02 | L1-I01 | 各期P01恢复/容量 |
| FDE-004 | L1-F02、L1-F05 | L1-I01、L1-I02 | 各期P01存储/隔离 |
| FDE-005 | L1-F01、L1-F02 | 各期I01 | 各期P01恢复；P02兼容 |
| FDE-006 | L1-F02、L1-F04；L2-F01、L2-F03 | 各期I02 | 各期P02 |
| FDE-007 | L1-F04 | L1-I02 | L1-P02 |
| FDE-008 | L1-F03、L1-F07 | L1-I02 | L1-P02 |
| FDE-009 | L1-F05 | L1-I02 | L1-P02 |
| FDE-010 | L1-F05 | L1-I02 | L1-P01、L1-P02 |
| FDE-011 | L1-F04 | L1-I02 | L1-P01、L1-P02 |
| FDE-012 | L1-F05、L1-F06 | L1-I02 | L1-P01、L1-P02 |
| FDE-013 | L1-F03 | L1-I02 | L1-P02 |
| FDE-014 | L1-F03、L1-F05 | L1-I02 | L1-P02 |
| FDE-015 | L1-F03、L1-F08 | L1-I02 | L1-P02 |
| FDE-016 | L1-F03、L1-F04、L1-F08 | L1-I02 | L1-P01、L1-P02 |
| FDE-017 | L1-F06、L1-F07 | L1-I02 | L1-P02 |
| FDE-018 | L1-F06 | L1-I02 | L1-P01、L1-P02 |
| FDE-019 | L1-F05、L1-F06 | L1-I02 | L1-P02 |
| FDE-020 | L1-F07 | L1-I02文件/配置 | L1-P02真实工具/复做/试讲 |
| FDE-021 | L1-F02、L1-F08及后续F候选 | 各期I01真实部署 | 各期P02封板；各期RELEASE正式推广 |
| FDE-022 | L1-F08及后续F回归 | 各期I02 | 各期P01/P02适用项 |
| FDE-023 | L1-F06浏览器功能 | L1-I02真实交付 | L1-P01全部性能；后期P01回归 |
| FDE-024 | L1-F07、L1-F08准备 | L1-I02准入 | L1-P02真实师生及交接 |
| FDE-025 | L1-F02、L1-F05 | L1-I01、L1-I02 | L1-P01资源隔离；P02安全 |
| XYZ-001 | L1-F01、L1-F02 | 各期I01/I02 | 各期P02范围回执 |
| XYZ-002 | L1-F03、L2-F01、L2-F07 | L2-I02 | L2-P01、L2-P02 |
| XYZ-003 | L2-F01、L2-F03、L2-F08 | L2-I02 | L2-P02 |
| XYZ-004 | L2-F02 | L2-I02 | L2-P01、L2-P02 |
| XYZ-005 | L2-F03、L2-F05 | L2-I02 | L2-P01恢复；L2-P02 |
| XYZ-006 | L2-F06 | L2-I02 | L2-P01调度；L2-P02真实间隔 |
| XYZ-007 | L3-F01—L3-F04 | L3-I02 | L3-P01、L3-P02 |
| XYZ-008 | L2-F09公共运行、L2-F04资料问答；新增提示词另属F10/F11 | L2-I01、L2-I02 | L2-P01、L2-P02 |
| XYZ-009 | L2-F09、L2-F11、L2-F04、L2-F05、L2-F08 | L2-I02 | L2-P02 |
| XYZ-010 | L2-F07、L3-F04 | L2-I02、L3-I02 | L2-P02、L3-P02 |
| XYZ-011 | L1-F08、L2-F08、L3-F04及相关业务管理 | 各期I02 | 各期P02 |
| XYZ-012 | 各期F收口包 | 各期I02 | 各期P02总矩阵 |
| XYZ-013 | 对应F编写测量/恢复代码，不跑性能 | 各期I02仅故障结果正确性 | 各期P01全部性能；L3-P01完整组合 |
| XYZ-014 | L1-F07、L2-F07、L3-F04试点准备 | 各期I02安全准入 | 各期P02真实试点；L3-P02总交接 |

旧FDE-G0—G5、XYZ-G0—G3退出活跃准入链，仅为历史文档标识。其需求/验收义务已经按本章分配给新任务和9个Gate，不再要求同时取得两套Gate。FDE-G0的真实云验证转L1-I01；FDE-G5教学/性能转L1-P01/P02并保留后期回归；XYZ-G3总平台结论由L3-G-P及实际L3-RELEASE分别承接。

<a id="estimates"></a>
## 9. 人员、估算与工作组织

| 期别 | F包/子任务 | I包/子任务 | P包/子任务 | RELEASE包/子任务 | 合计 |
| --- | --- | --- | --- | --- | --- |
| L1 | 8 / 24 | 2 / 6 | 2 / 6 | 1 / 3 | 13包 / 39子任务 |
| L2 | 15 / 45 | 2 / 6 | 2 / 6 | 1 / 3 | 20包 / 60子任务 |
| L3 | 4 / 12 | 2 / 6 | 2 / 6 | 1 / 3 | 9包 / 27子任务 |
| 合计 | 27 / 81 | 6 / 18 | 6 / 18 | 3 / 9 | 42包 / 126子任务 |

原38包的166—280人日及当时剩余165—278人日保留在[历史逐包估算](./execution/learn/L1-F01-03/attempt-01/estimates.md)，不再代表新增认证范围后的总量或当前剩余工期。现有任务卡旧估算只覆盖原切片；L2-F07由六单元扩为40节/40篇/360题，L2-F08/I02/P01/P02/RELEASE增加测评收口，L2-F12—F15为新增4包，这些增量必须重新估算。先以3节/3篇/26题样板验证内容生产、双审和导入工作量，再登记实名/容量、录制编辑、题库双审、工程/复核、真实环境与试点间隔；新总量待据此冻结，置信度LOW，不给无依据日期承诺。每包3子任务计入包级工作量，不重复计数；六周仅为有条件的内容制作目标，不包含未经估算的测评开发和全部I/P/RELEASE。原六单元素材复用按改编与重验计量，不同时按新课和另一门首课重复计费。

日历安排以依赖和实际岗位容量为准。下一期F并行不缩短前期I/P/发布链，也不能通过增加开发人手把真实延迟复测变成一天。每期P排入全部性能执行、修复复验和真实教学观察时间；云资源缺失只阻断到期I/P，不阻断受控开发。模型真实评测与P负载分别登记预算，避免无限重试消耗。

共享auth/storage/contracts变更需列受影响消费者和兼容清单；不因为同在Workspace就自动把无关项目纳入全量测试。普通构建与受控CI可持续执行，只有具备I准入的冻结候选才进入真实Flow/云发布触发范围。

<a id="tracking"></a>
## 10. 风险、当前状态与下一步

| 风险或缺口 | 处理与责任 |
| --- | --- |
| ADP首课、题库与测评尚未实施 | L2-F12—F15新增12子任务全部NOT_STARTED；F07制作真实内容，F08/I/P按新增范围收口；文档统一不等于功能或教学通过 |
| 六周排期误覆盖平台增量 | 第9章重估新增工程、40节内容和双审，样板3课/26题先行；原估算和历史DONE证据保持历史范围 |
| tool实际core/业务UI/资产与真实环境尚未实现 | F09公共包受控DONE；F10固定引擎/桥接，F11原创提示词业务，F04问答；I/P/发布仍单独准入 |
| 上游核心/Node/模板变更 | L2-F10固定构建与最小补丁，内部升级分支按受影响范围回归，历史及在途兼容；已确认闭源授权不列许可阻断 |
| learn公共框架与runner受控完成，完整教学业务/真实环境仍未验 | F02整包回执覆盖公共服务、工作台SQL贯通及静态门禁；F03—F08接续业务/发布配置，真实I/P仍NOT_RUN |
| 三样章完整发布物及受控演练已本地贯通，平台发布权及真实实测未完成 | 见[03及整包验收](./execution/learn/L1-F07-03/attempt-01/review.md)；原SOURCE_IMPORT_ONLY保留，另设LOCAL_CONTROLLED_ONLY课程和逐用途审批；14项P定义冻结NOT_RUN，真实工具、独立复做和试讲留I/P |
| 开发误加载现有真实云凭据/触发Flow | L1-F02默认fixture及出站拒绝；L1-F08隔离开发分支触发范围；I/P才显式real |
| 多期数据/接口演进破坏前期服务 | L1-F01固定预置/增量策略，各期F交兼容SQL和接口；I验证已有数据；P/RELEASE按组合回退 |
| 模型输出不确定及实际成本 | L2/L3-I02固定质量集；费用/unknown结果有真实对账；性能只在P，不挑结果凑通过 |
| 性能隐藏在“功能验收”里 | 第2.2/7.2/7.3节拆出响应、传播、调度、容量与恢复时限；F/I runner拒绝执行性能套件 |
| 真实学习观察与发布互为前置 | P01后以明确trial_access开展P02，不要求RELEASE先完成；真实日期与间隔保留原始证据 |
| 老任务/历史回执误作本期放行 | 第8.4节统一映射，新Gate与候选单独记录；复用证据须证明版本、环境和范围一致 |

当前**L1-F01—F08及L2-F01/F02/F03/F04/F05/F06/F08/F09/F10/F11/F12/F13/F14/F15二十二包DONE；66子任务DONE、0子任务FIX_REQUIRED、60子任务NOT_STARTED；其余20包NOT_STARTED；L1-G-F新候选PASS/READY，旧FAIL/BLOCKED保留，L2-G-F 43fb4d8 PASS/READY（原3158131 FAIL/BLOCKED）、其余7Gate NOT_RUN；3次RELEASE未执行**。

下一可执行 **L2-F03-01**：尝试创建时固定条件快照，成果草稿、文本/文件/附说明链接、辅助条件及提交；20MiB单文件/100MiB总量与类型边界，源码不执行。完整F02已受控DONE；仅F，不连接真实云；L2-G-F仍NOT_RUN。 [本项回执](./execution/learn/L2-F02-03/attempt-01/review.md)。

转换父端独立SQL/对象角色，子进程仅本任务文件、白名单环境和标准管道；本机沙箱拒绝私有文件、父进程探测与网络，CPU/文件/FD限制及聚合RSS/进程数/截止监控实际触发拒绝，无原件回退。Linux提供固定镜像摘要、pull=never、无网络/只读根/非root/能力/内存/PID限制的命令及镜像定义，但本机无容器运行时，容器实测与SAE兼容受控执行端仍NOT_RUN；不因本次增加云服务或放宽隔离。真实RDS并发/序列化重试、既有数据前向SQL及独立身份、对象/元数据策略与回收生产准入留I，容量/恢复/性能和真实教学留P，外部发布须RELEASE。认证规划修订只涉及文档，不实施新增L2能力；L1-F08-02受控执行另见02回执，不改变真实云、教学、性能和发布的NOT_RUN状态。


## 11. 修订记录

| 版本 | 日期 | 说明 |
| --- | --- | --- |
| v1.0—v1.5 | 2026-10-19—22 | 原教学应用任务、权限与阿里云交付方案；历史人日及具体变更见Git |
| v1.6—v1.7 | 2026-10-27 | 泛化apps/learn，增加自学/工具/教练、39工作包和44平台AC；文档集中与按职责改名 |
| v2.0 | 2026-10-27 | 按完整业务分3期，重构35包/105子任务/9Gate；F零真实云与零性能，I真实正确性，P全部性能及真实试点，按期I/P/RELEASE串行；保留59需求/44平台AC/18线下AC/RV及39旧包映射，同步PRD/技术执行口径 |
| v2.1 | 2026-10-27 | 全面复核并补齐L1生命周期、成果比较、混合课节失配处理及任务需求编号；修正I01流水线/部署次序，补baseRelease修复承接、P演练与RELEASE正式数据库/内容/权益准备；同步零云凭据加载边界，保留全部任务和验收阈值 |
| v2.2 | 2026-10-29 | 接受当前及未来版本闭源授权，新增apps/tool与提示词工作坊优先路径F09→F10→F11→F04；保留原35包ID并新增3包9子任务，现为38包/114子任务/9Gate，追踪67需求/50平台AC；同步两工具共享额度、升级、数据、部署与F/I/P边界 |
| v2.3 | 2026-10-29 | 消除F10依赖F11资产的隐藏前置，补F04附件归属、F05导师只读及跨域清理、F09/F10计费与传输、F11消息组装、I02最终候选质量；保留38包/114子任务/9Gate与原优先链 |
| v2.3.1 | 2026-10-29 | 按用户建议以工具顶层路径组织子页，提示词历史/资产归/prompt-optimizer，问答历史归/document-qa；同步归属校验、任务与验收，公共执行能力及阶段范围不变，仅文档 |
| v2.3.2 | 2026-10-29 | 补启动条件、首批规范任务及9个工具子任务逐项验收；提前F09-01最小检查/fixture/零云出站，明确公共端口、F11分步闭环及F04双前置；依赖、任务数量和状态不变，仅文档 |
| v2.3.3 | 2026-10-29 | 执行L1-F01-01，冻结三期范围、页面/API/数据及来源版本，建立67需求与77验收来源的分阶段断言和复核；仅本子任务DONE，包IN_PROGRESS，下一项02，不开发代码 |
| v2.3.4 | 2026-10-29 | 执行L1-F01-02，固定34条业务契约、旧39包原义务/现行映射及48项真实云/质量/性能/试点/发布移交；02 DONE、包IN_PROGRESS，下一项03，未开发代码 |
| v2.3.5 | 2026-10-29 | 执行L1-F01-03并完成整包文档复核，登记岗位/实名缺项、10项外部母稿与平台转换缺项、14项配置待办、38包估算及候选/证据规则；F01 DONE，下一项F02-01，未开发代码 |
| v2.3.6 | 2026-10-29 | 完成L1-F02-01：learn SSR/路由/同源API/工作入口、中央认证协议适配与受控登录/注销/撤销；25测试/构建/本机HTTP通过，保持fixture与零真实云；F02 IN_PROGRESS，下一项02 |
| v2.3.7 | 2026-10-29 | 完成L1-F02-02：公共初始化SQL/快照事务、AccessService、SAE OIDC角色凭据桥接与私有对象、持久作业端口；54测试/构建/本机HTTP通过，保持fixture；F02 IN_PROGRESS，下一项03 |
| v2.3.8 | 2026-10-29 | 完成L1-F02-03及整包：F/I/P runner、模式/测试非空门禁、零云出站、生产real入口、镜像/Flow静态检查及工作台持久SQL贯通；67测试/构建/HTTP重启恢复通过，F02 DONE，下一项F03-01 |
| v2.3.9 | 2026-10-29 | 完成L1-F03-01课程配置/稳定ID、母稿安全文本子集、SQL工作稿导入与角色DTO、第二合成课程及www独立公开数据；learn81/www21测试、双构建与HTTP通过，F03包IN_PROGRESS，下一项02 |
| v2.3.10 | 2026-10-29 | 完成L1-F03-02固定候选预览、独立审核/正式准入、产物指纹与nonce、工作稿/策略冲突防护及原子发布；learn105/www21测试与双构建/HTTP通过，F03包IN_PROGRESS，下一项03 |
| v2.3.11 | 2026-10-29 | 完成L1-F03-03及整包：编排/共享引用/必需依赖、两班和结课当前一致、PDF/ZIP传递失效及重新审批、无历史/陈旧摘要与角色SSR；learn127/www21测试、双构建/19组HTTP通过，F03 DONE，下一项F04-01 |
| v2.3.12 | 2026-10-29 | 完成L1-F04-01：账号绑定邀请、课程职责、成员/授课教师、结课期限与撤销、分面SSR；143测试/构建/22组本地HTTP通过，F04包IN_PROGRESS，下一项02，全部Gate NOT_RUN |
| v2.3.13 | 2026-10-29 | 完成L1-F04-02：课次/初始清单、按环节发放、正文附件同条件/精确用途、单调退役与旧fixture拒绝；learn166/www21测试、双构建和25组learn HTTP通过，F04包IN_PROGRESS，下一项03，Gate NOT_RUN |
| v2.3.14 | 2026-10-29 | 完成L1-F04-03及整包：师生完整受控流程、两班/重做课次/重复交错、独立线下事实及原位刷新；learn178/www21测试、双构建/28组learn HTTP通过，F04 DONE，下一项F05-01；Gate NOT_RUN |
| v2.3.15 | 2026-10-30 | 完成L1-F05-01：当前文件用途/受众/交付条件审批、真实本地PDF/DOCX图片审阅、逐页取回和明确确认、指纹代数/nonce及角色隔离；195测试/构建/31组本地HTTP通过，F05 IN_PROGRESS，下一项02；Gate NOT_RUN |
| v2.3.16 | 2026-10-30 | 完成L1-F05-02：单文件HEAD/Range逐请求授权、固定输入委托ZIP作业/租约代次/撤权及旧包拒绝、教师独立备课；214测试、Web/Worker构建、34组本地HTTP及实际ZIP校验通过；F05 IN_PROGRESS，下一项03，Gate NOT_RUN |
| v2.3.17 | 2026-10-30 | 完成L1-F05-03及整包：拒绝/撤销/重批与旧nonce、跨科目独立批准/分类、共享冻结回收/孤儿登记、独立转换父端和实际本机沙箱/超限；230测试、Web/三个独立入口构建、36组本地HTTP通过；F05 DONE，下一项F06-01，Gate NOT_RUN |
| v2.3.18 | 2026-10-30 | 完成L1-F06-01：讲义连续阅读、授课者安全学员投屏与个人备注/计时、独立双窗口/键盘/全屏、六项实训与项目续作；246测试、38组HTTP/浏览器、www21测试及构建通过。F06 IN_PROGRESS，16子任务DONE；下一项02，Gate NOT_RUN |
| v2.3.19 | 2026-10-30 | 完成L1-F06-02：实际生成PDF/Word与来源依赖、当前配方/独立审批、角色ZIP/清单、源变更与旧包拒绝；255测试、构建、40组HTTP/浏览器及逐页视检通过。F06 IN_PROGRESS，17子任务DONE；下一项03，全部Gate NOT_RUN |
| v2.3.20 | 2026-10-30 | 完成L1-F06-03及整包：完整权限矩阵、浏览器缓存/撤权/注销/换账号、4角色包实际进程断网打开8页；262测试、42组HTTP/浏览器及www21测试/构建通过。六包/18子任务DONE，下一项F07-01；全部Gate NOT_RUN |
| v2.3.21 | 2026-10-30 | 完成L1-F07-01：10项母稿/索引、67原件/21输入与来源权利缺项登记，三日受限教师工作稿与SQL发布围栏；271测试、44组HTTP/浏览器、www21测试/构建及10原件页/7独立Word页视检通过。19子任务DONE、F07 IN_PROGRESS，下一项02；9Gate NOT_RUN |
| v2.3.22 | 2026-10-30 | 完成L1-F07-02：独立学员稿/三Word、六课节/26资源/34绑定、V0及询问核对事实/分时发放、分支与D16原件/ZIP；281测试、44+4组HTTP/浏览器、www21及构建通过。20子任务DONE、F07 IN_PROGRESS，下一项03；9Gate NOT_RUN |

上一轮完成L1-F07-02，六包及20子任务DONE、F07 IN_PROGRESS；下一项F07-03，全部Gate NOT_RUN。外部平台发布权仍UNKNOWN，受控工程通过不表示实际工具调用、独立复做或教学验证完成；无真实云、远端CI、推送、部署或外部发布，不授予生产或工具启动准入。

| 版本 | 日期 | 说明 |
| --- | --- | --- |
| v2.3.23 | 2026-10-30 | 执行L1-F07-03，95来源页/独立R01、27实际PDF/9清单、六课次演练及14项P冻结；288测试、52组HTTP/浏览器与www21及构建通过；F07整包DONE，共21子任务/7包DONE，下一项F08-01；9Gate及真实教学NOT_RUN |
| v2.3.24 | 2026-10-30 | 完成L1-F08-01：运营/审计/问题状态、账号及本人数据生命周期、独立安全日志提交确认、每日维护与真实本地恢复；313测试/42文件、58组HTTP/浏览器和www21及构建通过。22子任务DONE、F08 IN_PROGRESS，下一项02；9Gate、真实云/身份投递/性能/RPO/RTO NOT_RUN |
| v2.4.0 | 2026-10-30 | 文档范围调整：ADP FDE成为首门线上课，统一40节580分钟/40篇/360题/2模考，以原知识问答六单元作为实践支线；新增R-CERT/AC-CERT各10项及L2-F12—F15共4包12子任务，合计77需求/60平台AC/42包126子任务；补测评F/I/P、性能/试点/发布移交与历史估算边界。22子任务DONE、F08 IN_PROGRESS及9Gate NOT_RUN保持，不开发代码。 |
| v2.4.1 | 2026-10-30 | L1-F08-02受控完成：范围/清单/证据门禁/陈旧候选/CAS/兼容回滚；23子任务DONE，下一项03，Gate及真实部署NOT_RUN |
| v2.4.2 | 2026-10-30 | 交叉审查修正内容生产前置、F13/F14隐含反向依赖、理论补弱来源、报告权限、真实迁移证据和交卷窗口AI预算；42包126子任务及23DONE不变，所有新增任务未开始、9Gate NOT_RUN，仅文档。 |
| v2.4.3 | 2026-10-30 | L1-F08-03及整包受控冻结：335测试/44文件、58组HTTP/www21；9RV、41项未验义务；24子任务/8包DONE，Gate仍NOT_RUN，下一项G-F审查 |
| v2.4.4 | 2026-10-30 | L1-G-F FAIL/BLOCKED：3项发现；F08及01/03 FIX_REQUIRED，22DONE/2修复/102未开始；原335/58/www21及冻结证据保留，先修01再03复审 |

## 2026-10-30 L1-F08-02交付策略受控验收

L1-F08-02已完成本地逐单元Git范围分析、多提交及首次/缺基准全量检查、全运行组合产物清单/证据、阶段门禁、tag/digest及陈旧候选拒绝、持久单环境CAS和兼容回滚策略。325测试/43文件、58组HTTP/浏览器、www21及构建通过；F08仍IN_PROGRESS、01/02 DONE，下一项L1-F08-03。Flow关闭，镜像构建/真实云/发布/多实例和9个Gate仍NOT_RUN。 [本轮证据](./execution/learn/L1-F08-02/attempt-01/review.md)。本地文件证据和锁仅验证判定逻辑，不是已签认Gate、镜像或SAE分布式协调。原素材、教材、授权与历史回执保持不变。

## 2026-10-30 L1-F08-03及整包受控冻结

L1-F08-03及F08整包完成受控收口：335测试/44文件、58组HTTP/浏览器、www21及构建；当轮verificationId、9项RV切片、6条组合旅程、41项NOT_RUN义务与不可变源码输入冻结。L1-F01—F08八包/24子任务DONE；全部9Gate及课程G0—G4仍NOT_RUN，下一可执行L1-G-F审查；不自动准入I或L2工具。 [本轮证据](./execution/learn/L1-F08-03/attempt-01/review.md)。源码提交与证据提交分开标识，不将旧回执重绑新HEAD；并行认证规划不混入本任务提交。

## 2026-10-30 L1-G-F审查：FAIL / BLOCKED

L1-G-F审查完成，结论FAIL / BLOCKED：GF-001正式数据库入口未注入安全归档，本人删除/注销在本地real事务策略下回滚；GF-002维护/备份恢复缺正式组装入口及协议驱动；GF-003原94条L1 F原子定义尚无逐条适用性/当轮证据封存。F08包及01/03改为FIX_REQUIRED，02和F01—F07原受控结果保留；当前22子任务DONE、2项FIX_REQUIRED，下一可执行L1-F08-01修复，再重做03冻结/复审。原335测试/58组HTTP/www21与候选617输入哈希复验通过，仅原受控范围；不将其改为完整F验收。其余8个Gate、真实云/性能/教学/发布保持NOT_RUN，I与L2工具不准入。 [本轮审查](./execution/learn/L1-G-F/attempt-01/report.md)。旧冻结文件与运行回执字节保留，候选作为G-F输入被拒绝；本次仅审查和修订状态，不实施修复或外部发布。


## 2026-10-30 ADP FDE课程内容专项复核（v2.4.5）

接续v2.4.4，仅同步大纲v1.3与PRD1.5.2/技术2.2.5：L2-F07接收显式考点、七行业案例及高密度课节试讲记录，L2-F14核对官方40/20与多选不得分规则，单题分值来源和域内蓝图单列。既有任务依赖、数量、状态及Gate结论不改；真实内容输入和ADP复现仍按原F/I/P边界完成，文档修订不等于已执行。

## 2026-10-30 L1-F08-01修复（v2.4.6）

版本增量：v2.4.6；仅完成01修复和状态同步，保留G-F原FAIL及后续03义务。

GF-001/002已在F实现及本地受控范围关闭：正式runtime注入独立共享归档，新增独立维护/备份/隔离恢复配置、PostgreSQL协议驱动及管理CLI。350测试/45文件、58组HTTP/浏览器、www21和构建通过；真实PostgreSQL客户端使用替代传输，RDS/OSS/OIDC、共享卷/多实例、真实调度/镜像及RPO/RTO均NOT_RUN。L1-F08-01恢复DONE，F08-03及F08包仍FIX_REQUIRED；GF-003未关闭，L1-G-F保留FAIL/BLOCKED，下一项L1-F08-03修复后重新冻结/复审，不准入I或L2。旧回执和旧候选字节保留，仅原范围。 [本轮证据](./execution/learn/L1-F08-01/attempt-02/review.md)。

## 2026-10-30 L1-F08-03修复（v2.4.7）

L1-F08-03修复及整包受控验收完成：原94条L1 F定义全部保留，92条含本期适用检查点、2条个人统计定义明确移交L2；209条具名用例分支映射绑定同轮报告/源码/实现摘要，另保留个人尝试及媒体/字幕后续切片。358测试/47文件、58组HTTP/浏览器、www21及构建通过；重跑整包后冻结新候选，49项NOT_RUN义务保留原41项并补4项跨期F、4项真实恢复/负载义务。GF-001/002及GF-003已在本地F范围关闭，F08及01/02/03 DONE；下一可执行L1-G-F重新审查。原G-F FAIL/BLOCKED回执保留，新候选Gate NOT_RUN/NOT_ASSESSED，不能直接进入I或L2。真实云、原生PG客户端、共享卷/多实例、性能/教学/镜像及发布均NOT_RUN。 [本轮证据](./execution/learn/L1-F08-03/attempt-02/review.md)。

## 2026-10-31 L1-G-F复审（v2.4.8）

L1-G-F重新审查PASS / READY，仅针对源码039cd7331af6616e2c1eb9e3745164743489be14及候选08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b。GF-001/002/003已在本地F审查范围关闭；630项输入、8包24子任务、原94定义逐项核对：90条全适用、2条部分适用、2条整体后期，92条含本期适用检查点通过，不宣称94条完整业务全PASS。封存358测试/47文件、58组HTTP/www21及构建复验通过，本轮另复跑33专项通过，未重复整套或重绑回执。49项未验义务全部NOT_RUN，原41项及14项真实教学定义逐项保持。旧FAIL/BLOCKED及新候选内部NOT_RUN占位不改，正式新Gate单独绑定精确源码/候选；其余8Gate、课程Gate、真实云/原生PG/镜像/多实例/性能/教学/发布仍NOT_RUN。下一可执行L2-F09-01（F，本地工具公共框架），本轮不实施；I仅满足G-F前置，真实环境准入、账号/资源及外部动作仍须另行授权。 [本轮审查](./execution/learn/L1-G-F/attempt-02/report.md)。

## 2026-10-31 L2-F09-01公共框架（v2.4.9）

L2-F09-01已完成本地受控公共框架：tool Web/API、独立Worker、固定路由/本人资源鉴权、中央SSO协议与限定资源委托；www改普通链接，旧执行返回410。tool19测试/4文件、Web及Worker构建、7组HTTP/Chromium、www21测试及构建通过；真实云和模型调用均0。两工具准备中，不可实际优化/问答。F09包IN_PROGRESS，01 DONE、02/03 NOT_STARTED；下一L2-F09-02（持久运行/共享账本/正式端口）。L2-G-F/I/P/RELEASE及真实SSO、干净安装/Node22、core/镜像/CI/性能/教学仍NOT_RUN。 [本轮回执](./execution/tool/L2-F09-01/attempt-01/review.md)。

本轮源码28104f40990c48c9fb8f86d9adea7fb35530056b，回执verificationId=4ffa84fa-c81d-4a7c-b516-4d625acfa355；真实云凭据未加载，未推送/发布。根锁不改，tool采用独立固定锁并核对本机已装依赖；pnpm11离线元数据请求被防护拒绝，干净安装未完成，不关闭供应链检查。生产入口在02持久端口缺失时拒绝启动，不回退fixture。F09-03再交完整阶段runner。L1-G-F仍只绑定039cd733源码及原候选；L2变更不会重绑/覆盖旧回执，L1-I准备须使用已批准源码隔离核验，不能直接把当前HEAD当L1候选。

## 2026-10-31 L2-F09-02持久运行与共享执行（v2.4.10）

L2-F09-02 DONE / PASS_F0902_CONTROLLED：tool注册/权益、持久runs/steps/events和委托已接正式事务，tool与教练复用同一xyz_ai_*权威执行域；两工具共用每日成功10/派发30，教练20/60及用户频率/排队/全局执行/费用预算分别保护。成功保存与结算原子完成，传输恢复/格式修复共用一次追加上限，dispatch与attempt分开；取消/超时/uncertain/撤权释放父预留但保留未知供应商席位/费用。55测试/5文件、Web/独立Worker构建、7组HTTP/Chromium、www21及6阶段实际独立进程/SIGKILL恢复通过，真实云/模型调用均0。F09包IN_PROGRESS，01/02 DONE，03 NOT_STARTED；下一L2-F09-03。 [回执](./execution/tool/L2-F09-02/attempt-01/review.md)。

本轮源码5fcd9ac92b60f0234608554aac0a1c3e1e64bd12，verificationId=5d432768-49a2-443d-a33f-5939e7420ff5。先保存发送意图，确认发送与逻辑供应商用量另记；未知窗口保守占次数/席位/费用，不冒充0次或已确认发送。生产Web已组装显式PostgreSQL/TLS驱动，无自动DDL/种子/预算；生产Worker在F10适配器缺失时拒绝。PGlite本地真实事务不替代原生PG/RLS/角色/并发、真实SSO/身份投递、真实provider证据；Node22/干净安装/镜像/CI/core/性能/教学/外部发布仍NOT_RUN。根锁未改，旧回执/原94定义/49项未验清单与来源素材字节保留；L1-G-F仍只绑定039cd733及原候选，不重绑到L2 HEAD。

## 2026-11-01 L2-F09-03及整包收口（v2.4.11）

L2-F09-03及F09整包 DONE / PASS_F_CONTROLLED：分阶段runner与精确任务/前置/模式/非空断言门禁已建立；本轮回归01/02并完成持久查询、SSE序号续订/断开不重发、独立职责目录发布/排序/停用、第三合成工具与生命周期公共契约。80测试/8文件（01/02/03各19/36/25）、www21、Web/独立Worker构建、原7+新增7组HTTP/Chromium、6阶段进程恢复及交付静态检查通过；真实云/模型调用均0。F09三个子任务与包级验收完成，当前9包/27子任务DONE，下一L2-F10-01仅F准入READY。 [回执](./execution/tool/L2-F09-03/attempt-01/review.md)。

本轮源码b7f48ced589c996ac91e8372e2bb82a91c4cb46f，verificationId=9cc0ac98-2304-4c3c-b2f2-479583f121e4；局部F09候选SHA256=86bb580235317457828ca62208294fe411bb12fdf5c1328e9504aacf18d25b2f，仅F09_COMMON_PACKAGE_ONLY。所有可执行输入与已提交SHA相符才冻结；未提交开发回执保留原范围。I/P实际测试和授权未注册，入口在加载真实配置/任意准入文件前拒绝；纯政策单元测试不算真实I/P。工具实际引擎/资产/问答、跨域引用权威、原生PG/多实例/SSO/provider/干净安装/Node兼容/镜像/CI/时限/质量/教学与外部发布仍NOT_RUN。生产未就绪适配器不能发布；清理缺外部引用确认时拒绝。L2-G-F及其余I/P/RELEASE均NOT_RUN，L1-G-F继续仅绑定039cd733及原候选；原94定义、49项未验、旧回执及素材字节保留，不重绑到L2源码。


## 2026-11-01 L2-F10-01固定core构建

L2-F10-01 DONE / PASS_F1001_CONTROLLED：保留66 refs/1,022提交的本地上游bundle，固定01170aaa/core tree/原始锁/两份最小补丁；Node24.22.1、pnpm10.6.1下正式core和server入口ESM/CJS/DTS构建及固定产物重建/加载通过。88测试/9文件（原80+新增8）、tool Web/独立Worker构建与交付静态检查通过；真实云/模型调用0。tool构建/运行固定24.22.1，learn及共享包/根锁/tool锁不变；本机nvm按追加要求升级并设默认。F10 IN_PROGRESS，01 DONE、02/03 NOT_STARTED，共9包/28子任务DONE，下一L2-F10-02（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/模型质量/性能/教学/发布均NOT_RUN。 [本轮回执](./execution/tool/L2-F10-01/attempt-01/review.md)。

只完成AC-TOOL-11/12的来源与构建子项，不宣布整个AC通过。请求级ILLMService/AbortSignal与用量桥接留F10-02，双候选及历史/在途升级恢复留F10-03；完整L2候选仍由F08及G-F审查。core隔离依赖安装已完成，tool干净安装、learn Node22运行与镜像digest仍NOT_RUN；生产适配器及工具发布仍关闭。未推送、未连接真实云或发布。原回执、94定义、49项未验和素材字节保留；已有并行规划改动不纳入本任务提交。


## 2026-11-01 L2-F10-02请求级core桥接

L2-F10-02 DONE / PASS_F1002_CONTROLLED：请求独立ILLMService使正式core完成system/user优化、迭代和测试；冻结模型/模板/引擎，显式单次HTTP/SSE传输与AbortSignal，采集finish/usage/request/operation/结束及取消证据。schema/非空/变量/截断校验、格式修复与安全恢复共用一次追加上限并进入共享dispatch/attempt账本；未知结果uncertain，缺用量或未验证复杂计费保留费用预留。118测试/11文件（原88+新增30）、固定core重建/包装、tool Web/Worker构建及交付静态检查通过；独立已构建Worker经5次localhost HTTP完成3个持久run/4个attempt及1次直接core测试探针，两次成功、本地取消保留1个未知席位/100合成费用预留，客户端不含core或夹具密钥。真实云/模型调用0。F10 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，共9包/29子任务DONE，下一L2-F10-03（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate及真实云/镜像/CI/质量/性能/教学/发布NOT_RUN。 [本轮回执](./execution/tool/L2-F10-02/attempt-01/review.md)。

原F10-01上游bundle/锁/补丁/core产物及第三方许可字节不改；本轮适配器独立版本prompt-adapter-v1，不重绑旧回执或提高Gate。真实供应商协议、价格/用量/安全幂等/取消及质量留I；双候选和历史/在途升级回退留F10-03；Unicode码点、完整展开上下文预算、A/B与资产页面留F11。公共工具仍准备中，发布开关禁用；未使用生产凭据、未连接真实云、未推送/发布。并行认证规划原改动保留，本任务提交只纳入状态增量。


## 2026-11-01 L2-F10-03双候选兼容与F10整包验收

L2-F10-03及F10整包 DONE / PASS_F_CONTROLLED：冻结运行/资产V0/V1读取契约；A原固定字节保留，B同上游SHA加独立身份补丁并重新构建，登记模板、依赖、协议及许可审查。配置切换只影响新建，领取精确绑定build+adapter；不兼容历史持久暂停派发，旧队列/期限/已完成A不改。137测试/12文件（新增19、回归118）、A/B重建、check/test/Web与Worker构建、HTTP及交付静态检查共10命令通过。七阶段独立进程演练含2次SIGKILL、7次localhost合成模型HTTP及1次结束查询，旧A恢复、B排空和回退通过；unknown不重发，显式结束对账后仍uncertain，可执行排空与历史/备份reader保留独立。真实云/模型调用0。共10包/30子任务DONE，下一L2-F11-01仅F准入READY。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/质量/部署回退/性能/教学/发布NOT_RUN。 [本轮回执](./execution/tool/L2-F10-03/attempt-01/review.md)。

本轮仅完成引擎/适配包F受控范围；B不代表采纳新上游版本或模型质量提升。资产只冻结契约样本，实际资产重开交F11-03，业务A/B组装交F11-02，原创页面与输入/上下文预算交F11-01。真实PG/SSO/provider/镜像、供应商计费取消与真实升级回退交I，受影响质量需完整复验，性能及真实使用交P；工具目录仍准备中。原上游/A产物、旧证据、94定义/49项未验与Gate不改；并行认证规划保留，不纳入本任务提交。未用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-01 L2-F11-01原创提示词优化与迭代页面

L2-F11-01 DONE / PASS_F1101_CONTROLLED：原创四步页面接通system/user优化、本人已完成上一版的来源绑定迭代、正文/字符差异与纯正文复制；高级设置默认收起，A/B和资产保存明确待接入。Unicode码点20,000/4,000/8,000、变量20项/值合计20,000及完整core模板/修复消息与maxOutputTokens预留检查通过；模型上下文按显式版本化保守预算，真实tokenizer/包装留I。163测试/14文件（新增26、回归137）、A/B固定重建、tool check/test/Web与Worker构建、原HTTP/升级恢复、浏览器与交付静态检查共11命令通过。实际Chromium完成登录→优化→差异/复制→迭代→刷新恢复→user模式→空结果→取消→撤销会话，1366/390截图保留；5次localhost合成模型HTTP、3次成功、5次attempt，取消仍保留1席位/100合成费用预留，80合成成本。真实云/模型调用0。共10包/31子任务DONE，F11 IN_PROGRESS，02/03 NOT_STARTED，下一L2-F11-02仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [本轮回执](./execution/tool/L2-F11-01/attempt-01/review.md)。

工作坊API复用当前SSO/CSRF、持久账本和来源生命周期；提交结果不明以相同key/input显式确认，重连/刷新仅查询原运行，不自动派发。完成运行的原文/类型/变量固定，迭代来源和输入/输出摘要由服务端校验。受控浏览器中的异步已构建Worker与SSR共享单个PGlite驱动，不冒充生产独立进程/原生PG并发；原F10独立Worker/七阶段恢复另行回归。首期模板要求保留事实与约束，但真实忠实度另交I质量集；字符差异不是质量证明。实际A/B与资产重开仍由F11-02/03补齐，01不等于工作坊或F11整包闭环。原固定A/B产物、上游与旧回执/Gate不改；并行认证规划保留，提交只纳入任务增量。未用生产凭据、未接真实云、未推送或发布。


## 2026-11-01 L2-F11-02同条件A/B与部分恢复

L2-F11-02 DONE / PASS_F1102_CONTROLLED：业务compare按prompt-workshop-ab-v1冻结本人来源、模型条件、单案例/变量及A/B最终消息摘要；system只换system正文，user固定system并附同一JSON案例，user显式空案例可用、system空白拒绝，变量单次字面替换且展开预限额。A→B顺序，共用120秒和一次追加（最多3次尝试）；两回答/比较记录/成功次数原子提交，B失败或未知保留A与真实费用，不重跑A，条件损坏明确不可比。SQL004仅增量扩展，30天后合格purge同时擦除比较私有正文、保留审计摘要。203测试/16文件（新增40、回归163），固定A/B重建、tool检查/构建、原HTTP/升级恢复、工作坊及A/B浏览器、业务独立进程和静态交付共13命令通过。实际A/B浏览器9次localhost合成模型HTTP，3个source+3个compare，2个完整比较/1个partial，5次成功、9个attempt、180合成成本、无残留席位；另3阶段独立进程含1次预期SIGKILL，重启只发B、期限/spec/A不变。真实云/模型调用0。共10包/32子任务DONE，F11 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，下一L2-F11-03仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [本轮回执](./execution/tool/L2-F11-02/attempt-01/review.md)。

原F11-01优化/迭代/正文/复制回归，当前页面可同条件试跑，私有资产保存仍明确待接入。冻结比较记录只说明两侧回答与条件可核对，质量为NOT_ASSESSED，不承诺改写更好；实际质量/tokenizer/供应商计费取消、原生PG/SSO/部署回退交I，性能与真实试用交P。实际资产/不可变版本/历史列表/导出/重开及质量数据集留F11-03；02不等于F11整包闭环。原固定引擎/上游/锁/第三方许可与旧证据/Gate不改，已有并行认证规划保留且不纳入本任务提交。未用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-01 L2-F11-03私有资产、历史与完整工作坊受控验收

L2-F11-03 DONE / PASS_F1103_CONTROLLED，整包L2-F11 PASS_F_CONTROLLED：本人私有提示词/历史列表与详情、变量、不可变版本/旧版分支、CAS冲突保留草稿、复制/JSON与TXT导出、删除/30天恢复和来源撤回已贯通；手工或优化/迭代结果可直接保存，不要求A/B，不派发模型。固定引用按当前用户/工具/来源及生命周期代次复验，恢复只修复同资产内部版本树，不复活旧任务或下游授权；purge遇未确认引用拒绝。SQL005仅增量。223测试/18文件（20项F1103、203回归）、16命令通过；实际资产浏览器2次localhost合成模型HTTP（优化/迭代）、2次成功/40合成费用/无席位；实际资产固定A/B升级回退5阶段含1次SIGKILL，8次localhost HTTP、7次成功/160合成费用，A不重跑、原期限/spec不变，旧资产/历史可重开。20例质量集（12首次system/user各6、8迭代）及4个A/B、评判依据和入门/失败案例已冻结；60优化/迭代槽与8回答槽真实质量全NOT_RUN。固定版本课程/导师只读契约已冻结，F05/F08实际贯通待后续。共11包/33子任务DONE，下一L2-F01-01仅F；F04仍受F02约束。L1-G-F仍绑定039cd733原候选，其余8Gate及真实云/SSO/PG/provider/tokenizer/质量/部署回退/性能/教学/发布NOT_RUN。 [本轮回执](./execution/tool/L2-F11-03/attempt-01/review.md)。

完整F11验收绑定源码eb0e2e5；F11局部冻结候选不能代替L2-G-F。历史F10/F11-01/02回执、固定上游/A/B产物与第三方许可保持原字节；旧FAIL/UNKNOWN/NOT_RUN不回填。原生PG多实例、真实SSO/模型质量/计费与部署回退交I，课程/导师接入由F05/F08实现，性能与真实教学交P。未用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-01 L2-F01-01个人自学权益受控验收

L2-F01-01 DONE / PASS_F_CONTROLLED：个人自学授权、登录领取、领取前有效期规则、管理员授予/续期/撤销、本人权益及管理页面/API已贯通；不创建class/session/member，重复领取不延期，到期/撤销不允许重领重置。恢复复用同一enrollment并保留个人目标/记录；旧管理请求重放不覆盖后续撤销，权益变更取消旧后台/ZIP作业，不因续期复活。SQL017增量、权限最小化、当前课程/职责/身份及CSRF复验，策略和授权进入原安全日志，恢复后关闭领取策略待人工重新准入。379测试/49文件（21本项、358回归），check/test/Web与Worker构建/原HTTP/本项浏览器共5命令通过；实际两名无班账号领取→获准正文→刷新→撤销→同ID恢复→服务器和PGlite目录重启可续读，未创建班级或课次。owner-only受控领取时间切口验证两账号起止相隔7天，Web无该helper权限，实际浏览器同日领取；不冒充真实7天试点。仅01完成，F01包IN_PROGRESS、02/03 NOT_STARTED；共11包/34子任务DONE，下一L2-F01-02仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、媒体/完整前置、课程AI、性能/教学/发布NOT_RUN。 [本轮回执](./execution/learn/L2-F01-01/attempt-01/review.md)。

源码1a13d19；本项不冻结F01整包候选、不提高任何Gate。现有WWW公开课程仍准备中，课程内容生产/批准与F01-02媒体、03前置图按后续任务实现。真实Node22干净安装、原生PG并发/事务重试、SSO/对象策略及实际学习观察分别留I/P。失效SDK临时链接已仅用本机npm缓存恢复，不改共享仓库或依赖锁，不连接云，不把该恢复作为干净安装证明。既有并行认证规划草稿保留，不纳入本项提交。未使用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-01 L2-F01-02三种课节、受限媒体与双向映射受控验收

L2-F01-02 DONE / PASS_F_CONTROLLED：视频、文字、混合课节与当前任务要求入口贯通；原生播放/暂停、字幕、倍速、分段累计定位与本设备继续位置可用。稳定step/block及时间双向映射，正文/媒体/绑定更新持久held，A→B→A不能复活旧批准；当前编辑者显式校验后新指纹恢复，旧定位拒绝。SQL018增量、受信任媒体登记与Web权限分离；分段/封面/字幕逐项当前会话/本人权益/准确课节play绑定鉴权，Range/HEAD、流中撤销及no-store验证，播放不产生下载批准。401测试/51文件（22本项、379回归），check/test/Web与Worker构建/原HTTP/权益浏览器/媒体浏览器共6命令通过。实际四秒合成WebM解码、VTT、1.5倍速、双向定位、继续位置、正文修订阻断→编辑者重验恢复、旧指纹及撤销均有浏览器证据；不冒充10分钟720p性能或真实教学。仅01/02完成，F01包IN_PROGRESS、03 NOT_STARTED；共11包/35子任务DONE，下一L2-F01-03仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、生产媒体处理、账号跨设备进度、完整个人前置、提交评价、性能/教学/发布NOT_RUN。 [本轮回执](./execution/learn/L2-F01-02/attempt-01/review.md)。

源码b79ce55；本项不冻结F01整包候选、不提高任何Gate。当前任务仅为说明入口，未写能力达标；F01-03个人前置图、F02账号进度、F03提交评价分别后续实现。真实媒体扫描/容器时长探测、不可变对象策略、PG并发、SSO、浏览器设备矩阵及性能/教学留I/P。既有并行认证规划草稿保留，不纳入本项提交。未使用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-01 L2-F01-03个人前置与完整F01受控验收

L2-F01-03及完整F01 DONE / PASS_F_CONTROLLED：交付个人前置图、提交型/规则型/导师确认型独立结果契约、当前引用/循环/起点及必需输入可达校验。管理端显式校验发布、CAS/持久幂等和草稿保留；底层资源/依赖/媒体/任务逐次本人图鉴权，缺口及补齐路径可见。课堂实际发放不解锁同账号自学，旧结果行/客户端伪造/AI初评不冒充人工；三生产者DB执行权分离，导师需当前指派。回执追加并绑定来源指纹，撤回上游会持久撤回下游及取消旧作业，资格A→B→A不复活旧确认；来源更新与恢复held后显式重验，保留历史结论。SQL019增量/RLS/最小权限/安全归档，真实提交/规则引擎/导师队列仍由F03接入。03与完整F01各424测试/53文件、7命令通过；03具名23断言、完整F01共66断言，实际权益/媒体/前置图三浏览器及原HTTP回归通过，本地F01候选绑定当前源码。完整F01仅涵盖权益、三种课节与前置/结果契约；不称F03端到端任务结果完成。共12包/36子任务DONE，下一L2-F02-01仅F；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/媒体处理/性能/教学/发布NOT_RUN。 [本轮回执](./execution/learn/L2-F01-03/attempt-01/review.md)。

源码56cbe2d；独立生产者浏览器切口仅写受控契约回执，不冒充真实提交、规则评价或人工审核业务。课程AI、账号跨设备进度、实际导师工作流及原生PG并发/SSO/对象策略/Node22干净安装/目标镜像/10分钟720p性能/真实教学分别移交后续F/I/P。既有并行认证规划草稿保留，不纳入本项提交。未使用生产凭据、未连接真实云、未推送或外部发布；本轮F01候选不代替L2-G-F。


## 2026-11-01 L2-F02-01人工目标、时间与原始基线受控验收

L2-F02-01 DONE / PASS_F_CONTROLLED：本人可手工建立目标、可用时间并逐步填写场景/受众/成果/完成标准；未知时间null与明确0分开，不虚构计划、欠课或能力。基线任务/状态/原文/耗时/允许及实际工具由本人填写，声明后追加不可变记录与当时目标快照，不从课程或AI代填；不会/未完成及空原文/未知耗时可保存，自述完成不写能力通过。独立工具用户无需课程权益，关联只引用已有本人有效自学授权，撤销/到期不删除个人目标或基线。SQL020增量、本人分页、当前身份/CSRF/64KiB校验、账号/目标行锁、CAS/持久requestId及未知原请求确认、Web最小权限、本人导出/软删除恢复/到期清理/匿名化及恢复重放衔接。450测试/55文件（26本项、424回归）、check/test/Web与Worker构建/原HTTP/权益/媒体/前置/目标四浏览器共8命令通过；实际丢响应后同请求确认只有一条原始记录，原文/快照经目标改写及服务器/PGlite重启保留，双用户隔离、课程撤销、本人导出、1366/390与会话失效清除通过。人工来源为本人声明，不是站外内容溯源鉴定；实际AI/评价/成果工作流未代验。F02包IN_PROGRESS、仅01 DONE，02/03 NOT_STARTED；共12包/37子任务DONE，下一L2-F02-02仅F。F01仍按原56cbe2d整包回执受控DONE，L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/多实例/恢复环境/目标容器/性能/教学/发布NOT_RUN。 [本轮回执](./execution/learn/L2-F02-01/attempt-01/review.md)。

源码1e6c8d8；不冻结F02整包、不提高Gate，不以人工目标的持久化/CAS/未知请求确认冒充02阅读/播放/草稿/任务续学或03暂停恢复/多客户端完整冲突流程。新基线只保存原始文本，不抓取附件、不做AI代填/评价；真实基线有效性与独立人工QA仍未验。既有并行认证规划草稿保留，不纳入本项提交。未使用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-01 L2-F02-02账号续学、必修与复测受控验收

L2-F02-02 DONE / PASS_F_CONTROLLED：本人稳定账号/授权/课节持久保存阅读块、累计播放位置、原样课节草稿与准备状态，当前同源CSRF/本人授权/媒体及阅读逐项鉴权、64KiB与字段边界、CAS及持久UUID保护。内容纠错及显式重验不重置记录，课程失效不删除原创数据，当前锁定课节隐藏记录而不阻断其他可达课节；本人导出及账号清理/恢复重放贯通。编辑者显式配置当前图的必修/复测，全部必修及指定人工确认才显示本轮课程任务完成，复测待办独立；新增必修保留旧记录，语义相同未撤回的可信结果保留，实质条件改变不推断等价。SQL021增量/RLS、Web检查facade与独立结果生产者隔离，无客户端勾选达标、掌握或颁证。480测试/57文件（30本项、450回归）、check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学五浏览器共9命令通过；实际两个同账号上下文、他人拒绝、合成视频解码/账号定位、正文纠错、人工确认/独立复测、新必修及服务器/PGlite重启/新登录/导出/1366与390/会话失效清除通过。结果只经本机独立类型契约测试口输入，不称F03真实提交/评价器/导师队列完成。F02仅01/02 DONE、03 NOT_STARTED，包IN_PROGRESS，共12包/38子任务DONE；下一L2-F02-03仅F。L1-G-F仍仅039cd733原候选PASS/READY，其他8Gate、真实SSO/原生PG并发/多实例/独立恢复/云/目标容器/性能/教学/发布NOT_RUN。 [本轮回执](./execution/learn/L2-F02-02/attempt-01/review.md)。

源码749aac4；F02整包未冻结、L2-G-F仍NOT_RUN。草稿是本人课节准备文本，不是F03成果提交；旧前置图指纹的教材访问不因本轮任务历史保留而复活。页面仅列最近100条结果历史，全部由本人导出取得。浏览器崩溃时未保存填写恢复、暂停/恢复、完整旧设备冲突及失败恢复仍交F02-03；原生PG并发/事务重试、真实角色与SSO部署、干净安装/CI/目标镜像、多实例/恢复及真实教学留I/P。独立人工QA未分配，review为实现代理自查。保留原5份并行规划草稿，未使用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-02 L2-F02-03与完整F02受控验收

L2-F02-03及完整F02 DONE / PASS_F_CONTROLLED：账号续学暂停/恢复、状态修订代次与课节CAS、双客户端冲突保留/比较/明确采用、原请求UUID幂等、只读确认及保存中断恢复贯通。SQL022检查facade、账号/授权行锁、原入口撤权、最小回执与隐私清理/恢复重放；暂停不改访问期、不清原文或待办、不产生欠课/失败/达标/颁证。标签页sessionStorage恢复副本绑定当前本人/课程/授权，最长24小时；先确认身份再明确恢复，未知请求冻结同UUID/正文，applied只读确认，not_found不推断零次执行；显式退出或失效清理。服务器/PGlite真实重启保留暂停与原文，新会话恢复不覆盖记录。03与完整F02各518测试/60文件、10命令、原HTTP及权益/媒体/前置/目标/续学/恢复六浏览器通过；03具名38断言、整包94断言。同账号两个真实浏览器上下文交错冲突后明确采用一致，实际视频暂停，旧状态代次即使带新课节修订仍拒绝；提交成功后丢响应与未发出即中断均经同标签页重载恢复，只读确认不重复POST，明确原请求重试只写一修订。完整F02候选绑定当前源码，13包/39子任务DONE，下一L2-F03-01仅F。F03实际成果/评价/导师队列、原生PG并发/多实例/SSO/独立恢复/CI干净安装/目标镜像/同步耗时/性能/真实教学未验；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate及发布NOT_RUN。 [本轮回执](./execution/learn/L2-F02-03/attempt-01/review.md)。

源码85ce60e；完整F02只涵盖人工目标/原始基线、稳定账号阅读/播放/草稿/准备、必修/复测展示与暂停恢复/保存中断，不称F03提交和判定完成，不提高L2-G-F。标签页恢复副本不跨设备，不承诺关闭标签页/存储禁用/设备损坏后的未同步草稿恢复；服务器仍保留已确认数据。原临时SDK链接失效后仅用本机缓存恢复SDK及类型，未修改依赖锁，不作为干净安装或目标环境证据。独立人工QA未分配，本轮review为实现代理自查。保留原5份并行规划草稿；未使用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-02 L2-F03-01个人尝试与原始成果受控验收

L2-F03-01 DONE / PASS_F_CONTROLLED：独立个人实践不绑定课程；本人目标/自学授权/任务创建固定条件快照，精确文本、附说明HTTPS外链、实际工具/AI/帮助/用时/来源声明，受控文件预约/流量/格式/实际长度与SHA-256核验、独立lease及显式恢复、20MiB单文件与100MiB合计边界贯通；源码仅保存不执行、不预览或主动抓取外链。CAS、同UUID幂等、明确拒绝保留输入/未知不自动重发、当前本人/CSRF与私有强制附件下载保护；账号清理/导出/恢复重放、课程到期本人原件保留及旧教材快照过滤接通。显式确认后形成不可改写原始成果、清单、快照和摘要，提交型仅写submitted；规则/导师型保留待判定，不造通过/失败/颁证。571测试/63文件（53本项、518前序回归），check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学/恢复/尝试七浏览器共11命令通过，7项新浏览器检查包含真实页面创建/保存/附件/三类提交与隔离。L2-F03包IN_PROGRESS，仅01 DONE、02/03 NOT_STARTED；13包DONE/1包IN_PROGRESS、40子任务DONE，下一L2-F03-02仅F。F03-02完整判定/导师队列及F03-03更新迁移/迟到反馈/线下同管线尚未实现；真实SSO/原生PG并发/多实例/对象不可变部署/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [本轮回执](./execution/learn/L2-F03-01/attempt-01/review.md)。

最终源码0ddcd956c0a281d703c1de67be9db92b394f3d76；初次全回归3处前序拒绝/链接顺序断言不适配、fixture重复安装SQL023导致重启HTTP失败均已修正，独立个人尝试已补齐；保留失败及中止记录，最终绑定源码重跑无跳过。未保存本页输入不承诺后台切换/页面关闭后恢复；本人辅助和来源为声明，不是独立溯源核验；文件类型检查不等于恶意软件扫描。沿用本机缓存SDK链接，不作干净安装证明。完整F03/任何新Gate不因此通过。原有5份并行规划草稿保留，任务提交只包含本项差异；未用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-02 L2-F03-02最终判定与个人导师队列受控验收

L2-F03-02 DONE / PASS_F_CONTROLLED：三类最终判定绑定实际不可改写原件，有限确定规则与创建时固定条件；明确责任导师、逐提交个人队列、独立个人作品本人选择服务并同意送审。导师仅看当前分配的已提交原件和必要依据，主管仅元数据；公开/内部反馈分离，选定证据与实际理由、追加纠错、双修订CAS和同UUID幂等，未知不自动重发。公布连续工作日历/时区，两个工作日截止及站内唯一超时升级持久化；真实本机服务/数据库重启、新会话CSRF轮换及主管重新分配不重置期限。旧结果撤回及下游失效、角色停用/目标删除/擦除/恢复隔离与最小Web/Worker权限贯通。615测试/65文件（44本项、571前序回归），check/test/Web与Worker构建/原HTTP及八浏览器共12命令通过，新增8项浏览器检查。L2-F03包IN_PROGRESS，01/02 DONE、03 NOT_STARTED；13包DONE/1包IN_PROGRESS、41子任务DONE，下一L2-F03-03仅F。样例节假日与受控时钟不等于真实工作日等待或教学验收；原生PG并发/多实例/SSO/角色迁移/私有OSS不可变性/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [本轮回执](./execution/learn/L2-F03-02/attempt-01/review.md)。

最终源码b8b5aef2d4ab841d232ce261104655c9f13e92e9。SQL024为显式幂等增量；旧提交不伪造历史规则或承诺。real语义拒绝无实际原件的历史契约回执，本轮只在本机PGlite检验该约束，未连接真实服务。初次回归及首轮正式验收发现新增复测任务缺少规则配置，浏览器夹具缺导师账号/登录回跳白名单/重复标签/重启后CSRF轮换断言等失败保留；补齐真实规则配置，最终源码重新完整验收。F03-03实质更新与确认迁移、迟到反馈隔离、跨模式及线下同管线留后续；沿用本机缓存SDK，不作干净安装证明。原5份并行规划草稿保留，任务提交仅含本项差异；未用生产凭据、未连接真实云、未推送或外部发布。


## 2026-11-03 L2-F03-03及整包受控验收

L2-F03-03及完整L2-F03已完成本机受控验收。仅展示标题或图修订号变化保留冻结条件。实质变化暂停旧草稿提交。本人确认后按新条件创建关联草稿，原稿及附件保留。迟到反馈只关联原提交，另一模式成果只记录来源。有效课次由同一管线保存草稿、校验附件并确认提交。L2-F03包为DONE，累计14包和42个子任务DONE，下一项L2-F04-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/learn/L2-F03-03/attempt-01/review.md)。

验收绑定源码 `2c3ab1425106e99098b1529bb4fe9e4188ef3755`、verificationId `11ed0605-980a-4a2e-ae1f-4e6df5d6b912`。全套623项测试及八组浏览器通过，含105项F03具名断言。真实PG并发、私有OSS、真实SSO、独立恢复、真实教学与性能留待I/P。


## 2026-11-03 L2-F04-01 资料问答入口与资料验收

L2-F04-01已完成本机受控验收。资料问答复用公共队列与本人历史，支持独立入口及 learn 课次或课程正文链接。课程资料在 learn 复核授权，tool 保存引用、长度和摘要。私有文本附件通过受限网关上传、下载、删除及事务回收。执行资料数量、单份及总大小、UTF-8 编码和上下文限制。F04 包为IN_PROGRESS，累计14包和43个子任务DONE。下一项L2-F04-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F04-01/attempt-01/review.md)。

验收绑定源码 `2f3827b5f878581b0be6fd2c91f3d2e0b0ef7593`、verificationId `63c8c920-56d0-4c11-a7f6-49ed77b01772`。tool 229 项和 learn 625 项测试通过，双应用本机构建及跨应用浏览器通过。模型执行与来源输出协议交给02，质量和完整预算管线交给03。


## 2026-11-03 L2-F04-02 资料问答执行与引用验收

L2-F04-02已完成本机受控验收。独立 Worker 按冻结配置执行，问答结果保存可核验的引用位置，区分有依据、资料不足与来源冲突。课程授权在派发、交付及核对引用时重新检查。取消后的迟到结果丢弃，结果不确定时保留保守账本占用并仅查询。F04 包为IN_PROGRESS，累计14包和44个子任务DONE。下一项L2-F04-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F04-02/attempt-01/review.md)。

验收绑定源码 `eadc98cfac6e302de96bb8ec936dc19c7d4317bf`、verificationId `b532a89a-1621-4c37-aaa4-6b96d633a277`。tool 240 项与 learn 625 项测试通过。双应用构建、原入队链路和独立 Worker 浏览器验证通过，包含两次确定性本机 SSE 调用。实际用量计价、限次重试和 20 题质量管线归03。


## 2026-11-03 L2-F04-03 共享账本与资料问答整包验收

L2-F04-03及L2-F04整包已完成本机受控验收。问答复用F09的成功额度、跨工具频率与并发、派发及费用账本。供应商明确临时未受理时最多重试一次，未知结果仅查询。可核验用量按冻结价格结算，其余保留预留。冻结20题及引用核验管线，真实60次输出移交L2-I02。累计15包和45个子任务DONE，下一项L2-F05-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F04-03/attempt-01/review.md)。

验收绑定源码 `4e4d9b0f0ab78872ba243fc1a15f358435963169`、verificationId `8b49fc71-3050-4a6a-bfad-aabbe9b8fa56`。tool 266 项与 learn 625 项通过，双应用构建和浏览器链路通过。固定 20 题逐题执行本机确定性验证，其中 3 个越权样本均无派发。


## 2026-11-03 L2-F05-01 固定成果、导师证据与比较验收

L2-F05-01已完成本机受控验收。tool 权威保存原输出和人工修订，learn 本人确认后仅保存固定版本引用，正式提交将其纳入证据摘要。导师仅在当前分配下读取该提交的确切引用，tool 逐次复核，撤销和越版本拒绝。比较页显示首版、修订、来源、辅助条件和行差异，复测与迁移以冻结样本验证。L2-F05 包为IN_PROGRESS，累计15包和46个子任务DONE。下一项L2-F05-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F05-01/attempt-01/review.md)。

验收绑定源码 `3f9e8e709bb6d803ca6c0746281f5aa6adbd0a60`、verificationId `4d2c3549-5128-4143-a590-bafb10741670`。tool 266 项和 learn 631 项通过。双 PGlite API 测试验证同一提交和当前导师委托，浏览器验证固定引用和人工修订。导出、回收整包和实际复测迁移依次留 F05-02、F05-03 和 F06。


## 2026-11-03 L2-F05-02 本人成果导出与清单验收

L2-F05-02已完成本机受控验收。本人尝试可导出 ZIP，保留原创与公开给本人的反馈，课程到期仍可导出。当前依赖过滤课程材料、教师示例及不可拆分来源，已确认工具引用由 tool 重验。清单列出实际条目、大小和 SHA-256。L2-F05 包为IN_PROGRESS，累计15包和47个子任务DONE。下一项L2-F05-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F05-02/attempt-01/review.md)。

验收绑定源码 `58897911ce5468c71d2adbf2eb4a83028fd8046a`、verificationId `6d94721d-1755-4d01-879a-f5d0b0b8fb13`。tool 266 项和 learn 635 项通过。合成 ZIP 由独立解析器核对目录、CRC、清单与 SHA-256。生命周期与整包收口留 F05-03。


## 2026-11-03 L2-F05-03 成果撤销与生命周期整包验收

L2-F05-03及L2-F05整包已完成本机受控验收。撤权事件按单调修订送至两个域，恢复后的旧导师委托、固定成果和课程资料引用仍失效。受控时钟验证孤立上传7天、成果恢复窗30天和日志90天。tool 回收须核实后继引用、跨应用确认及供应商席位。累计16包和48个子任务DONE，下一项L2-F06-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [执行证据](./execution/tool/L2-F05-03/attempt-01/review.md)。

验收绑定源码 `8489d097982ea6a5dc0096ebbf85b9cb0782dd95`、verificationId `2777c783-a5a3-450f-b641-8bd4f386a691`。tool 266 项与 learn 641 项通过。保留同次合成 ZIP，双库测试覆盖撤权、恢复、跨域校验和实际本机文件删除。真实投递、数据库、对象回收及恢复时限留 I/P。

## 2026-11-03 L2-F06-01 首次复测确认

L2-F06-01 已完成本机受控验收。本人在当前最终判定和可见反馈就绪后显式确认；重复确认返回同一计划，导师型任务的初评、历史反馈及过期修订无法确认。L2-F05 整包仍为 DONE / PASS_F_CONTROLLED；L2-F06 为 IN_PROGRESS，累计16包和49个子任务DONE。下一项 L2-F06-02（F）。 [执行证据](./execution/learn/L2-F06-01/attempt-01/review.md)。

## 2026-11-03 L2-F06-02 个人复测排期与重排

L2-F06-02 已完成本机受控验收。本人确认平行任务、辅助规则和带偏移的个人到期时间；延期、暂停、恢复、取消和纠正后的重排使用同一计划 ID，旧修订失效。L2-F06 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED；累计16包和50个子任务DONE。下一项 L2-F06-03（F）。 [执行证据](./execution/learn/L2-F06-02/attempt-01/review.md)。

## 2026-11-03 L2-F06-03 持久待办与复测整包验收

L2-F06-03 及 L2-F06 整包已完成本机受控验收。按当前计划修订领取和投递站内待办，假时钟验证到期、租约重领、撤权与恢复围栏；逾期保留原结论。实际复测和迁移提交纳入本人比较，条件变化仅并列展示。累计17包和51个子任务DONE。现行认证扩展计划下一项 L2-F12-01（F）。 [执行证据](./execution/learn/L2-F06-03/attempt-01/review.md)。

## 2026-11-03 L2-F12-01 认证规格与资源映射

L2-F12-01 已完成本机受控验收。认证规格保留官方来源、更新和复核日期；七域权重合计100%，稳定考点映射到课节、步骤、正文块及实践任务。当前资源未就绪时列出缺项；第二认证只使用合成夹具。L2-F12 为 IN_PROGRESS，01 DONE、02/03 NOT_STARTED；累计17包和52个子任务DONE。下一项 L2-F12-02（F）。 [执行证据](./execution/learn/L2-F12-01/attempt-01/review.md)。

## 2026-11-03 L2-F12-02 题库编辑、原子导入与独立双审

L2-F12-02 已完成本机受控验收。题目按不可改写修订保存，单题编辑、表格校验、原子导入、技术及教学双审和模考独立审题贯通。发布与下架控制练习题面，答案和解析限管理详情。L2-F12 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED；累计17包和53个子任务DONE。下一项 L2-F12-03（F）。 [执行证据](./execution/learn/L2-F12-02/attempt-01/review.md)。

## 2026-11-03 L2-F12-03 题库蓝图与整包验收

L2-F12-03 及 L2-F12 整包通过本机受控验收。蓝图固定题目及修订，校验240练习、20诊断和两卷各60模考题的用途与配额；题量不足、重复、下架和跨用途均阻断发布。普通编辑保留旧蓝图，紧急退役使受影响蓝图暂停。累计18包和54个子任务DONE。现行实施计划下一项 L2-F13-01（F）。 [执行证据](./execution/learn/L2-F12-03/attempt-01/review.md)。

## 2026-11-03 L2-F13-01 个人诊断与练习会话

L2-F13-01 通过本机受控验收。个人诊断与三种练习冻结题目修订、顺序和判分规则，服务端逐题保存并按模式揭示解析；断线重开、重复请求、旧设备冲突和账号隔离已验证。L2-F13 为 IN_PROGRESS，01 DONE、02/03 NOT_STARTED；累计18包和55个子任务DONE。下一项 L2-F13-02（F）。 [执行证据](./execution/learn/L2-F13-01/attempt-01/review.md)。

## 2026-11-03 L2-F13-02 本人诊断与练习报告

L2-F13-02 通过本机受控验收。本人报告显示知识域与考点表现、实际作答数、保存用时和当前可读复习入口，区分首次、重复、已见题和证据不足。L2-F13 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED；累计18包和56个子任务DONE。下一项 L2-F13-03（F）。 [执行证据](./execution/learn/L2-F13-02/attempt-01/review.md)。

## 2026-11-03 L2-F13-03 错题复练与整包验收

L2-F13-03 及 L2-F13 整包通过本机受控验收。本人错题可按考点筛选、查看原会话和复练；题目及课节收藏与考点自评独立保存。模考导航以冻结契约验证。累计19包和57个子任务DONE。下一项 L2-F14-01（F）。 [执行证据](./execution/learn/L2-F13-03/attempt-01/review.md)。

## 2026-11-03 L2-F14-01 固定模考试卷

L2-F14-01 通过本机受控验收。M1/M2 固定蓝图版本、题序、题目修订、考点归属和规则，每卷60题、90分钟、100分。开考前显示已见题及授权时间资格。L2-F14 为 IN_PROGRESS，01 DONE、02/03 NOT_STARTED；累计19包和58个子任务DONE。下一项 L2-F14-02（F）。 [执行证据](./execution/learn/L2-F14-01/attempt-01/review.md)。

## 2026-11-03 L2-F14-02 模考作答、交卷与判分

L2-F14-02 通过本机受控验收。版本化答案保存、断线恢复、幂等交卷、截止固化和服务端判分已接入。受控时钟验证撤权同刻优先、自然到期恰好覆盖、迟到纠正和待核对恢复。L2-F14 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED。累计19包和59个子任务DONE。下一项 L2-F14-03（F）。 [执行证据](./execution/learn/L2-F14-02/attempt-01/review.md)。

## 2026-11-04 L2-F14-03 及 L2-F14 整包

L2-F14-03 及 L2-F14 整包通过本机受控验收。本人报告保留当次分数、用时、知识域与题型表现，区分首次、复做及已见题。复盘按当前权益重检，课程失权保留本人有效摘要，停用账号拒读。错题复练限定练习池，课节收藏复用 F13。累计20包和60个子任务DONE。下一项 L2-F15-01（F）。 [执行证据](./execution/learn/L2-F14-03/attempt-01/review.md)。

## 2026-11-04 L2-F15-01 规则补弱与个人测评复测

L2-F15-01 通过本机受控验收。有效模考错题按考点生成补弱清单和当前可读资源定位，本人确认目标后进入个人复测待办。仅从练习池选题，未见题优先并标明重复暴露。已验证延期、取消、复测实际间隔与成绩纠正后同一计划重排。L2-F15 为 IN_PROGRESS，01 DONE，02/03 NOT_STARTED。累计20包和61个子任务DONE。下一项 L2-F15-02（F）。 [执行证据](./execution/learn/L2-F15-01/attempt-01/review.md)。

## 2026-11-04 L2-F15-02 题目纠错与生命周期重检

L2-F15-02 通过本机受控验收。精确题目修订支持独立纠错、影响清单和紧急下架，已交卷记录追加有效性纠正并保留原答案与原分数。受影响补弱计划待重排，恢复旧库、恢复账号和恢复目标均已验证旧权限围栏。L2-F15 为 IN_PROGRESS，01/02 DONE，03 NOT_STARTED。累计20包和62个子任务DONE。下一项 L2-F15-03（F）。 [执行证据](./execution/learn/L2-F15-02/attempt-01/review.md)。

## 2026-11-04 L2-F15-03 认证反馈审核、运营与整包验收

L2-F15-03 与 L2-F15 整包通过本机受控验收。反馈固定作答时的题目修订，认领、独立纠错及关闭可追溯。运营按测试与学员、首次完成诊断的个人起点及实际分母汇总。AI教练关闭，合成课程覆盖诊断、学习、练习、错题复练、补弱待办与复测、模考报告和反馈关闭。累计21包和63个子任务DONE。下一项 L2-F07-01（F），按内容准入接收样板素材、来源、许可及双审记录。 [执行证据](./execution/learn/L2-F15/attempt-01/review.md)。

## 2026-11-05 已有功能首批发布范围冻结

首批覆盖 L1 线下教学及 L2 无班自学与两工具，保留 L1 实际发布对 L2 联调的前置。ADP FDE 课程、题库、模考及 L2-F07-01 延后；下一项 L2-F08-01（F）。本轮冻结范围和验收条件，结果为 `PASS_DOCUMENT_ONLY`。[首批范围与后续 ADP 准入](./release/first-batch.md)。

## 2026-11-05 L2-F08-01 首批准入与共用流程

L2-F08-01 通过本机受控验收。SQL044 按当前内容摘要与有时限受众清单控制自学，验证三类课节、实际导师反馈、复测确认、最小运营汇总和两工具共享账本。ADP 课程、题库、模考及后台结算在首批关闭。正式内容、受众与许可待验。L2-F08 为 IN_PROGRESS，01 DONE，02/03 NOT_STARTED。累计21包和64个子任务DONE，下一项 L2-F08-02（F）。 [执行证据](./execution/learn/L2-F08-01/attempt-01/review.md)。

## 2026-11-05 L2-F08-02 首批双班、双模式及跨应用回归

L2-F08-02 通过本机受控验收。双身份、双班、双模式验证线下发放和自学前置相互隔离，串联两工具共享额度、成果、导师反馈、复测、导出和撤权恢复。SQL045 使旧问答引用、复测租约与导师委托在重新登记后继续失效。ADP 课程、题库和模考保持关闭。L2-F08 为 IN_PROGRESS，01/02 DONE，03 NOT_STARTED。累计 21 包及 65 个子任务 DONE，下一项 L2-F08-03（F）。 [执行证据](./execution/learn/L2-F08-02/attempt-01/review.md)。

## 2026-11-05 L2-F08-03 首批候选冻结及整包验收

L2-F08-03 与 L2-F08 整包受控验收通过，01—03 全部 DONE。已冻结同一源码的 Learn、Tool、www、api 本机构建、工具引擎与模板、兼容 SQL 和配置，登记首批十个 F 包的适用断言及 I/P 移交。ADP FDE 继续关闭，正式内容、受众、许可和目标环境待验。累计 22 包和 66 个子任务 DONE。下一项为 L2-G-F 正式评审，当前仍为 NOT_RUN。 [执行证据](./execution/learn/L2-F08-03/attempt-01/review.md)。

## 2026-11-05 L2-G-F 正式评审

L2-G-F 正式评审对候选 3158131 判定 FAIL / BLOCKED。已独立核对首批十包的 1,018 项原通过结果与 587 条断言映射。补验发现旧 ADP FDE 关联目标可经个人实践创建和详情取回，记为 L2-GF-001。L2-F08 整包及 01/03 为 FIX_REQUIRED，02 DONE。先在 L2-F08-01 修复，再由 03 冻结新候选并复审。L2-I01 准入阻断，I/P 和发布未执行。L2-F07-01 继续暂缓。 [评审报告](./execution/learn/L2-G-F/attempt-01/report.md)。

## 2026-11-05 L2-F08-01 修复 L2-GF-001

L2-F08-01 修复 L2-GF-001，通过本机受控验收。SQL046 按目标的课程权益来源阻止旧 ADP 关联目标创建个人实践，隔离历史成果详情、分页、复测待办和两类导出，普通无课目标可提交和导出。L2-F08 整包及 03 仍为 FIX_REQUIRED，01/02 DONE。下一项 L2-F08-03 复验并冻结新候选。原 3158131 的 L2-G-F 保留 FAIL/BLOCKED，L2 联调仍阻断。 [修复验收](./execution/learn/L2-F08-01/attempt-02/review.md)。

## 2026-11-05 L2-F08-03 修复后重冻首批候选

L2-F08-03 与 L2-F08 整包重新通过受控验收，01—03 全部 DONE。新候选 43fb4d8 绑定 L2-GF-001 原失败 Gate、修复回执、SQL046 和同候选断言。旧 ADP FDE 关联目标及历史成果继续受限，普通无课目标可完成实践。累计 22 包和 66 个子任务 DONE。下一项复审 L2-G-F。新候选 NOT_RUN / NOT_ASSESSED，原 3158131 保留 FAIL/BLOCKED。 [重冻证据](./execution/learn/L2-F08-03/attempt-02/review.md)。

## 2026-11-05 L2-G-F 正式复审

L2-G-F 正式复审对候选 43fb4d8 为 PASS / READY（仅首批 F）。首批十包的 1,020 项同候选结果及 587 条适用断言映射复核通过，L2-GF-001 原探针及旧目标、历史成果和普通无课实践的定向复验通过。原 3158131 的 FAIL/BLOCKED 证据保留。L2-I01 继续等待实际 L1-RELEASE 和明确授权，下一可执行 L1-I01-01 本地准入核对。真实联调、性能、试点和发布仍为 NOT_RUN。 [复审证据](./execution/learn/L2-G-F/attempt-02/report.md)。

## 2026-11-05 L1-I01-01 本地准入核对

L1-I01-01 本地准入核对完成。039cd733 的首批线下候选与原 L1-G-F 回执精确匹配，核对基线 910816f 不能沿用该回执。SSO、RDS、OSS/RAM/STS、独立安全归档、隔离环境与授权证据待登记，L1-I01 专用 I 测试集合缺失。实际 L1-I01-01 仍为 NOT_STARTED / BLOCKED。下一步继续本地准备隔离授权包及同候选 I 测试登记方案。真实联调及发布未执行。 [核对证据](./execution/learn/L1-I01-01/attempt-01/report.md)。

## 2026-11-05 L1-I01-01 隔离授权包与 I 测试登记方案

L1-I01-01 本地准备交付八项隔离操作授权请求和七文件十八断言的 I 测试登记方案。十二项本机包校验与八项准入策略检查通过，本轮候选输入未改。授权包待负责人补录实际环境、角色和审批回执，I 测试仍待实施，实际准入 BLOCKED、联调 NOT_RUN。下一步补录和复核授权包，再按方案实施 I 测试并重验受影响 F、重新绑定 Gate，有效准入后进入 L1-I01-02。 [本地准备证据](./execution/learn/L1-I01-01/attempt-02/report.md)。

## 2026-11-10 L1-I01-01 完成与 L1-I01-02 执行复核

候选 `884a85b` 的资源准入、测试注册和同 SHA F Gate 已复核，L1-I01-01 为 DONE。进入 L1-I01-02 后复核了独立角色管理员及正式库 owner 的 SQL 执行回执、隔离探针和最小权限的实际配置与清理，L1-I01-02 为 DONE。正式资源验证为 `PASS_I`（11/11），下一项为 L1-I01-03 的逐项证据验收与归档。L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。[01 完成复核](./execution/learn/L1-I01-01/attempt-03/report.md) · [02 执行复核](./execution/learn/L1-I01-02/attempt-01/report.md)

## 2026-11-10 L1-I01-03 正式 I 证据归档

候选 `884a85b` 的 11 项正式 I 断言与同 SHA F Gate、实测及清理回执逐项复核通过。L1-I01-03 与 L1-I01 均为 DONE，资源准入为 `READY`，结果为 `PASS_I`。下一项 L1-I02，L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。[03 复核及归档](./execution/learn/L1-I01-03/attempt-01/report.md)

## 2026-11-10 L1-I02-01 本机业务演练

以合成身份、PGlite 和本地对象完成双班教学与下载撤销演练，验证独立审批、不同身份直调拒绝及发布晚失败回滚。主分支接入已在隔离候选验证的 PostgreSQL JSON 参数修复，I02 子任务准入也要求 I01 回执。正式 RDS、OSS 和同候选准入待落实，L1-I02-01 与 L1-I02 均为 `IN_PROGRESS`，准入 `BLOCKED`，正式联调 `NOT_RUN`。下一项为 L1-I02-01 正式准入准备，L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。[本机证据与待办](./execution/learn/L1-I02-01/attempt-01/report.md)

## 2026-11-10 L1-I02-01 正式候选冻结与授权待办

隔离候选 `2cd1fce` 已复验 Learn 360 项、www 21 项、HTTP／浏览器 58 组并绑定同 SHA 的 F Gate。已登记 I01 历史回执、当轮只读签发条件及两项正式断言。L1-I02-01 为 `IN_PROGRESS`，真实资源准入 `BLOCKED`，联调 `NOT_RUN`。下一步在批准时窗内执行 A1 只读预检。L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。[冻结复核](./execution/learn/L1-I02-01/attempt-02/report.md) · [审批单](./admission/l1-i02-01/README.md)

## 2026-11-11 L1-I02-01 A1 只读预检

候选 `2cd1fce` 与 SQL 计划 `6dab27e4` 的 A1–A5 已获批。RDS 控制库和上海 OSS 的签名只读预检通过。当前阿里云主账号会话不能调用 AssumeRole，待接入已授权的非生产签发身份。正式联调 `NOT_RUN`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[A1 回执](./execution/learn/L1-I02-01/attempt-03/report.md)

## 2026-11-11 L1-I02-01 正式前置断言与清理

候选 `2cd1fce` 与 SQL 计划 `6dab27e4` 的 A1、A2、A3、A5 通过。A4 前置断言在角色切换后无法读取 TLS 统计，runner 按门槛停止，业务未写入。修复候选 `0297e35` 已只读复验核对方式并绑定同 SHA F Gate，正式业务重跑待该候选获批。两个 OSS 键、临时库和三个临时登录均已确认不存在，原八角色与既有两库隔离仍有效，临时 RAM 授权已解除。L1-I02-01 与 L1-I02 仍为 `IN_PROGRESS`，L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。[执行与清理回执](./execution/learn/L1-I02-01/attempt-04/report.md)

## 2026-11-11 L1-I02-01 原时窗内重跑

候选 `0297e35` 获准在原时窗内按 SQL 计划 `6dab27e4` 重跑。A1 通过，按原权限签发短时 STS 并重建临时库。初始化未赶上启动正式 runner 的截止点，未上传 OSS 样例，A4 `NOT_RUN`。临时库、登录和 RAM 授权已清理，原八角色与双向库隔离仍有效。L1-I02-01 与 L1-I02 仍为 `IN_PROGRESS`，L1-G-I 仍为 `NOT_RUN / NOT_ASSESSED`。[重跑与清理回执](./execution/learn/L1-I02-01/attempt-05/report.md)

## 2026-11-11 L1-I02-01 正式前置通过与业务超时

候选 `0297e35` 在新时窗内按 SQL 计划 `6dab27e4` 完成 A1、A2、A3 和 A5，正式前置通过。业务断言完成独立编辑、审批、试用发布和两班课次创建，随后达到 240 秒用例上限。清理复核确认两个对象、临时库、三个登录和临时 RAM 授权无残留。L1-I02-01 与 L1-I02 为 `IN_PROGRESS`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[正式执行与清理回执](./execution/learn/L1-I02-01/attempt-09/report.md)


## 2026-11-11 v2.4.66：F07先集成，媒体与真实验证后置

按用户决定重划F07-01/02/03为样板文档、全量文档题库、学习流程及增量媒体机制的受控集成。移除F07-01对首批L2-RELEASE的本地启动依赖；其余包级功能依赖及03对F14/F15保留，真实ADP联调仍等首批L2实际发布。成品媒体、真实操作、试讲、试学和实际施测移至集成后检查点，逐课补齐，不免除最终交付。42包/126子任务/9 Gate和全部完成状态、候选回执不变，F07仍NOT_STARTED/NOT_ASSESSED；本轮只修订文档，不开发、导入、上传或发布。

## 2026-11-11 L1-I02-01 20 分钟 runner 实测

候选 `23f1dfd` 的两项正式 I 断言及清理复核均通过。L1-I02-01 为 `DONE`，下一子任务为 L1-I02-02。L1-I02 为 `IN_PROGRESS`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[本轮正式执行及清理回执](./execution/learn/L1-I02-01/attempt-10/report.md)

## 2026-11-11 L1-I02-02 本机验证与准入准备

候选 `23f1dfd` 的 RV01–RV09 本机受控回归已复验，L1-I02-01 的同 SHA 实测及清理回执已校验。已登记真实断言、三批 RDS／OSS 最小权限、拟用时窗和清理方案。L1-I02-02 为 `IN_PROGRESS`，正式准入 `BLOCKED`，实测 `NOT_RUN`。正式 runner 待注册并冻结执行候选，真实操作待审批。L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[本机回执](./execution/learn/L1-I02-02/attempt-01/report.md) · [审批草案](./admission/l1-i02-02/README.md)


## 2026-11-11 L1-I02-02 执行候选与 F Gate

基于 `23f1dfd` 的隔离候选 `69d028d` 注册 RV01–RV09 适用正式断言、每批 PRE 及独立准入入口。完整 F 通过，已绑定同 SHA `L1-G-F PASS / READY`，复核了 L1-I02-01 通过及清理回执。A–C 总计划摘要前缀为 `d4643ff9`，每批 60 分钟，runner 至多 30 分钟并预留至少 20 分钟清理。L1-I02-02 保持 `IN_PROGRESS`，正式准入 `BLOCKED`，实际联调 `NOT_RUN`。L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[本轮回执](./execution/learn/L1-I02-02/attempt-02/report.md) · [A–C 最终审批单](./admission/l1-i02-02/final-approval.md)


## 2026-11-11 L1-I02-02 A 批执行与清理

候选 `69d028d` 按计划 `d4643ff9` 通过 RDS 与 OSS 只读预检。临时库初始化被本机 psql 的 150 秒上限中止，正式 runner 未启动，A 批实测为 `NOT_RUN`。临时库、登录及 RAM 资源清理复核通过，六个固定键不存在，四套旧 STS 均被拒。A 待新时窗，B、C 待单独批准。L1-I02-02 为 `IN_PROGRESS / BLOCKED`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[A 批回执](./execution/learn/L1-I02-02/attempt-03/report.md)


## 2026-11-11 L1-I02-02 A 批重跑

候选 `69d028d` 按计划 `d4643ff9` 重跑 A 批。初始化用时 237.9 秒，状态 `PASS`。正式 runner 运行 385.1 秒，结果 `FAIL`。清理与独立复核通过，B、C 待各自批准。L1-I02-02 为 `IN_PROGRESS`，L1-G-I 为 `NOT_RUN / NOT_ASSESSED`。[A 批重跑回执](./execution/learn/L1-I02-02/attempt-04/report.md)


## 2026-11-11 L1-I02-02 RV07 修复候选 A 批实测

候选 `d3737f0` 按计划 `40eec246` 执行 A 批，结果为 `FAIL_I`。已归档 RV07 逐项结果、脱敏诊断和清理回执。B、C 待单独批准。[实测回执](./execution/learn/L1-I02-02/attempt-06/report.md)


## 2026-11-11 L1-I02-02 A 批登记超时修复实测

候选 `cf96f17` 按计划 `46d0c93a` 的 A 批正式结果为 `FAIL_I`，清理与独立复核为 `PASS`。B、C 待各自批准。[逐项断言、脱敏诊断与清理回执](./execution/learn/L1-I02-02/attempt-08/report.md)


## 2026-11-11 L1-I02-02 A 批 RV07 管理端回读修复实测

候选 `0f8698f` 按计划 `7ab548a8` 的 A 批结果为 `FAIL_I`，清理和独立复核为 `PASS`。RV07 管理端列表回读通过，首份 PDF 登记 2 页。管理端取页返回 JSON，DOCX 和 ZIP 未执行。B、C 待各自批准。[断言、诊断及清理回执](./execution/learn/L1-I02-02/attempt-10/report.md)


## 2026-11-11 L1-I02-02 诊断与验收顺序调整

按用户决定停止原样重跑 A 批。RV07 固定 c89cd5f 为诊断基线，先记录本机原生 PostgreSQL/回环对象服务的逐阶段基线，再进入另行准入的目标 Linux/同 VPC 隔离环境；失败无法分类时先补取证，不继续猜测性加超时。N-B 为 RV03→RV05，N-C 为 RV08→RV09→RV06；RV04 保留预览依赖。历史真实原因仍 UNCONFIRMED，驱动断连后进程异常仍 OPEN。任务数量、DONE 和 Gate 均不提升。[现行安排](./admission/l1-i02-02/rv07-diagnostic-plan.md) · [本轮记录](./execution/learn/L1-I02-02/attempt-12/report.md)。


## 2026-11-12 L1-I02-02 首轮定向诊断复核

D0 在原生 PostgreSQL、回环 OSS SDK 和隔离原生转换器完成 10 个本机场景；N-B 的 RV03/RV05、N-C 的 RV08/RV09/RV06 分别通过并观测原生锁等待，均未调用预览 RPC。两类人工取页故障可区分 SQLSTATE，历史真实原因仍 UNCONFIRMED。Linux 转换需要内层 Docker，而当前应用镜像未配置相应运行能力，新增 D1-0 无业务凭据能力检查前置。D1 与真实独立切片仍 NOT_RUN，原候选、F Gate、任务完成计数不变。[执行与清理证据](./execution/learn/L1-I02-02/attempt-12/report.md)。


## 2026-11-12 L2-F07-01 三课样板本地集成

04-01～04-03 图文、共同案例、方案作业和 26 道原修订 practice 已接入本地样板。完成题库草稿核对、学习与练习、判分和复习入口、作业提交、权限隔离及首批关闭回归。类型检查、709 项测试、Web/Worker 构建、HTTP/Chromium 冒烟与样板实际页面验证通过。L2-F07-01 为 DONE / PASS_F_CONTROLLED，整包 IN_PROGRESS。视频待补充，真实操作与教学待验证。[执行记录](./execution/learn/L2-F07-01/attempt-01/report.md)。


## 2026-11-12 L1-I02-02 SAE 探针与独立候选

D1-0 采用独立 SAE 一次性 Job。固定输入、探针源码、构建上下文与目标退出条件已准备。Linux 镜像构建和 SAE 实测仍为 NOT_RUN。N-B（RV03→RV05）与 N-C（RV08→RV09→RV06）登记在 1822acc，同 SHA F 验证、离线准入及本机 TLS SQL 生命周期校验通过。真实前置、执行窗口与两切片结果仍待落实。L1-G-I 为 NOT_RUN。[D1-0 探针](./admission/l1-i02-02/d1-0/README.md) · [独立准入](./admission/l1-i02-02/independent-slices.md) · [本轮证据](./execution/learn/L1-I02-02/attempt-13/report.md)。


## 2026-11-12 L2-F07-02 全量课程内容本地集成

40课图文与配套材料、六单元实践、240道练习、原修订M1/M2及20道practice诊断引用已接入独立本地库。课节、考点和复习映射、题池隔离及判分配置通过验证，数据库重开后可读取原卷题快照。713项测试、类型检查、构建、HTTP/Chromium冒烟及全量课页面通过。02为 DONE / PASS_F_CONTROLLED，03待实施。视频待补充，真实操作与教学待验证。[执行记录](./execution/learn/L2-F07-02/attempt-01/report.md)。


## 2026-11-12 L1-I02-02 独立真实验证

1822acc 的 N-B 与 N-C 分别绑定真实前置及独立窗口。N-B 首轮在主机休眠期间失败并跨过 runner 截止，已完成补充 RAM 清理。同候选防休眠复验的 PRE/RV03/RV05 通过。N-C 的 PRE/RV08/RV09 通过，RV06 未观察到预期锁阻塞而失败。两组清理均已复核。D1-0 已固定基础镜像摘要和构建包，Cloud Shell 缺可用构建 daemon，上海私有仓库待确认。L1-G-I 为 NOT_RUN。[首轮与 D1-0](./execution/learn/L1-I02-02/attempt-14/report.md) · [N-B 复验](./execution/learn/L1-I02-02/attempt-15/report.md)。

## 2026-11-12 首批 L1 文档转换后置

按用户决定，首批 PDF/DOCX 站内预览与实时转换停用。D1-0、D1、RV07 渲染及转换专项后置，原 A 批退出执行安排。RV04 的旧派生件、独立审批与授权交付，以及 RV07 的权限边界仍需取证。Gate 结果沿用实际回执，下一步为 RV06 定向取证与准备首批适用的独立验证。[发布范围与验收](./release/first-batch.md#l1-document-scope)

## 2026-11-12 ECS 联调顺序调整

RV06 使用现有非生产 RDS 定向取证，与 ECS 候选准备并行。首轮 ECS 部署联调纳入 L1-G-I，按候选、目标与批准时窗启动一台按量测试机，验证后释放。生产规格留 P 数据评估。旧 RRSA 和 SAE 专项均按历史范围保留，停止新增 SAE 测试。[执行与退出条件](./admission/l1-i02-02/ecs-integration-plan.md)

## 2026-11-12 L2-F07-03 学习闭环与增量媒体

L2-F07-03 和整包为 DONE / PASS_F_CONTROLLED。确认 v1.3 全量库五个文件指纹、原卷题和受控历史。通过 716 项测试、Web/Worker 构建与 HTTP/Chromium 冒烟。成片、正式媒体挂接路径、真实 ADP、教学与实际施测按逐课清单复核。[实施记录](./execution/learn/L2-F07-03/attempt-01/report.md)

## 2026-11-12 L2-F07-03 正式编辑器媒体复验

新增 SQL047 和 01-01 正式编辑器复验路径。视频、字幕和封面分别上传，经独立审核后进入媒体修订历史。替换、回退和撤回的旧链接失效，媒体更新沿用原图文学习和测评状态。F07-03 本地通过类型检查、716 项测试、构建、通用冒烟及专项 Chromium。正式媒体、真实操作、教学与实际施测按既有检查点推进。[实施记录](./execution/learn/L2-F07-03/attempt-02/report.md)

## 2026-11-12 RV06 RDS 定向取证与 ECS 候选准备

现有上海非生产 RDS 观察到两种顺序的预期锁等待。引用先提交时回收返回空，状态为 ready。回收先冻结时新增引用被拒并回滚，状态为 deleting。临时库和两个临时登录已清理；OSS 实体删除仍待正式证据。ECS 独立源码候选 170ea10 与同 VPC 准入草案已准备，开机条件未齐。L1-G-I 为 NOT_RUN。[RDS 回执](./execution/learn/L1-I02-02/attempt-16/report.md) · [ECS 材料](./admission/l1-i02-02/ecs/README.md)
