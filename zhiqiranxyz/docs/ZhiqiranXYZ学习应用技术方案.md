# ZhiqiranXYZ 学习应用技术方案

> 版本 v3.0.0 · 2026-11-15（Asia/Shanghai）<br>
> 状态：线上目标设计。代码和前向迁移已在本地实施，正式目标切换按准入顺序执行。

范围见[平台 PRD](./ZhiqiranXYZ平台PRD.md)，顺序与准入见[现行实施计划](./ZhiqiranXYZ学习应用开发实施计划.md#online-scope)，具体路径与切换见[移除计划](./ZhiqiranXYZ线下教学与资料交付移除计划.md)。

## 现行目标架构

| 边界 | 目标 |
| --- | --- |
| 应用和身份 | `www` 提供公开课程目录与普通导航，`api` 提供统一账号，`learn` 提供课程、学习、测评、导师、成果及复测，`tool` 提供独立工具和共享 AI 执行。现有 TanStack Start、React、PostgreSQL、私有 OSS 适配器及服务器同源鉴权继续复用。 |
| 学习和内容 | 学员以本人 `enrollment` 与当前线上权益访问课程，前置按个人结果判定。课程发布继续保留候选、审核、当前内容及原子更新；角色用途隔离覆盖编辑预览、答案、评分依据及学员可见内容。目录和课节的在线可达性与课程当前状态一致。 |
| 媒体与数据 | 视频、字幕、图示由线上课节网关按身份、权益、前置和当前媒体代次读取。保留 HEAD/Range、私有缓存、撤权和取消传输。本人及有效分配导师按提交权限访问成果，账号导出、生命周期、备份恢复继续执行。 |
| 线上课程原件下载 | 复用学员单文件路由和私有 OSS 网关。线上绑定及当前文件版本各自拥有审批记录。每次 GET、HEAD 或 Range 通过服务端校验本人权益、用途、受众、个人前置及文件代次。保留线上审批管理、审计及所需预览/转换，按旧课堂绑定撤销。 |
| 工具协作 | 保留线上资料问答引用、共享账本和成果关联。在线文本引用校验受众、用途、个人权益、内容代次和跨应用委托。旧班级引用按退役来源拒绝，历史工具运行及费用状态按既有规则保留。 |
| 部署与作业 | 继续使用面向目标环境的 Web、线上 Worker、回收和运维入口。课堂材料包、教学文档生成及线下专用预览转换退出部署。保留线上文件审批所依赖的管理和转换运行能力。确认活跃消费者后收紧线下专用凭据和存储权限。 |

## 过渡兼容与数据约束

1. 采用前向迁移。已登记的初始化和既有迁移保留原文件及 SHA，先让新版在旧数据上可安全运行并保持撤销、删除与归档状态。用空库和含线上、旧班级、共享对象和待完成作业的数据副本分别复验。
2. 从 `learn_offerings`、`learn_enrollments`、`learn_access_bindings` 拆除旧模式的运行依赖。兼容期间旧行仅供授权审计及数据治理调用。保留个人权益、个人尝试、成绩及课程/任务稳定标识。旧班级行不得改写成线上权益。
3. 对首批允许清单、当前发布、OSS 引用、恢复和账号删除涉及的触发器、RLS、RPC、外键和角色授权逐一核对。保留线上审批、单文件下载和媒体共同使用的对象引用及 Range 逻辑。逐绑定撤销课堂用途，为共享同一对象的有效线上用途保留独立审批。材料包专用读写入口退出。
4. 回退组合继续维持旧能力拒绝和撤权终态。数据库降级、回收和备份恢复均有兼容边界。清理前核对保留策略、引用关系和实际数据，证据、原件或共享对象的物理处置须有获批清单。

---

## v2.2.62 及此前设计与实现历史

以下旧设计和已执行切片为历史参考，现行技术范围以上述目标架构为准。

> 文档版本：2.2.62｜制定日期：2026-10-19｜修订日期：2026-11-12\
> 平台需求基线：[ZhiqiranXYZ平台PRD v1.5.3](./ZhiqiranXYZ平台PRD.md)\
> 线下教学规则：[线下教学需求规范 v1.5.1](./ZhiqiranXYZ线下教学需求规范.md)\
> 开发目录：`zhiqiranxyz/apps/learn`（学习）及新增`zhiqiranxyz/apps/tool`（工具）；learn公共框架已受控实施，tool Web/API及独立Worker的01公共框架已建立\
> 配套文件：[开发实施计划 v2.4.81](./ZhiqiranXYZ学习应用开发实施计划.md)\
> 当前部署目标为阿里云 ECS。首轮隔离部署与身份、回退验收在 L1-G-I 前完成。[测试与准入](./admission/l1-i02-02/ecs-integration-plan.md)

> 首批 L1 关闭待批 PDF/DOCX 站内预览与实时转换，部署和验收按[首批文档范围](./release/first-batch.md#l1-document-scope)收口。任务及 Gate 当前状态以[实施计划](./ZhiqiranXYZ学习应用开发实施计划.md)为准；旧候选与历史回执保留原适用范围。F07 可在功能依赖满足后先做独立本地集成，媒体与真实验证后置；首批目标环境继续关闭 ADP。[首批范围与后续 ADP 准入](./release/first-batch.md)。

> 历史记录 2026-10-21 平台数据库调整：数据库统一为阿里云 RDS PostgreSQL，复用服务端标准 PostgreSQL 连接和事务。当时未购买 RDS，该轮只同步设计与平台代码，不转移旧数据、不创建迁移记录表，不以初始化、连接、业务或权限运行验证作为该轮完成条件。真实环境验证义务仍保留，现按第1.2节移交对应I/P阶段，不在F功能开发时执行。配置依据：[RDS 环境指南](../../docs/阿里云RDS-PostgreSQL环境配置指南.md)。

> 历史记录 2026-10-22 存储与文档基线：当时FDE的PRD、技术与实施文档集中于原docs/fde，不再同步仓库外副本。受限文件统一使用阿里云OSS私有存储，服务端通过RAM身份取流；当时已补齐共享OSS适配器、xyz模板/服务端加载和本地模拟检查，FDE业务接入及真实云验证仍待执行。2026-10-27上述文档全部迁至zhiqiranxyz/docs，当前平台PRD、技术方案和实施计划在此统一维护。RDS新库初始化且不登记迁移历史的约束继续有效。

> 2026-10-22 历史自动部署基线：采用**云效基础版 + ACR个人版 + SAE + RDS PostgreSQL + OSS**。GitHub发布分支更新后，由云效Flow执行检查、镜像构建和SAE发布，Web镜像同时承载SSR与同源后端接口；团队不承担ECS主机运维。本次仅同步设计与实施任务，未创建云资源、未配置GitHub Webhook或云效流水线、未执行真实部署；云环境验收均为 **NOT_RUN**。

> 2026-10-27 平台范围调整：用户已采纳将原 `apps/fde` 建设范围泛化为 `apps/learn`，包名为 `@zhiqiranxyz/learn`。线上课程采用随到随学，允许个人前置条件，不受统一开班日期或班级进度限制；线上自学不强制关联班级，个人进度、任务和复测独立管理。线下按班级管理；线上训练营为后续范围，届时另行启用班级能力。本文按学习应用技术方案命名，原 `FDE-001`—`FDE-025` 以及XYZ工作包只保留在新实施计划的历史迁移映射中，不再作为执行准入；现行任务按L1—L3及F/I/P阶段编排。

> 2026-10-29工具扩展：依据用户确认的prompt-optimizer当前及未来版本闭源授权复用core，原创React页面；新增apps/tool作为工具唯一页面/执行应用，先提示词后资料问答。独立设计见[提示词工作坊与工具应用设计 v1.1.2](./ZhiqiranXYZ提示词工作坊与工具应用设计.md)。该工具设计轮未创建应用；当前learn入口受控实现见[L1-F02-01回执](./execution/learn/L1-F02-01/attempt-01/review.md)，不代表tool已实现。公共服务见[L1-F02-02回执](./execution/learn/L1-F02-02/attempt-01/review.md)；[03及整包回执](./execution/learn/L1-F02-03/attempt-01/review.md)补齐runner与工作台SQL贯通。[SQL边界](../apps/learn/db/README.md)及[阶段/部署契约](../apps/learn/deploy/README.md)列出实际入口与移交。

## 一 方案结论与范围

在现有 zhiqiran pnpm Workspace 中建设 `@zhiqiranxyz/learn` 应用，沿用 **TanStack Start + React + TypeScript + Vite + Nitro**。学习应用提供课程、个人学习、教学管理、教练和成果的服务端渲染页面、同源业务接口与独立后台作业，身份接入现有统一认证中心，业务数据使用阿里云 RDS PostgreSQL；课程文件、视频与个人成果使用OSS私有存储及服务端网关。部署采用阿里云 ECS 上的独立运行容器，GitHub 持续交付采用云效 Flow 与私有 ACR，具体流程见第十二章。

课程、讲义、审批、内容发布、个人进度、任务证据、认证题库与测评、教练、复测以及相应初始化、脚本和测试均放在 `apps/learn`。`apps/www`保留平台介绍与课程发现，只通过普通链接进入新增`apps/tool`；`apps/tool`（`@zhiqiranxyz/tool`）独立承载所有工具目录、页面、执行API、运行与私有资产；`apps/api`保持统一认证中心。学习应用调用受控工具接口或共享运行能力，工具授权与记录不能仅在前端检查。仓库外层仅做必要锁文件、CI、认证回跳和部署登记；不将学习业务塞入认证中心，不另建一套认证或后端框架。

平台首版覆盖视频、文字、混合三种线上课节，随到随学授权与个人前置条件，个人目标、基线、任务提交、成果保存、反馈、复测，提示词工作坊与资料问答实验台两个真实AI工具，前者优先，以及线下课堂与资料管理。FDE以D02、D06、D16试用，其五阶段、27单元、45日、315小时、33任务、四项目仅作为该课程配置。后续首门正式线上课程为腾讯云 ADP FDE 认证备考课，包含40节视频共580分钟、40篇图文、240道练习题及120道模考专属题；20题诊断复用练习池，两套独立模考各60题/90分钟。原资料问答六单元作为本课实践支线复用，保留真实成果、导师复核、两份平行复测和迁移任务，不再作为首版第二门独立线上课程。认证课与文本工具不替代D16原格式资料、真实工具调用与独立复做验收。站内全文搜索、课程内容历史列表/对比/回退、班级版本绑定、跨课程统一考试排名、平台自颁认证证书、支付、直播和线上训练营不进入首版。个人作品版本、任务条件快照、测评题目/试卷快照、审计与运行备份不构成课程历史浏览功能。

首批按 L1 实际发布、L2 联调与发布顺序开放通过验收的现有功能；ADP FDE 课程、正式题库与模考延后开放。[首批范围与后续 ADP 准入](./release/first-batch.md)。

### 1.1 核心规则的实现落点

| 规则 | 实现方式 | 首要验证 |
| --- | --- | --- |
| 讲义仅教师可见 | 身份认证与课程授权分开；教师、学员、管理路由分开；服务端统一判定；学员DTO不含讲义；管理预览不转为教学阅读权 | 学员访问HTML、接口、预览、PDF、ZIP及多角色学员视图均无讲义 |
| 课程资料下载由管理员审核 | 批准结果绑定文件SHA-256、科目、角色、用途、发放条件；课程文件经服务端下载网关；撤销后重新请求即拒绝，个人原创成果另按所有权交付 | 同名替换、旧链接、Range、旧包及原文件预览均不能绕过课程审批 |
| 章节自由组合 | 稳定内容ID与目录节点分离；科目级树结构配置；管理界面增补、引用、排序、隐藏、恢复；检查依赖和混合导出件 | 隐藏一处共享引用不误删其他合法引用，隐藏最后一处后不可获取 |
| 同科目统一更新 | 班级只关联科目；科目只有一套当前发布数据；数据库事务统一替换；普通新增内容继承已开放课次，独立阶段材料另行发放 | 在读班与获准结课班刷新后查看相同当前课件，不能选择班级旧内容 |
| 线上无班随到随学 | 自学授权与班级分离；只按个人有效授权、当前内容及必要前置条件判定，不依赖统一开班日 | 无class/session的两个用户不同日期开始，各自解锁、进度和复测互不影响 |
| 学习证据持续保存 | 目标、任务、成果、反馈、复测及教练状态持久化；尝试快照与教材当前内容分开 | 跨设备、服务重启后可继续；个人证据导出不泄露受限教材或教师原件 |

### 1.2 分期实施与验证边界

现行实施以完整业务闭环分为L1线下教学、L2无班自学/ADP认证测评/个人成果与导师反馈/独立工具/复测、L3学习教练及累计平台首版。每期按F功能开发、I实际联调、P发布前验收和RELEASE逐阶段放行，分别由Lx-G-F、Lx-G-I、Lx-G-P判定。下一期F可在上期G-F通过后开始；本期I必须同时取得本期G-F和上期RELEASE，L1无前期RELEASE依赖。实际I、P及发布按期串行。细则见实施计划第2、3、7章。认证课与两个工具仍由L2唯一的G-F/G-I/G-P及RELEASE共同验收，首课不以L3学习教练为前置。

| 阶段 | 实施与验证内容 | 明确边界 |
| --- | --- | --- |
| F 功能开发 | 完成正式业务代码、页面、SQL/事务/策略、云与模型适配器、后台作业、管理入口、失败恢复及受控功能测试 | 不连接任何真实阿里云生态服务或真实计费模型，不创建/探测RDS、OSS、RAM、ECS、云效、ACR等资源，不进行任何性能测试；云账号、凭据和网络就绪不是F前置 |
| I 实际联调 | I01接入真实环境与供应商；I02验证本期完整业务、安全、跨应用契约及故障后的数据正确性 | 不做压测、基准、吞吐、容量、P95、资源占用、长稳、同步/调度耗时和RPO/RTO达标测试；这些全部移交P |
| P 发布前验收 | P01完成所有适用性能、时效、容量、稳定性及恢复时限；P02在性能和安全准入满足后完成安全封板、受限真实教学/用户试点与交接 | 全部在正式线上发布前执行，不以F/I成功推断通过，不把缺失的首次性能证据留到发布后补签 |
| RELEASE | G-P通过后推广同一候选，记录功能冒烟、运行监控、发布与回退回执 | G-P不是已经上线；前期只发布明确releaseScope，L3才汇总全部60项平台验收 |

F允许内存端口、确定性供应商模拟器、回环服务以及本地PostgreSQL/对象存储替身做功能验证，必须驱动正式业务代码；替身不能代替未实现的事务、身份校验、授权、计费或模型适配器。数据库竞争和重复提交的状态正确性可受控验证，测其吞吐/耗时才属于性能。队列120秒截止、租约、每日配额、保留期限及到期规则在F用假时钟和固定输入验证，不等待真实时间或测达标时延。

开发运行契约显式采用`adapterMode=fixture`，具体配置字段在实现时固定；learn/tool及受影响www/api的build/start/test和普通开发CI无云凭据也能执行受控功能入口，默认阻止供应商出站，禁止隐式连接、健康探测、云DDL、在线schema拉取或计费请求。SDK延迟创建且传输可注入；I/P/生产显式使用`adapterMode=real`并校验当前角色的必需配置，发现替身即拒绝，不自动降级。已交付`verify:f`、`verify:i`、`verify:p`与`release:check`框架，F实际已注册集合以实施计划和对应任务回执为准；新增L2认证任务尚未注册，不能因文档列出命令宣称可执行。I/P/RELEASE尚无已注册真实业务集合，缺准入/集合均拒绝，不以F结果代替。

这些约束不改变目标技术选型，也不因用户列举Tair而新增缓存或队列；首版仍按RDS任务表和Worker实现。旧FDE/XYZ任务与工程Gate只用于历史映射，不能恢复“先连云才能开发”的门槛。课程原有教学验证独立保留，不能由工程G-F代替。

## 二 当前仓库依据与复用边界

### 2.1 核实快照

2026-10-19只读检查的Git根为 `/Users/anray/Documents/project/zhiqiran`，HEAD为 `e61ded135cb3296b34d1e02e0562261a7d6224dd`，当时工作区无已报告改动；原规划目录 `zhiqiranxyz/apps/fde` 已存在但为空目录。PRD SHA-256为 `bb897f90d5cfd41b2004e756ca8d989c428d3b8b372a4f60d3673bf64039d36b`。这些是历史设计依据，不是该应用通过构建、SSO或云环境验收的证明；2026-10-27已确定改在 `apps/learn` 实施。

| 项目 | 仓库依据 | 学习应用决定 |
| --- | --- | --- |
| Workspace | [根配置](../../package.json)、[包扫描范围](../../pnpm-workspace.yaml)已包含`zhiqiranxyz/apps/*` | 包名`@zhiqiranxyz/learn`；使用根锁文件和pnpm 11.17.0 |
| 页面与运行时 | [www依赖](../apps/www/package.json)、[Vite配置](../apps/www/vite.config.ts)、[服务端接口示例](../apps/www/src/routes/api.skills.tsx) | TanStack Start文件路由、React页面、Nitro Node服务、同源Server Routes |
| 版本 | [根锁文件](../../pnpm-lock.yaml)中www锁定Start 1.168.34、Router 1.170.18、React 19.2.7、Vite 8.0.16、TypeScript 6.0.3、Vitest 4.1.8 | 初始化时复用这些解析版本；不执行全仓依赖升级。Nitro沿用锁定的`nitro-nightly@3.0.1-20260731-205209-52abde8a` |
| 统一认证 | [会话转发函数](../packages/core/src/auth/session.ts)、[www接入示例](../apps/www/src/core/auth/auth-queries.ts)、[认证会话路由](../apps/api/src/routes/api.auth.session.ts) | 复用`@zhiqiranxyz/core`的请求转发与会话契约；学习应用分别校验个人课程、班级和职责授权 |
| 数据平台 | [RDS标准连接](../../zhiqiran-shared/packages/platform/database.ts)、[接入说明](../../zhiqiran-shared/docs/rds-postgresql-access.md) | 服务端使用`DATABASE_URL`；不向浏览器提供数据库客户端 |
| 事务方式 | 共享`withPlatformTransaction`提供标准PostgreSQL事务；认证CRUD适配器不代表跨请求事务 | 学习应用多表操作使用同一事务连接或固定白名单数据库函数，不将多次独立请求当作原子操作 |
| 存储与导出 | [存储描述](../../zhiqiran-shared/packages/platform/storage.ts)、[上传票据转出](../../zhiqiran-shared/packages/upload/storage-upload.ts)、[PDF描述器](../../zhiqiran-shared/packages/export/pdf.ts) | 只复用内部字段/描述契约；复用新增共享OSS服务端适配器，不向浏览器返回共享票据中的token或signedUrl；学习应用鉴权取流网关及真实导出待实现 |
| 样式与测试 | [www样式](../apps/www/src/styles.css)、[Vitest配置](../apps/www/vitest.config.ts) | 复用CSS变量、React及lucide方式，按课堂可读性另制版式；沿用Vitest和Testing Library |
| 测试发现范围 | [xyz聚合测试配置](../vitest.config.ts)默认Node环境且只扫描`src`中的测试，www配置默认jsdom | 学习应用单独划分Node策略测试、jsdom界面测试、云环境集成与Playwright；显式覆盖`src`及`tests`，不能照抄后漏跑或把集成测试放在jsdom |
| CI与部署 | [现有根CI](../../.github/workflows/ci.yml)、[根任务分发](../../scripts/workspace-task-targets.mjs)、[根Dockerfile](../../Dockerfile) | 根任务可递归进入xyz；现有根CI路径过滤不足以覆盖学习应用改动；根Dockerfile是另一应用的静态SPA部署，学习应用需单独的Nitro服务容器；通过云效 Flow 主机部署到 ECS，GitHub现有根CI不自动代表学习应用交付已覆盖 |

现有www中有演示身份降级和可关闭登录控制的入口，学习应用不得沿用到受限业务。现有共享包部分服务端入口使用`next/headers`，学习应用只复用已确认适用于Start的请求转发、配置及关系数据库入口，不为导入这些入口引入Next.js运行时。

上述HEAD与版本是2026-10-19的历史设计快照。2026-10-22文档审查源码HEAD为`e8a7a7bb86ecc62bce23a8b6fb972d4c0d4732b8`；现行平台需求以平台PRD为准，本目录线下教学需求规范保留线下规则，不把旧快照描述为当前源码未变化。www中`server-only`还通过Vite别名映射到本地shim，不能把这个导入标记或文件夹名称当成讲义隔离证明；学习应用须验证锁定Start版本的服务端导入保护，并检查实际客户端JS、source map和响应数据。

### 2.2 需要新增但不改变主框架的能力

L1-F03-01母稿导入采用保守的安全文本Markdown子集：支持标题、段落与围栏代码，统一换行/移除控制字符，非代码区域拒绝原始HTML/MDX标签，所有片段以React文本子节点渲染；链接/图片语法保持文本，不创建URL或嵌入对象。当前不调用HTML解析器或dangerouslySetInnerHTML，不执行源码或稿件表达式。完整Markdown表格/富图文若后续采用unified/remark/rehype，须另经HTML白名单与依赖锁验证；当前不宣称完整GFM兼容。网页生成PDF采用独立作业中的Playwright/Chromium打印，生成DOCX采用`docx`，ZIP采用流式打包库。原文件审核预览另需解析能力：PDF采用[Poppler](https://poppler.freedesktop.org/)栅格化，DOCX采用[Mammoth](https://github.com/mwilliamson/mammoth.js)转HTML后再次白名单清理。Mammoth自身不提供清理，不能把其输出直接插入页面；生成DOCX的库也不能替代源文件预览解析。

新增依赖先在学习应用包中验证并锁定版本，Playwright同时用于端到端测试。L1功能阶段先完成预览解析与作业底座，再接下载审批界面，并实现实际PDF/DOCX导出；对应旧FDE-025、FDE-009、FDE-019仅用于迁移追踪。Poppler是作业镜像的运行依赖，须固定镜像/包版本并记录，不改变Node Web主框架。首版不引入Redis、Elasticsearch、消息中间件或富文本协作编辑器。

初始化复用www的配置模式及实际需要的共享依赖，不复制演示身份和关闭鉴权开关。AI工具运行能力按第十五章受控复用，不直接复制www的动态发现与演示回退为生产工具；模型密钥只在服务端配置。

## 三 应用结构与运行架构

下列为拟新增结构，不表示这些文件目前已存在：

```text
zhiqiranxyz/apps/learn/
  package.json / vite.config.ts / tsconfig.json / tsr.config.json
  vitest.config.ts / vitest.integration.config.ts / playwright.config.ts
  tsconfig.node.json / tsconfig.test.json / Dockerfile / Dockerfile.worker / Dockerfile.converter / .env.example
  src/
    routes/                 页面、Server Routes；只调用业务服务
    features/               learner / teacher / manage / presentation / coach / evidence / assessment
    contracts/              Zod输入、分角色DTO、错误码；允许客户端导入
    server/
      auth/                 SSO验证、当前访问身份、个人课程授权及班级职责
      policy/               AccessService及数据库策略调用
      platform/             RDS事务与OSS服务端适配
      repositories/         学习应用专属数据访问
      content/              导入、清理、引用解析、目录校验
      publishing/           草稿检查、准备任务、提交发布
      downloads/            文件、媒体、材料包与个人成果网关
      learning/             个人进度、前置条件、目标及任务
      evidence/             提交、成果、反馈及导出
      assessment/           考纲、题库、练习、模考、报告、错题与规则补弱（拟建）
      coach/                受控上下文、反馈与下一步建议
      tools/                工具委托、tool运行引用与成果关联
      jobs/                 转换、复测到期、测评截止固化/纠错、教练反馈、清理与重试
      audit/                requestId、幂等操作、审计
    shared/                 页面布局与无业务权限的展示组件
  db/initialization/            learn_表、索引、约束、数据库函数、权限
  scripts/                  初始化、导入、作业进程、验证、变更影响分析及发布检查
  deploy/                   ECS 部署参数模板、Flow配置导出与部署清单；不含密钥
  tests/                    policy / integration / e2e / fixtures
  docs/                     运行手册、接口契约、验收证据
```

```mermaid
flowchart LR
  B[师生与管理浏览器] --> N[ECS Web / TanStack Start / Nitro SSR与API]
  N --> A[现有统一认证中心]
  N --> P[AccessService与分角色DTO]
  P --> D[阿里云 RDS PostgreSQL / learn_数据与事务函数]
  N --> G[下载网关]
  G --> P
  G --> S[阿里云OSS专用私有桶]
  W[ECS 独立 Worker / 后台作业进程] --> D
  W --> S
```

学习应用的页面、业务接口与下载位于同一Origin。建议部署为独立子域`learn.zhiqiran.xyz`，该域名属于待配置项；本地开发端口建议3030，实施前检查占用。页面启用SSR，业务跳转沿用TanStack Router，课堂翻页保留本地交互，不采用静态SPA容器承载受限内容。

后台作业与 Web 使用同一学习应用代码库，在 ECS 上按独立运行单元启动、监控和重启。常驻 Worker 生命周期独立于 Web。数据库任务表负责任务领取、租约、重试及幂等，页面请求中不运行 Chromium 或整包生成。源文件及完成产物进入私有存储，临时盘不承担唯一持久存储。

### 3.1 工具应用与共享执行域（拟建）

新增`apps/tool`，沿用相同Start/React/Nitro主框架，建议`tool.zhiqiran.xyz`及本地3040端口（均待配置）。工具Web提供同源页面/API；Tool Worker独立部署，代码同源，关闭网页不丢执行。工具目录`/`、`/prompt-optimizer`及其`/runs`、`/prompts`子页、`/document-qa`及其`/runs`子页、`/manage/tools`均属于tool。各工具页面以唯一routeBase组织，历史详情和资产详情也在对应前缀内。www仅有普通链接，旧`/api/skills/launch`在迁移时停止生产执行，不能留下模型代理或第二份账本。

拟新增`packages/tool-contracts`（公开DTO）、`packages/prompt-optimizer-adapter`（服务端core封装）及`packages/ai-execution`（共同派发/预算事务）。tool与learn分别执行工具/教练，但全部派发服从同一RDS `xyz_ai_*`账本与数据库函数；每个工具不另建配额计数器。优化引擎在Tool Worker内调用，无须另部署项目方MCP或仅为许可隔离增设服务。

工具清单的routeBase唯一且不得占用`/api`、`/internal`、`/manage`等保留路径；页面loader从清单绑定toolId，列表/详情/SSE/取消统一校验owner与expectedToolId。跨工具ID返回不存在/不可访问，面包屑、SSO回跳、结果链接和课程入口保持所属工具前缀。公共`/api/...`运行接口及共享Worker/账本继续复用，页面分组不拆出第二套执行服务。

`apps/tool/src/features`组织各工具原创页面，`src/server/tools`注册显式工具适配器，`src/server/runs`负责持久运行，`src/server/prompts`负责资产/版本，`src/server/jobs`负责领取/恢复，`db/initialization`管理tool数据定义。L2-F09-01先建立独立check/test/build、fixture/凭据隔离及零云出站，F09-03补齐分阶段runner并回归前两项；Web/Worker镜像及部署清单在F09形成。01已建立src/server下SSO/access/delegation/worker和共享tool-contracts，以及最小verify-local入口；02已实现src/server/persistence/configured-persistence、db/forward及packages/ai-execution正式事务/SQL；剩余领域由后续任务实现，03已交静态Docker/流水线与完整阶段runner，真实镜像/CI待I。详见[启动顺序与逐任务验收](./ZhiqiranXYZ学习应用开发实施计划.md#tool-startup)。

tool接入中央SSO、回跳白名单、Origin/CSRF与注销中继；不沿用www演示身份或可关闭鉴权开关。learn通过限定用户/操作/资源/有效期的可撤销委托调用tool，tool再次校验；浏览器只调用tool同源API，不转传长期token或信任浏览器userId。独立运行不需要课程、班级、目标；学习关联由F05/F08实现，关联失败通过run_id恢复，不重新派发模型。

学习关联固定`tool_run_id / artifactRef / contentDigest / submissionRevision`；artifactRef指向用户确认的具体输出步骤或不可变提示词版本，不引用“当前最新版本”。导师只读已提交成果走learn验证后签发的`evidence:read`短期委托，绑定actor导师、owner提交者、attempt/evidence、固定artifactRef、当前assignment与到期时间。tool通过learn的内部权限核验端点逐次检查提交仍有效、分配未撤销、引用一致，再检查本域所有权、删除状态与受限来源权限，仅返回该提交选中的内容和必要依据。草稿、未提交测试输入、其他版本和整段私有历史均不可读；导师不得据此编辑、导出全部资产或发起模型调用。缺少授权事实、服务不可达、撤销或删除均拒绝。tool本人API保持本人限制，授权导师经learn复核页面使用此内部读取能力，不新增导师浏览整个工具资产库的页面。

## 四 身份、权限及讲义隔离

L1-F01-02冻结的[授权、资料用途、任务证据、模型额度及内容更新契约](./execution/learn/L1-F01-02/attempt-01/contracts.md)细化本方案现行语义；真实环境与模型质量/性能按[移交清单](./execution/learn/L1-F01-02/attempt-01/handoffs.md)后续取证。

### 4.1 身份与业务角色分离

浏览器发起的受限请求由服务端调用统一认证会话接口，转发可信请求中的Cookie，核实`userId`、`sessionId`、有效期和撤销状态。认证失败或认证中心不可用即拒绝受限访问，不降级到演示身份。用户委托的内容处理与交付作业使用第十一章的限定委托，检查账号状态及当前业务权限；测评截止事实固化按第16.4节最小系统职责及事件顺序执行，不保存或续用过期浏览器Cookie；关闭页面不取消已确认的复测计划。学习应用不存密码，注册与登录继续由中央账号承担。线上自学用户持有效课程授权即可开始，不要求班级邀请；线下课程须有班级成员及对应课程授权。首版通过邀请、管理员配置权益或领取已配置免费的课程权益进入；免费领取仅建立本人授权，须幂等且不赋予其他课程、班级或工具权益。

SSO只证明“谁在访问”。`student`、`teacher`、`mentor`、`editor`、`publisher_admin`及受限的`operator`是学习应用职责；学生权益由个人课程授权或线下班级成员关系确定，教师及管理范围按课程/班级单独记录。mentor通过课程或指定提交分配取得复核权，不要求班级，不自动获得教师讲义或其他个人目标；operator默认只看汇总和运行元数据。不能把统一认证返回的`isAdmin`或全局`role`直接当成学习应用超级权限。校验身份的结果只在本次请求内复用，不跨请求正向缓存已撤销会话。

### 4.2 当前访问身份与双窗口

访问身份由服务端路由绑定：`/learn`固定学员，`/teach`固定教师，`/review`固定导师复核，`/manage`固定管理职责，`/ops`固定受限运营；相应API同样分区。请求体中的`role`、`userId`、`isAdmin`不能指定有效身份，`subjectId`与`classId`仅为待校验目标。公开介绍、工具说明及试看使用独立只读public路由，只返回已明确发布的公开DTO，不复用“无会话则忽略鉴权”的学员接口。

Server Function使用独立的RPC入口，不能从调用页面的URL、Referer或`beforeLoad`推断身份。分别导出学员、教师、导师、管理及运营函数，在各自服务端handler/中间件中固定`surface`并重新鉴权；传入AccessService的`surface`只能由该服务端封装创建。直接调用函数URL、伪造客户端context或绕过页面导航也须执行同样校验。依据[TanStack生产检查](https://tanstack.com/start/latest/docs/framework/react/guide/production-checklist)，页面跳转守卫不能代替数据端点保护。

同一账号可在两个窗口分别打开教师个人视图和学员投屏视图。两者使用同一SSO身份，但服务端分别计算权限，不使用一个会让所有窗口一起升权的全局“当前角色”变量。教师的学员视角预览需先证明对目标班的授课权，再按该班学员的过滤规则返回DTO；预览不创建学员成员或下载许可。

### 4.3 统一AccessService

所有页面Server Function、API、预览、文件、ZIP及后台执行时的交付校验统一调用：

```ts
authorizeAndRead({
  verifiedUser,                 // 服务端SSO验证结果
  surface,                     // 路由固定：learner / teacher / reviewer / management / operator
  action,                      // read / play / preview / download / submit / review / release / approve / publish
  subjectId, learningContext, resourceId, // learningContext按动作需要；personal时subjectId可空
})
```

`learningContext` 是服务端确定的判别联合：`self_paced { enrollmentId }`、`cohort { enrollmentId, classId, teachingSessionId? }`或`personal { goalId?, toolRunId? }`。前两者从课程授权读取，personal用于没有课程的独立工具与个人实践目标，按用户所有权和工具权益判断，不创建虚拟课程授权。personal请求引用课程资源时仍逐项校验真实课程授权，不因拥有目标而放行。班级目录可不指定课次，读取课次材料或发放等动作则必须有合法授课实例。自学请求禁止通过伪造班级获得额外材料；班级请求检查成员及相应实例。SSO的`sessionId`与教学课次`teachingSessionId`分开命名，二者不可混用。

上述学习上下文用于本人学习及受委托的学习动作，不要求教师、编辑或审批人为履职创建学员授权。教师讲义与管理动作从目标资源推导课程及职责范围；课堂操作另外核验目标班级/课次。导师复核从获分配的attempt推导提交者的学习上下文，不能把导师本人授权当成学员授权，也不能借导师职责调用其所有私人目标接口。前台传入的身份、课程、enrollment或attempt均只是定位参数，不能替代服务端关联及所有权校验。

`AccessService`在同一读取范围内检查当前授权、发布内容、目录路径、文件哈希及审批。自学分支校验个人前置条件与个体提示开放条件；班级分支校验课次及环节；personal分支校验目标、作品和运行的用户归属及相应工具权益。不存在全局“没有班级就拒绝”或“无班就全部放行”的分支，返回结果均为当前上下文允许的最小数据。权限条件的权威实现放在统一数据库策略函数中，其他接口不得各写一套“教师或管理员即可”的快捷判断。TS与数据库共享一份策略用例表做契约验证。

| 当前身份及动作 | 核心条件 | 返回内容 |
| --- | --- | --- |
| 线上自学阅读 | 会话、个人课程授权有效，当前已发布学员内容、合法引用及个人前置条件满足；无需班级或统一开班时间 | 学员正文、视频、练习与个人条件已满足的提示；不含教师原件 |
| 线下学员阅读 | 会话及成员有效、科目关联、当前已发布学员内容、合法可见引用、课次/环节已开放 | 学员课件、指导、已开放讲评与素材元数据 |
| 学员下载 | 分别满足上述上下文，且当前文件哈希和全部审批条件匹配 | 同源下载响应；不含讲义或教师原件 |
| 独立工具与个人目标 | 有效身份及本人目标/运行/作品归属；新执行另验工具权益与额度，课程引用另验真实授权。已有原创成果读取不要求工具权益仍有效 | 本人运行、个人实践记录与可保留成果，不要求课程或班级 |
| 导师复核 | 当前mentor职责及覆盖该课程提交或指定attempt的有效分配；仅已提交且未删除的证据 | 待复核提交、必要评价依据、已授权反馈；不开放私人草稿、其他目标或教师讲义 |
| 运营查看 | operator的汇总/故障元数据能力 | 用量、队列状态与错误标识；正文访问需独立且有范围的授权 |
| 教师讲义阅读 | 当前教师身份、所授科目授权、当前已发布讲义；草稿或隐藏内容另需预览权 | 当前授权讲义正文 |
| 教师课前下载 | 教师授课或预览范围有效、当前文件获准向教师下载 | 可在学员课次未开放前获取；完整讲义默认禁止 |
| 教师开放/发放/停止课次 | 当前教师职责、目标班级授课绑定及科目均有效 | 仅改变目标授课实例；科目教师身份不授予操作同科目所有班级的权限 |
| 管理维护/预览 | 当前管理职责与科目范围有效 | 草稿、教师资料的受控维护内容；不自动授予教学下载 |
| 下载审批与发布 | 当前管理职责分别含`approve_download`或`publish_content` | 操作结果和审计ID；审批不能将教师原件变为学员材料 |

### 4.4 讲义保护

讲义与学员课件作为不同`content_item`保存，不能在一份完整教学JSON下发到浏览器后再按角色隐藏。`LearnerLessonDTO`没有讲义正文、讲义目录项、对象存储键、教师备注或完整答案字段；教师和管理DTO另行定义。

独立学员版答案、讲评、更新提示也不能只控制其附件：课件页、内联正文块、步骤提示、缩略图和复制文本都绑定条件，学员DTO在序列化前按线下课次或线上个人前置/提示条件过滤。未开放内容不预先下发给前端再折叠显示，教师原件也不能借一个已开放学员块进入页面。

讲义正文保存在数据库受限字段/记录，导出文件在私有存储，不放`public/`、客户端静态导入、Vite glob、站点搜索索引或预渲染输出。对Markdown图片、链接和附件做引用重写，受限文件一律走学习应用接口；教师源稿目录不整包部署为静态文件。

管理预览可以维护讲义，但管理身份不能直接下载教学讲义；需要以获授权教师身份且通过下载审批获取。学员演示可表达相同知识点，但必须是主编确认的独立学员发布物，不能把教师讲义或D16教师Word改名后发放。

讲义响应及受限页面使用`Cache-Control: private, no-store`，不保存正文到LocalStorage、IndexedDB或Service Worker。身份切换、退出和页面从后台恢复时先清理受限视图，再验证新请求；浏览器前进后退缓存恢复同样重新鉴权。教师备注仅存在个人窗口，投屏窗口按学员数据请求。

## 五 数据模型与约束

学习域表及函数使用`learn_`前缀，SQL由`apps/learn/db/initialization`维护；工具域`tool_*`由`apps/tool/db/initialization`维护；共同执行域`xyz_ai_*`及其事务函数由`packages/ai-execution/db`维护。各域SQL均由显式、独立管理身份按本期清单部署到同一RDS业务库；应用运行角色只获对应域及明确共同函数权限，不相互拥有任意写权。原`fde_`仅为旧设计命名，本次没有已部署FDE表需要迁移。学习应用只保存统一认证的`user_id`引用，不以未确认的外部认证平台表结构建立跨系统外键。

| 数据组 | 表及主要字段 | 关键约束 |
| --- | --- | --- |
| 科目 | `learn_subjects(id, title, current_digest, updated_at, access_epoch)` | 科目仅一套当前发布内容；digest用于一致性检测，epoch用于权限失效，不提供历史查询 |
| 授课范围 | `learn_subject_grants(user_id, subject_id, role, capability, expires_at, revoked_at)` | 当前职责逐项检查；编辑、审批、发布权限分开 |
| 班级 | `learn_classes(id, subject_id, offering_id, status, alumni_access_enabled, access_until)` | 关联同课程的offline_cohort交付安排；没有内容版本或历史包字段 |
| 班级授课 | `learn_class_teachers(class_id, user_id, expires_at, revoked_at)` | 操作课次须同时满足当前班级授课绑定及科目教师职责，不能仅凭科目教师角色发放到其他班 |
| 成员 | `learn_memberships(class_id, user_id, status, access_until)` | 班级政策与个人授权均满足才有效；单独停用优先 |
| 课节与目录 | `learn_lessons(subject_id, id, course_code, content_format, metadata)`；`learn_nodes(subject_id, id, parent_id, lesson_id, item_id, sort_key, hidden)` | content_format为video/text/mixed；course_code为课程内可选编号；稳定ID，目录无环，隐藏祖先使路径不可见；FDE保留原D/T/C/F编号 |
| 内容 | `learn_content_items(id, subject_id, kind, audience, current_body, body_digest, source_ref, teacher_only, editorial_state, teaching_checks, site_state)` | 原件强制教师分类；学生材料独立ID；正文块可独立绑定阶段条件；编辑、教学验证及网站发布状态分开，不互相推导 |
| 统一使用条件 | `learn_access_bindings(id, subject_id, access_scope, offering_id, delivery_mode, node_id, lesson_id, target_kind, item_id, block_key, asset_id, purpose, release_mode, stage_key, personal_condition, condition_digest, release_nonce)` | 用target_kind区分内容、正文块和文件；学员使用的access_scope为learner_delivery，offering必填且属于同科目、mode匹配；仅教师/管理资料可用course_role范围，此时offering/mode为空并检查课程职责，不能给学员使用。线下才允许stage_key；线上personal_condition不含班级/日期。无额外前置用显式空条件表示，不能借NULL跳过整个鉴权 |
| 文件 | `learn_assets(id, subject_id, classification, current_sha256, object_key, source_asset_id, mime, size, state)` | 每科目维护逻辑资源及当前引用；原始字节校验；替换发布退役受影响批准；不覆盖同一对象键 |
| 当前/候选下载条件 | `learn_download_targets(id, asset_id, binding_id, audience, purpose, condition_digest, approval_nonce, state, candidate_job_id)` | 按当前/候选状态隔离；每个文件使用条件及受众只有一个有效目标；文件替换时更新其全部目标nonce，单条条件变化只更新受影响目标 |
| 审批 | `learn_download_approvals(id, target_id, asset_id, binding_id, file_sha256, subject_id, audience, purpose, condition_digest, approval_nonce, status, reviewed_by, reviewed_at, review_note)` | target_id关联审核目标；新记录默认pending；只接受当前有效批准及全部匹配条件；已失效记录不因旧哈希再次出现而复用 |
| 课次 | `learn_sessions(id, class_id, lesson_id, state, opened_at)` | 同D编号可有多个授课实例；新的实例不继承手动发放 |
| 手动发放 | `learn_releases(session_id, binding_id, condition_digest, release_nonce, state, released_by, released_at, idempotency_key)` | `binding_id`引用统一使用条件；约束防止重复成功发放；新有效条件不能采用已退役的旧发放 |
| 草稿 | `learn_subject_drafts(subject_id, payload, draft_digest, edited_by, updated_at)` | 每科目一份可编辑工作稿；不供班级选择；并发编辑用摘要检查，冲突返回409 |
| 发布与作业 | `learn_publish_jobs`、`learn_jobs`、`learn_package_jobs` | 发布准备、文件转换、ZIP任务分开；幂等、租约、重试；不得作为历史课程目录 |
| 材料包清单 | `learn_package_entries(package_id, asset_id, file_sha256, binding_id, condition_digest)` | 保存生成依据；交付时逐项检查当前状态，不能仅校验包本身曾批准 |
| 派生产物依赖 | `learn_artifact_dependencies(output_asset_id, source_kind, source_id, source_digest, binding_id, release_nonce, recipe_digest)` | 覆盖每个PDF、DOCX、预览及复合文件；源正文、文件或条件变化后，旧产物即使字节及批准记录未变也不能继续交付 |
| 私有对象登记 | `learn_storage_objects(object_key, owner_scope, owner_id, sha256, size, state, ready_at, delete_after)` | owner_scope区分课程和个人；准备完成由服务端核验，个人上传/导出无需subject_id或教材审批。回收检查所有合法引用及恢复期，不以某一科目已替换为删除依据 |
| 审计 | `learn_audit_events(request_id, actor_user_id, surface, subject_id, action, target_id, result, occurred_at)` | 记录审批、发布、发放及拒绝；不记录讲义全文、密码、密钥或学员业务文档 |

线下引用的`release_mode`区分`inherit_lesson`与`manual_stage`：前者适用于普通章节、课件、指导及初始材料，后者适用于异常卡、更新卡、答案和讲评。线上引用使用`self_paced_prerequisite`或`self_paced_after_attempt`，分别检查同一enrollment内的个人前置条件或当前尝试已提交/已反馈等明确条件；不能套用教师统一发放日期。`course_role`范围使用同名release_mode，只适用于受限教师/管理使用，不包含学员发放条件；不能通过换范围把教师原件转成学员材料。`personal_condition`仅允许已发布的任务ID、所需结果、帮助限制与当前attempt绑定，不能执行稿件表达式，也不能查询另一用户、另一授权或另一交付方式的通过记录。条件变更须重新校验依赖及下载目标。相同内容用于两种学员模式时建立不同使用绑定，各自审核，教师资料分类保持不变。内容新增默认草稿，分类与条件复核后才可发布；默认草稿不能凭父章节已开放被读取。

编辑状态沿用母稿口径，`teaching_checks`保存验证类别、证据引用、确认人及结果；`site_state`区分受限预览、内部试用、正式发布及撤下，工作稿另存。内部试用须额外具备科目`trial_access`能力，仍按交付模式检查个人授权或班级成员以及角色/阶段条件，普通课程授权或班级成员不自动获试用权。管理预览按管理职责判定。安全与角色策略、材料批准、依赖及执行边界的前置检查通过后，可以向指定内部测试账号发布试用候选，不要求先完成依赖该候选的完整E2E、真实试点或平台总验收；真实目标用户的受限试点另须在对应P阶段通过性能和安全准入后启动。转正式时由负责人确认同一冻结候选及本期releaseScope所需的功能、教学、性能和试点证据，发布事务检查候选摘要及确认范围；内容变化后重验受影响项。不能由导入成功或构建成功自动推进；课程编写G1未通过的FDE三样章维持内部试用，该教学关口不同于已停用的旧工程Gate。编写Gate、哈希等字段仅供教师/管理及协议校验，学员界面不展示内部复核数据。

内联提示和答案使用稳定`block_key`，不能用数组位置、页码或是否有附件代替。正文解析为带条件引用的结构块，服务端完成块级过滤后才渲染或序列化；所有模式及派生产物均复用这些条件，不能出现附件锁住而课件、提示词复制或缩略图已透露答案的路径。

`condition_digest`使用规范化字段计算，至少包含课程、access_scope、课节、资料分类/受众、用途、release_mode和内容依赖稳定ID集合。learner_delivery另含offering、delivery_mode及该模式的条件：线下为stage_key和课次用途，线上为完整personal_condition及引用的前置/评价规则摘要；course_role另含所需职责/能力范围，不虚构班级或个人授权。自学摘要不要求教学日、class_id或session_id；不能遗漏个人条件后沿用旧许可。不包含标题、显示排序或更新时间。文件SHA另行绑定下载批准，不把字节修订一概当成发放环节变化。改名和同用途内排序不会重置发放；变更范围、模式、个人条件、受众或教学环节使受影响条件失效。节点隐藏、成员/个人授权有效性另在每次访问时判定，不能仅凭digest相等放行。

摘要相等不是旧授权恢复的依据：文件或审批条件替换发布时生成新的`approval_nonce`并退役受影响批准；用途、受众、阶段或案例实质变化时生成新的`release_nonce`并退役旧发放。即使条件从A改为B后又改回A，旧记录也不能复活，必须重新审批/确认。普通文字纠错及排序可保留有效发放，案例替换必须由主编标注为实质变化。nonce仅用于授权失效，不是内容历史版本；隐藏后恢复仍按原有效条件判断，不无故重置其他合法引用。

课程查询按科目和当前访问范围限定；个人目标、成果与工具运行查询按已验证用户及相应个人上下文限定，不强制存在科目。数据库为节点父子、班级—科目、课次—教学日及引用—素材设置外键/复合约束，并建立成员、授权、目录、审批条件、发放幂等键和任务租约索引。素材索引中的业务“提供角色”只记录来源，不映射成网站角色。

### 5.1 数据库访问与事务

普通受控CRUD可复用`@zhiqiran/platform/relational-server`的参数化SQL适配器。多表原子操作在学习应用服务端使用`@zhiqiran/platform/database`的`withPlatformTransaction`，并在同一事务连接上传递可信用户上下文和执行查询；也可在该事务内调用受限数据库函数。不新增供应商HTTP数据库RPC适配器。

建表、索引、函数及RLS首次初始化通过独立CLI使用`DIRECT_DATABASE_URL`执行；正式库仅适用于L1确认的空新库，后期如新建隔离测试库，须另行登记测试目标及空库状态，不推导正式库可重建。学习应用SQL留在应用目录，共享结构沿用平台`initialization`定义；不转移旧环境数据、不建立数据库迁移历史表。DDL管理身份与Web/Worker业务身份分离，运行进程不持有初始化凭据；真实RDS的权限和事务验证在对应I阶段执行。

分期内的数据结构演进属于本计划必须交付的工作，不能留作未定义的“上线后另行设计”。L1-F01固定预置后续已知对象或兼容前向增量的方案。L1正式发布后，L2/L3不得重跑新库初始化：当期F交付可重复执行、显式检查现有结构与前置条件的兼容前向SQL及本地功能验证；结构不匹配时拒绝，不用`IF NOT EXISTS`掩盖错误。I验证已发布业务数据、授权、任务与审计保全，以及新旧应用兼容，使用独立管理流程显式实施批准的增量；执行文件摘要及结果记入阶段回执，不新增迁移历史表。P才实测相关发布/恢复时限。禁止Web启动或日常流水线自动DDL、清库、重新初始化或回退权限；应用代码回退须兼容已前向更新的结构，不通过删除新数据或恢复旧授权实现回退。

普通CRUD限于适用的工作稿和非原子状态查询等操作；当前发布正文、目录、当前文件引用、授权、审批和发放的变更均须通过指定事务函数，不能用通用表更新绕过发布或授权检查。浏览器不接触这两类数据库客户端。

发布、发放、审批、文件替换及一致读取使用同一PostgreSQL事务连接，或调用固定白名单函数，如`learn_publish_subject`、`learn_release_material`、`learn_review_download`和`learn_resolve_access`。事务内完成多表校验、行锁、写入和审计，失败整体回滚。

浏览器不连接RDS，对`learn_`表不提供直接读写入口。数据库账号按职责授权，敏感数据库函数显式检查可信服务角色和已验证SSO操作者，固定`search_path`；缺少操作者上下文时拒绝。RLS与事务局部上下文配合服务端AccessService，不能信任浏览器自报用户；真实权限效果留待RDS集成验证。

### 5.2 交付模式与无班自学模型

`learn_subjects`在平台语义中对应课程；保留subject字段名避免与原课堂契约混淆，但不得将“科目”理解为仅有FDE。交付模式与内容类型独立：`self_paced_online`、`offline_cohort`分别对应线上自学与线下班级，`online_cohort`留待后续需求，不作为首版公开选项。

| 数据组 | 拟建实体 | 关键约束 |
| --- | --- | --- |
| 交付安排 | `learn_offerings(id, subject_id, mode, state)` | 自学安排无统一开班日、结班日或班级进度字段；公开发布时间只决定内容能否访问，不是学习排期 |
| 个人课程授权 | `learn_enrollments(id, user_id, offering_id, class_id, status, valid_from, valid_until, revoked_at)` | self_paced_online时class_id必须为空；offline_cohort时必须关联同一课程/交付安排的班级。有效期属于个人权益，不等于班级时间 |
| 前置关系 | `learn_prerequisites(subject_id, offering_id, target_id, prerequisite_id, required_outcome, rule_digest)` | 校验同课程/交付安排合法引用与无环，按当前个人enrollment读取结果；条件为指定练习通过、必要基线完成或指定成果提交，不接受其他用户、班级完成率、开班日期或仅观看/勾选作为能力练习替代 |
| 个人进度 | `learn_progress(enrollment_id, user_id, lesson_id, position, participation_state, revision, updated_at)` | 唯一键为个人授权与课节；服务端核验enrollment所有者；无班自学记录没有class/session外键依赖 |
| 媒体 | `learn_media(asset_id, lesson_id, purpose, duration, caption_asset_id, processing_state)` | 视频、字幕与封面分别受引用条件约束；processing_state为就绪前不得正式发布，播放权不自动授予下载权 |

同一用户可同时拥有某课程的自学授权和线下班级授权，界面明确正在使用哪种学习上下文；不得按全部授权取并集，让自学路径提前读取线下异常卡。首版不自动抵扣跨模式能力：同一作品可由用户主动引用为另一任务的参考证据，但重新判断新要求，不复制“已通过”状态。每个自学安排中同一用户最多一条有效授权，使用明确的部分唯一索引处理`class_id IS NULL`，不能依赖普通NULL唯一约束。课程目标关联一个授权；独立工具用户可创建不关联课程的个人实践目标，`goal.enrollment_id`为空，不创建虚拟课程/班级。跨课程自动目标规划留待后续范围。

线下enrollment引用该用户的有效membership和同班交付安排，两者任一撤销即停止该线下权益；不允许只撤销成员而留一条可绕过班级的授权。自学enrollment完全不依赖membership，线下班级结束或撤销不会自动撤销该用户另行取得的自学权益。

先决条件只读取当前用户、同一enrollment及指定任务的已确认结果，发布时明确判定器类型：提交型只判断有效提交；确定规则型由已发布的可执行规则判定；导师型由有效分配的导师按评价依据确认。观看进度、自查勾选、AI建议和初评均不能直接写能力`passed`。首版不提供通用管理员强制通过或隐含豁免；导师纠错以新的复核记录保留证据和理由。人工复核按个人提交处理，不能等待全班统一批次。用户满足条件后即可继续，其他学员加入或进度不改变该结果。

修改前置关系须发布前检出环、自引用与已隐藏的必需节点；校验图同时包含课节可见条件、任务说明、必要输入和结果依赖，验证从自学入口可达。即使任务边本身无环，基础任务说明或输入若被“先通过本任务”的课节条件锁住，也必须阻断发布；不能把不可完成的前置留给学员。更新后保留历史成果，在个人页面说明新增或变化的条件。过去完成的阶段不静默抹除，尚未开始的进阶尝试按当前明确规则判断。尝试创建时固定任务要求、标准与辅助规则的摘要及受控快照；实质更新影响进行中尝试时置为`change_pending`并保存本人草稿，展示变更。用户可归档旧尝试，或确认把草稿带入按新标准创建的新attempt；旧attempt标`superseded_due_to_update`，不计失败、不覆盖旧要求。已完成成果保留原结论，必要时标需补充验证；任务标准变化导致不可比时说明，不伪造与原复测等价。快照始终不赋予继续访问已撤销教材的权利。

### 5.3 个人目标与证据模型

| 数据组 | 拟建实体 | 关键约束 |
| --- | --- | --- |
| 学习目标 | `learn_goals(id, user_id, enrollment_id, objective, success_criteria, time_budget, state, revision)` | enrollment_id可空，支持独立工具用户的个人实践目标；用户独立管理，修改目标与边界留记录，不改变课程权限 |
| 基线 | `learn_baselines(id, goal_id, attempt_id, allowed_assistance, observed_gap)` | 基线引用原始尝试；未完成也是结果，不用生成内容伪装起点 |
| 任务与尝试 | `learn_task_templates`、`learn_task_attempts(id, goal_id, user_id, enrollment_id, template_id, requirement_snapshot, rubric_snapshot, assistance, state, revision, submitted_at)` | 课程尝试固定同属本人的goal/enrollment/template；personal尝试的enrollment/template可空。创建即固定上下文和标准，不能通过事后更换goal授权迁移通过结果；提交后修订新建尝试或成果版本 |
| 成果与来源 | `learn_evidence(id, user_id, goal_id, attempt_id, tool_run_id, tool_artifact_ref, submission_revision, artifact_kind, object_key, source_refs, content_sha256, created_at)` | attempt可空，直接工具结果可只关联同属本人的tool_run和可选goal；不强制虚构课程作业。引用存在时执行所有者与上下文一致性约束；链接不可访问时不能声称已核验 |
| 导师分配与队列 | `learn_mentor_assignments(id, mentor_user_id, subject_id, attempt_id, capability, expires_at, revoked_at)`、`learn_review_queue(attempt_id, assignment_id, submitted_at, due_at, calendar_id, state, escalated_at)` | 分配明确课程提交或单个attempt范围，至少一项范围有效；仅访问已提交证据和相应评价依据，无班级依赖。按个人提交计算两个工作日时限，使用公布的工作日历，超时交负责人；分配撤销即时影响读取/写入 |
| 反馈与复核 | `learn_reviews(id, attempt_id, reviewer_type, reviewer_id, criteria_result, evidence_refs, visibility, status, supersedes_id)` | 规则检查及AI初评可立即以明确标签向本人呈现；要求人工确认的结果仍待导师，不把所有反馈统一等待教师发布。教师公开反馈与内部备注分别存储，纠正追加记录 |
| 教练状态 | `learn_coach_states(goal_id, revision, confirmed_facts, current_gap, next_action, source_refs)` | 每项事实绑定成果/反馈，模型摘要不覆盖原件；可由用户纠正，更新使用revision避免并发丢失 |
| 复测 | `learn_retests(id, user_id, goal_id, source_kind, source_attempt_id?, source_assessment_id?, target_kind, task_variant_id?, question_set_ref?, due_at, timezone, state, revision)` | 来源为实践task或客观assessment，两种源外键按source_kind互斥，必须同人且学习上下文一致；课程来源校验同一enrollment，personal task允许源与目标的课程上下文均为空；目标按target_kind绑定实践变式或获准练习题组。每人独立到期，不引用班级开课日；待重排仍占当前首次计划唯一性，确认后更新同一计划与revision |
| 站内待办 | `learn_notifications(id, user_id, event_kind, event_id, event_revision, state)` | 唯一键约束用户/事件/修订；提醒不是复测完成；首版不自动发送外部渠道 |
| 工具私有附件（tool所有） | `tool_assets`、`tool_storage_objects` | tool保存问答上传的所有者/格式/大小/SHA-256/私有键、引用与清理状态；上传、读取、删除网关及回收由tool负责，提示词首期不接附件；课程资料仍属learn，只存受控source ref |
| 工具与运行（tool所有） | `tool_definitions`、`tool_entitlements`、`tool_runs(id, user_id, tool_id, operation, config_digest, idempotency_key, state, input_refs, output_refs, usage, error_code)`、`tool_run_steps`、`tool_run_events` | 运行可无课程/任务关联；关联任务时核验同一用户与当前权限，生产运行不得以mock或prompt-preview充数 |
| AI请求、派发及账本 | `xyz_ai_requests`、`xyz_ai_dispatches`、`xyz_ai_dispatch_attempts`、`xyz_ai_usage_ledger` | 工具与教练均关联权威请求记录；区分用户请求、实际派发与成功次数/成本预留结算，持久保存幂等键、类别、日界、截止时间及租约代次。请求预留、派发上限和费用预算以数据库事务/锁原子判定，Worker重启不能重置计数或丢失未知消耗 |

新增`tool_prompt_assets / tool_prompt_versions / tool_prompt_test_cases / tool_prompt_comparisons`保存私有资产、不可变版本、变量、A/B条件和结果；所有者、来源依赖及删除状态在每次读取/再用/导出检查。learn 的 `learn_tool_evidence_links` 保存本人确认的固定引用，含运行 ID、版本、生命周期代次和摘要。提交时同一引用纳入证据摘要。原输出及独立人工修订由 tool 保存，导师读时由 tool 回查当前分配及引用。现有数据使用前向兼容迁移。共享xyz_ai_*的DDL由共同执行域维护，tool_*由tool维护，learn_*由learn维护，运行角色仅获对应表及受控共同函数权限。

成果本体与课程受限资料分开存储和分类。个人原创作品、已向其开放的反馈和学习状态按平台PRD保留与导出；任务快照附带的教材原文、模板、教师资料和评分答案继续按当前资源权限过滤，不因保留证据而放宽。导出按条目保留来源及限制说明，无法分离的受限原文不进入成果包。

个人上传有独立learner接口，检查所有者、配额、格式、体积与用途；课程教材上传仍使用管理接口和发布审批。个人上传不得写入课程发布目录或自动成为同班可见材料。删除或保留期清理采用明确状态，处理对象、引用、工具输入和派生产物；个人目标暂停、课程到期、账号删除的不同处理按平台PRD执行，不共用一个“班级归档即清空”逻辑。

生命周期按已上线数据域逐期交付。L1接入统一账号停用/注销及其事件，处理学习应用负责的班级成员、可识别操作记录、本人可导出数据和30天恢复/清理；日志最小化与90天保留、30天备份及恢复不复活授权从L1即生效。L2由learn扩展成果、由tool扩展运行/提示词资产/测试及临时上传，L3扩展教练对话，复用同一注册表和清理管线，不因未来模块尚未实现而推迟当前数据域的处理，也不代为删除其他应用负责的数据。

成果比较由服务端返回当前可访问的首版、修订、复测和迁移引用及其条件，界面展示来源、辅助程度、评价条件和具体差异。可比文本/结构化记录提供差异视图；无法安全自动比较的附件提供受控并列查看及差异说明入口，不伪造语义差异。删除或撤权条目标为缺失，标准/材料不可比时解释原因，不据此自动宣称能力提升。L2-F05先以既有记录和契约样本实现，L2-F06产生复测/迁移记录后接入，F08/I02验证完整链路。

文件限额按用途执行，不用一个上传入口的限制覆盖全部业务：个人成果允许文本、Markdown/TXT、PDF、DOCX、PNG/JPEG、CSV/JSON及小型示例源码，单文件20 MiB、单次提交100 MiB；资料问答工具仅接收第15.4节的文本输入，上限更小。课程教学素材与媒体使用独立发布限额及审核流程，原FDE实训文件保持原格式。个人源码和结构化数据仅保存，不执行；无法安全预览时只显示元数据。上传完成并校验后才创建可提交成果，未完成、失败或已删除对象不可被提交引用。

个人内容保留策略落实为状态与清理作业：账号有效期间保留学习状态、提交、已开放反馈与保存的工具结果；未提交草稿保留至用户删除或注销，孤立临时对象7天后清理。用户删除成果后立即从常规页面、模型上下文与导出排除，30天恢复期后清理主存储；关联比较标记证据缺失，不能继续显示可验证链接。账号确认注销后立即停止处理，30天恢复期后清理个人内容与可识别学习记录。原始教练对话及最少必要故障/用量/操作记录默认90天；用户删除原始对话不自动删除另行确认的学习状态和已提交成果。

运行备份滚动保留30天，数据在备份自然到期后完成清除。清理与恢复须保留独立的删除/撤权标记，恢复旧备份后先重放它们，不能复活已删除作品、已取消计划或已撤销资源。恢复期内恢复的个人内容仍检查当前授权；首版无公开作品分享功能，仅按规则导出交付。

## 六 下载审批与私有交付

### 6.1 审批对象及流程

本节下载审批适用于平台发布的课程教学文件。用户原创成果、自己的工具结果及个人记录导出按所有权、保留与依赖过滤规则交付，不要求管理员逐件批准；其中附带的受限教材原文仍须剔除或满足原资源当前条件，不能借成果导出绕过课程权限。

审批指纹由`assetId + bindingId + fileSha256 + subjectId + audience + purpose + conditionDigest + approvalNonce`规范化计算。管理员在当前管理入口预览、批准、拒绝或撤销；服务器核对文件状态和教师专用分类，审批及审计在同一事务提交。完整讲义初始为禁止下载，即使批准也只能向授权教师提供。

文件变更、受众、用途、科目或环节变化产生新待审条件；草稿中的新文件先存在私有准备区，不影响线上旧文件的有效许可。提交替换时更新当前引用，旧批准不匹配即禁止新文件下载，不再向部分班级回发旧文件。新PDF/DOCX导出件单独审批；ZIP只组合已批准原件与清单，不借母稿批准推导导出件批准。

需要新增或替换的候选文件/条件，其目标`approval_nonce`在准备阶段生成，审批针对该候选哈希、条件及nonce；提交时原子激活同一个目标nonce并退役旧许可，不能提交后再随机生成另一个值。文件及全部条件未变时沿用当前有效目标、nonce和批准，普通排序或改名不触发重审。批准、拒绝、撤销及条件变更的有效记录选择由事务控制；禁止从历史审计中按“任意approved且哈希匹配”寻找放行依据。

nonce的当前值由`learn_download_targets`按文件、使用绑定及受众维护；替换文件影响该文件的全部审批目标，修改一条用途/阶段条件只退役对应目标。不能用资产上的一个全局nonce无故重置其他合法引用，也不能跨引用套用较宽松的批准。

候选目标关联固定的发布准备任务及工作稿摘要，其新节点/绑定先在候选payload中校验，不能要求它们提前成为线上可读记录。审批通过仅表示该候选被批准；发布事务再次验证候选图并建立当前外键关系，原子激活目标。学员/教师教学下载只接受当前状态目标，不能借候选批准访问尚未发布的材料；受控管理预览使用独立路径。候选失效后其批准不迁移到另一准备任务。

### 6.2 文件网关

浏览器只持有`/api/learner/.../assets/:id/download`或`/api/teacher/.../assets/:id/download`等学习应用地址。每次GET、HEAD、Range和重新下载都重新核对会话、当前文件及许可，不能先返回304或存储重定向再鉴权。

网关通过服务器身份取得私有对象并流式返回；存储临时URL如为内部取流所需，仅在服务端使用，不返回浏览器、不写日志。下载响应使用`Content-Disposition: attachment`、安全文件名、正确长度/类型、`X-Content-Type-Options: nosniff`和`private, no-store`；支持可验证的单范围请求与取消，不在内存中一次加载大文件。第15.1节的媒体播放使用独立play用途及响应，不能被此附件响应配置强制变成下载。

权限撤销已提交后，新请求必须拒绝；已在此前获准并开始传输的响应不宣称可以远程撤回。不存在或无权获取时不返回对象存储键、源文件路径或完整错误栈。内部取流仅允许配置的存储域名和对象ID，不能让客户端提供任意URL。

OSS存储采用专用私有Bucket，Bucket ACL为`private`，Object ACL继承私有权限，并在Bucket级开启“阻止公共访问”。RAM Policy与Bucket Policy仅授予指定服务身份及业务前缀，禁止匿名策略；运行身份不能修改桶ACL、公共访问阻止配置或Bucket Policy。权限配置依据[OSS访问控制](https://help.aliyun.com/zh/oss/user-guide/permissions-and-access-control-overview)与[阻止公共访问](https://help.aliyun.com/zh/oss/user-guide/block-public-access/)。

共享适配器已位于`zhiqiran-shared/packages/platform/oss-node.ts`，SSR经`@zhiqiran/platform/oss`使用，Node Worker经`node-entry`使用；采用固定版本`ali-oss@6.23.0`与`@alicloud/credentials@2.4.5`，根及components锁文件同步。学习应用在`server/platform`接入该适配器并承担业务授权，当前仅完成共享层与本地模拟测试。接口至少包括`putObject`、`headObject`、`getObjectStream`、`deleteObject`和分片中止；业务层只保存`storage_provider=aliyun_oss`、Bucket、对象键、SHA-256及大小，不保存签名URL。共享票据描述器不用于OSS业务接入；适配器存在不代表学习应用网关或真实OSS已经验收。

Web及可信作业调度进程使用独立、最小权限的服务身份和可刷新的STS凭据，均不向浏览器发放OSS凭据。ECS 工作负载身份接入代码须先受控验证，真实取得、刷新和隔离在 L1-G-I 前验证。共享适配器支持实例角色，Learn 当前使用的真实凭据桥接仍是 SAE OIDC。Web按所需前缀授予读取和受控上传权限，作业身份按输入/输出范围授权，删除权限仅交给执行引用重检的回收身份；不直接使用全量OSS管理权限。角色及临时凭据接入参考[OSS Node.js凭据配置](https://help.aliyun.com/en/oss/node-js-configure-access-credentials)。作业委托仍按任务记录限制输入与用途；PDF/DOCX转换容器只接收已核准的本地输入，不获得OSS凭据或实例元数据访问能力。

课程资料上传先经过学习应用管理接口校验身份、用途、MIME和大小，再由服务器写OSS；个人成果上传使用第5.3节的独立learner接口。首版不提供浏览器直传、下载签名URL或302跳转。Node SDK读取私有对象的流经同源下载网关返回，HEAD与单Range也先执行AccessService，再取对象元数据或范围流；取消请求同步关闭上游流。实现依据[OSS Node.js流式下载](https://help.aliyun.com/zh/oss/developer-reference/streaming-download-2)。RAM鉴权不替代课程下载审批。

单次上传使用新的不可变对象键，源文件及派生件保留服务器计算的SHA-256；OSS ETag仅作对象标识/条件校验，不能一律当成文件内容哈希。数据库发布事务只引用准备完成且哈希固定的对象，外部OSS写入不纳入数据库事务。

由于OSS签名URL在有效期内由持有者使用，本方案不将它作为要求逐次检查当前许可的下载入口；否则无法保证课程权限撤销后的下一请求立即拒绝。[官方访问说明](https://help.aliyun.com/zh/oss/user-guide/block-public-access/)说明了签名URL的持有者访问特性。受限讲义、学员材料、预览图片和ZIP均不配置公共CDN回源或公共静态托管；已有站点公共资源使用单独桶/前缀和独立策略。

### 6.3 预览与材料包

未获下载批准的PDF/Word不通过预览端点下发原文件字节。确需在线展示时，产生符合角色与教学条件的网页内容；教师讲义只在教师或受控管理入口展示。新学员版讲评是独立发布物，D16教师Word原件不进入学员预览和ZIP。

审批人必须能在批准前检查候选原件：管理预览任务读取固定哈希的私有PDF/DOCX，分别产生逐页图片或经清理的HTML/受控图片，由管理预览网关逐次鉴权返回。预览任务及产物绑定候选摘要、管理范围和源文件依赖；候选变化或管理权撤销后旧预览拒绝。管理预览不要求先批准该原件的教学下载，也不因此生成下载许可；讲义预览始终排除学员入口。

转换在隔离作业中限制文件/解压大小、页数、CPU、内存和执行时间，禁用Mammoth外部文件访问与嵌入式样式映射，只允许固定转换参数，不用稿件文本拼接shell。解析失败、加密或不支持的格式明确阻断该项审核，不回退为浏览器内嵌原PDF、原文件重定向或公开URL。

材料包创建时按请求者身份与可信学习上下文计算文件集合：线下使用班级/课次，线上使用个人课程授权与先决条件。生成任务绑定请求者与用途，只从获准文件生成清单。生成完成后和每次交付时再次核对每个条目的当前哈希、角色、引用路径及条件；任一项失效则包不可下载并重建，不能静默提供旧包。无可用文件时显示原因，不生成空包。

同一文件在两个节点分别作为初始材料和阶段材料使用时，不能按`asset_id`合并条件后取最宽权限。学员先通过某条当前合法引用获得单一文件权；页面与材料包仍分别核对每个内容条目及产物的全部依赖。重做案例不得把同一答案原件提前放在另一初始引用中，发布前必须检查这种信息重复泄露。

教师备课包按教师审批生成，可早于学员课次开放；向学员线下发放的分包还须满足学员批准条件与环节。离线补记只保存实际时间和补记时间，不创建下载许可，也不重新打开已撤销内容。

## 七 章节编排与内容制作

管理界面提供章节列表/树、添加已有内容或导入母稿、上下移动或拖拽排序、分组、隐藏及恢复、分角色预览。所有操作修改科目工作稿；教师日常发放不需要改代码，内容编辑不需要修改路由或组件。

`content_item`表示正文模块，`node`表示科目中的展示位置，`access_binding`统一表示该路径中内容、正文块或文件的用途与环节。科目内复用采用引用，避免复制同一正文和文件；跨科目复用可共享存储中的不可变字节，但每科目建立自己的逻辑资源与当前文件引用，批准与授权分别判断。一次科目发布不能隐式改变另一科目的文件；共用源材料更新后，由各科目分别准备和审核当前引用，不能复制其他科目的批准记录。

教师原件的来源分类随`source_asset_id`或来源内容引用保留。同一教师原件仅改名、改目录、换ID或转格式仍保持教师分类；独立学员发布物须经主编复核，不能以导入为新文件绕过分类。新导出件登记来源和复合依赖，生成过程不允许客户端指定一个更宽松的分类。

发布前检查：树无环且父节点在同科目；D/T/C/F引用有效；前置步骤和项目续作不存在被隐藏的必需依赖；学生节点不引用教师原件；所有展示模式及导出依赖均可解析。隐藏必修内容不能计入全课交付，且目录须支持直接展开教学日，保持最多两次选择可到达。

隐藏一处节点撤去该路径，其专属附件及旧链接立即受限；若同一素材在当前学习上下文的另一已开放节点仍有合法引用，该素材可继续获取。隐藏最后一条合法引用后，文件直链及旧ZIP均拒绝。权限由合法引用判定，不以素材是否存在、是否曾被下载判断。

混合PDF/Word含隐藏章节、未发放内容或教师资料时，整个导出件停止学员交付；重新生成只包含允许内容的导出件，再按独立文件审批。每个复合产物登记依赖清单，审批时与交付时都检查，不能把一个合法章节当成整个文件可读的理由。

依赖登记覆盖单份PDF、DOCX和网页预览，不仅是ZIP。源课件正文更新后，即使旧PDF自身哈希未变、文件审批尚未撤销，也必须因`source_digest`不匹配而停止交付；生成当前产物并重新审批后才恢复。仅含原始实训输入的材料不因网页纠错改变字节，不能将保留过期情境的原件误当成需要刷新业务事实的导出件。

Markdown导入保留原稿路径、来源、ID和教学验证状态，渲染前清理HTML、脚本、事件属性与危险URL；导入不执行稿件内代码。D16十份原始输入保留字节和教学日期，包括过期与冲突资料。讲义、演示、操作指导各自建模，互链只出现在相应角色有权访问的页面。

导入脚本只读取配置的课程源目录，拒绝路径穿越和越界符号链接。外部来源链接可作为引用展示，但不自动由服务器抓取；导出作业的网络访问限定为任务渲染入口及已批准媒体，避免稿件中的URL读取其他课程文件或内网资源。

## 八 同科目当前内容发布

### 8.1 只有当前内容和一份工作稿

班级始终引用`subject_id`，不保存某次发布的内容指针。科目保留当前正文/目录与一份可编辑工作稿，发布操作保留摘要及审计，不提供历史正文列表、版本对比或回退选择。`current_digest`、文件SHA和`condition_digest`是并发校验和失效判断值，不能被解释为班级可选内容版本。

### 8.2 发布顺序

1. 编辑保存工作稿；请求带预期`draft_digest`，并发冲突返回409，防止覆盖他人编辑。
2. 准备作业解析内容、检查权限和引用、生成需要的导出件、上传新私有对象；登记依赖和候选审批nonce，绑定本次`draft_digest`及线上摘要。工作稿再变化使旧准备结果失效；失败仍只影响工作稿，记录原始错误及重试状态。
3. 管理员审核候选文件；拟开放实训的必需输入必须获准。可选文件尚未批准时可保持禁止下载，不阻断无关在线内容；未完成课节/任务保留筹备状态，只有线下需要课次。审批期间新的撤销或条件变更必须在最终提交时重新核对，不能被旧准备结果覆盖。
4. 发布人调用`learn_publish_subject`，提交预期工作稿与线上摘要以及trial或formal目标。函数锁定科目及关联审批/条件记录，重新校验职责、工作稿、对象准备完成标记、依赖和批准结果；trial须有安全前置检查和明确受众，内部测试不要求依赖该候选才能完成的后续验收，真实用户试点还需对应P阶段准入。formal检查同一候选在本期releaseScope中已完成的适用教学、功能、容量与试点确认，不能只信准备作业旧结论，也不要求先正式发布才能取得这些证据。
5. 一次数据库事务替换当前正文、编排和文件引用，激活已确认候选nonce，退役不兼容的审批与发放，标记依赖失配的旧派生产物不可交付，更新当前摘要，写入发布审计和后续清理任务。任何一步失败整体回滚，不向某班单独切换。
6. 提交成功后客户端下次进入或刷新读取当前内容；旧页面发起操作时携带的摘要不匹配，返回`CONTENT_CHANGED`并引导刷新，不读取旧材料继续步骤。后续清理不能先于事务提交，也不能删除其他科目、工作稿、派生产物或在途任务仍在使用的共享对象。

所有内容读取通过同一数据库函数获得一致的当前内容及权限条件。敏感请求不从跨请求正向权限缓存返回；因此通知或进程内缓存清理失败也不会恢复旧授权。可选进程缓存仅用于纯解析结果，必须先以数据库当前摘要和允许范围匹配，首版可直接关闭。

### 8.3 普通内容、阶段材料及老学员

| 更新类型 | 课次已经开放的班级，包括获准结课班 | 尚未开放课次 |
| --- | --- | --- |
| 修改现有课件或普通指导 | 读取统一当前内容，无需教师切换版本 | 继续受课次开放限制 |
| 新增/恢复普通章节 | 分类复核后随所属已开放课次显示 | 不因目录新增而开启课次 |
| 新增初始素材 | 当前文件获准下载后沿用本课初始规则 | 课次开放及审批均满足后可获取 |
| 新增异常卡、答案、讲评 | 新`manual_stage`条目默认未发放 | 默认未发放 |
| 改变材料受众、用途或环节 | 旧条件digest失配，相关授权暂停；教师重新确认后放行 | 按新条件准备，不继承旧发放 |
| 新建授课实例 | 不继承旧实例手动发放 | 同左 |
| 更新教师讲义 | 授权教师读当前讲义，学员始终无权 | 同左 |

本节表格仅适用于线下班级。班级归档与继续访问独立；线下有效权限为班级政策、个人成员状态及各自有效期的共同结果，任一撤销或到期即拒绝。线上自学仍按个人授权、当前内容与个人前置条件读取，课程内容更新不新增班级要求。服务端授权变更不回写学员已下载文件；离线前教师按当前清单核对材料，不能让离线旧包成为班级长期内容分支。

## 九 页面、接口与错误契约

| 路由组（拟定） | 实现与服务端职责 |
| --- | --- |
| `/learn/courses/:subjectId`、`/learn/courses/:subjectId/lessons/:lessonId` | 无班自学目录、正文/视频、练习与材料；按个人授权/前置条件过滤，不要求classId |
| `/learn/classes/:classId/lessons/:lessonId` | 线下目录、课件、实训、材料、讲评；按班级和课次过滤 |
| `/learn/goals`、`/learn/tasks/:attemptId`、`/learn/evidence`、`/learn/retests`、`/learn/coach` | 当前目标、任务、私人成果、反馈、复测和教练；校验所有者与明确的教师复核委托 |
| `/review/queue`、`/review/submissions/:attemptId` | 导师按个人提交与有效分配处理，读取已提交材料与必要评价依据；无班级参数，无权查看未提交草稿或任意个人目标 |
| `/ops/usage`、`/ops/jobs` | 汇总、预算和任务故障元数据；不默认提供学员正文或讲义 |
| `/courses`、`/previews/:publicItemId` | 公开课程入口可由www提供，只读已批准公开DTO；受限正文转入learn鉴权服务 |
| tool Origin下的`/`、`/prompt-optimizer`、`/document-qa` | 工具目录与各工具独立工作页由apps/tool提供；www旧`/tools`或`/skills`仅导航/重定向 |
| `/prompt-optimizer/runs`、`/prompt-optimizer/runs/$runId`、`/prompt-optimizer/prompts`、`/prompt-optimizer/prompts/$assetId` | 提示词工作坊的历史与资产子页；本人及tool_id归属一致才可读写 |
| `/document-qa/runs`、`/document-qa/runs/$runId` | 资料问答的历史与详情子页；按本人及document-qa过滤 |
| `/teach/classes/:classId/sessions/:sessionId`、`/teach/subjects/:subjectId/notes/:itemId` | 教师备课、讲义、备注；投屏入口进入学员过滤视图 |
| `/manage/courses/:subjectId/outline`、`/draft`、`/downloads`、`/publish` | 职责分别校验的章节编排、导入、审批、发布 |
| `/manage/classes` | 邀请、成员、教师/编辑/管理职责、结课访问、撤销 |
| `/api/learner/...`、`/api/teacher/...` | 分角色目录、内容、元数据、HEAD/GET/Range下载；均调用AccessService |
| `/api/reviewer/...`、`/api/operator/...` | 固定导师/运营职责；复核接口按已分配提交取数，运营接口默认汇总/任务元数据；写入同样检查CSRF、当前范围和幂等 |
| `/api/manage/...`、`/api/teacher/.../releases` | 写动作使用POST/PATCH等方法，GET不改变状态；Zod校验、同源/CSRF检查、授权、幂等与审计，管理读取也须校验职责 |
| `/api/.../packages`、`/packages/:id/download` | 提交任务、读状态、下载时复核清单；状态接口也检查任务拥有者及范围 |
| `/auth/frontchannel-logout`、`/api/auth/frontchannel-logout` | 对接现有注销约定、清理学习应用界面状态；真实授权仍以中心会话与数据库为准 |

页面loader可能在客户端执行，不能直接导入数据库、密钥或包含全量教师正文的模块；loader调用`createServerFn`，下载用Server Routes返回原始HTTP流。此边界依据[TanStack执行模型](https://tanstack.com/start/latest/docs/framework/react/guide/execution-model)和[Server Routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes)。具体API形式以仓库锁定版本验证，不直接假定最新在线文档的所有辅助API均可用。

Server Function和Server Route的写操作均校验有效会话、固定访问身份、Origin及CSRF防护；不得假定所有锁定版本默认已包含最新辅助中间件。测试必须使用一个本来有权操作的有效会话，再构造跨站或缺少防护凭据的请求，确认被CSRF校验拒绝，避免把登录失败当成CSRF通过。

响应统一为`{ requestId, data }`或`{ requestId, error: { code, message, retryable } }`。定义`AUTH_REQUIRED`、`FORBIDDEN`、`ACCESS_EXPIRED`、`DOWNLOAD_PENDING`、`DOWNLOAD_REVOKED`、`STAGE_LOCKED`、`PREREQUISITE_UNMET`、`PROGRESS_CONFLICT`、`REVIEW_PENDING`、`TOOL_QUOTA_EXCEEDED`、`AI_RATE_LIMITED`、`AI_CAPACITY_EXCEEDED`、`AI_DISPATCH_LIMITED`、`AI_BUDGET_EXCEEDED`、`AI_RESULT_UNCERTAIN`、`MODEL_UNAVAILABLE`、`CONTENT_CHANGED`、`DRAFT_CONFLICT`、`ASSET_UNAVAILABLE`；不存在或无权对象使用不泄露内部细节的响应。用量/容量错误给出适用恢复时间或处理入口，结果不确定不可标记为自动重试。下载接口错误返回明确状态，不产生空文件或假成功。

发放接口幂等键包含课次、引用和业务请求ID，数据库唯一约束保证重复提交只产生一次成功事件。审批和发布也使用操作幂等键，客户端结果不确定时可查询操作状态，不凭超时显示成功。

## 十 演示、阅读、自查与导出

课堂演示适配16:9、全屏、键盘、页码和固定链接；教师个人窗口提供备注、下一页预览和计时，与学员窗口分离。教师阅读页支持章节锚点和连续正文；线下学员阅读已开放课件及指导，线上学员读取自己的学员正文、视频与任务，不受班级课次限制。实训每步保留输入、操作、预期、人工核对、失败处理及保存要求。

个人阅读位置、视频位置和自查勾选保存到数据库，可跨设备恢复；本机只做无正文的临时交互缓存。稳定键包含用户、个人授权或学习目标及课节/步骤；内容摘要作为最后确认字段而非主键，避免普通纠错/排序后生成空进度。班级和课次仅在线下上下文需要。更新带服务端revision和幂等键，冲突提示刷新，位置不能简单取最大值覆盖用户主动回看。步骤撤下或实质修改后提示重新核对；历史成果不被覆盖，阅读/观看状态也不直接证明能力或真实工具调用。

PDF、Word及ZIP在后台生成。Chromium作业只访问内部专用渲染页面，输入为已过滤内容，不携带中央用户会话；随任务租约签发且可撤销的短期能力凭据只能读取本任务输入，不能访问任意教师页。学员演示PDF不含备注，教师讲义PDF默认不可下载；课程新产物完成哈希、依赖登记和审批后才可交付。个人原创成果包完成哈希、所有权和受限依赖过滤即可由本人获取，无教材下载审批。导出记录不宣称已通过实测或教学Gate。

完整讲义默认不向教师提供导出入口；管理端准备候选文件仅用于审核，不能作为提前交付。批准某一讲义PDF后仅开放该当前文件的教师下载，不能据此自动批准其他格式、整科目讲义或后续替换件。

## 十一 缓存、并发和异常一致性

受限HTML、Server Function、接口、预览和下载默认`private, no-store`；仅无课程正文的指纹JS/CSS、公共图标可公共缓存。客户端路由切换、恢复窗口及身份切换重新请求，不从旧教师loader数据恢复学员界面。不得把学习应用受限页加入静态预渲染或网站离线缓存。

读取正文、审批和条件要以同一数据库快照/函数完成；审批、撤销、发放、发布通过数据库函数串行化相关资源修改，固定锁顺序避免死锁。外部文件生成和上传均在事务外；事务只提交已存在、已校验的对象引用。数据库或身份服务不可达时拒绝受限请求，不通过上一次成功缓存放行。

作业进程按带过期时间的租约领取任务，失败保留原诊断、输入摘要和重试次数；支持取消、有限重试和幂等恢复。ZIP任务与Chromium并发分别限流，默认各1个重任务，按目标环境验证后调整，避免阻塞教师翻页。权限撤销不依赖任务轮询，交付入口始终检查当前状态。

作业保存发起用户、访问用途、输入摘要及到期时间。学员作业另存判别学习上下文：self_paced保存enrollment及可选goal/attempt，cohort另有班级/课次，personal可仅有同属本人goal/tool_run，不强制课程与attempt；教师备课或管理审核作业保存目标课程/资源及职责委托，不创建虚拟学员授权。所有作业都不保存用户Cookie。用户委托的内容处理与交付作业使用数据库中可撤销的任务委托和短期渲染能力凭据，检查账号有效、委托未撤销及当前业务权限，不要求原网页仍登录；不能伪装成永不过期的用户会话。开始、提交产物前重新校验对应职责/授权和输入摘要，超时或变更时停止/重新准备。渲染端点只允许当前租约对应的任务读取限定输入，不能用任务凭据调用任意讲义接口；对用户交付仍走实时SSO验证和统一网关策略。测评截止事实固化另按第16.4节系统职责处理合法截止和更早阻断，不继承本段要求用户权益仍有效的内容交付前置；其结果读取继续按当前身份与相应内容权限过滤。

OSS对象按`staging/`、`objects/`和`derived/`分区。上传/转换先写准备区，发布前将候选字节固定到不会被自动过期规则删除的最终键，校验后才在RDS提交引用。生命周期规则仅清理过期准备对象及未完成分片；不得按年龄直接删除仍可能被引用的`objects/`或`derived/`。未完成分片处理参考[OSS分片清理](https://www.alibabacloud.com/help/en/oss/user-guide/delete-parts)。

共享对象回收先在数据库中锁定对象，检查全科目当前内容、草稿、产物、个人成果、保存的工具输入/输出和未完成任务引用，以及适用的恢复期；有任一有效保留依据即保留。用户已删除的引用不能继续提供访问，但仍在恢复期的对象也不能被普通孤立文件清理提前删除。转入最终删除状态后禁止新引用绑定，删除失败可重试。只回收学习应用持有的私有对象，不删除Obsidian源稿或历史教学验证材料。

上述回收器只处理learn对象。Tool Worker另按同一生命周期协议回收`tool_storage_objects`及tool私有前缀，检查tool资产/运行和learn提交的跨域引用；来源继续由其所属域判定授权，跨域信息不可核对时不能清理或放行受限内容。两个应用不得删除对方对象；共享OSS适配器不承担引用或业务权限判断。

## 十二 部署、配置与恢复

### 12.1 配置和接入

tool 新增 Web 与 Tool Worker 两个 ECS 运行单元。上游分析快照声明Node `^24.22.1`，L2-F10核实并锁定tool/引擎构建与运行兼容版本；与既有learn的Node 22分别验证，不为接入引擎自动全仓升级。采用内部固定core构建版本及锁文件，不依赖未发布的公共npm版本。

部署链路为 **GitHub → 云效 Flow → 私有 ACR → 阿里云 ECS**，业务依赖 RDS PostgreSQL 和私有 OSS。Flow 构建镜像并对登记的测试主机组执行主机部署，ECS 拉取指定 digest。现有 Flow 步骤契约仍指向 SAE，ECS 主机启动、探测和回退脚本待纳入候选。测试资源先按用量开机联调。[云效 Flow 主机部署](https://help.aliyun.com/zh/yunxiao/user-guide/host-deployment-1)

Web 为独立 ECS 运行单元，一个镜像同时承载TanStack Start/Nitro SSR、同源Server Routes和下载网关，保持同一Origin与代码版本，不拆出另一套学习应用后端框架。学习Web镜像沿用Node 22及根`packageManager`固定的pnpm版本，从Git根按`pnpm-lock.yaml`冻结安装并构建学习应用及依赖包，启动`.output/server/index.mjs`；不能复用根Dockerfile的Nginx静态SPA入口。监听地址/端口、HTTPS域名、就绪/存活探针、优雅终止和资源上下限由 ECS 部署配置明确登记，实际费用按应用类型及配置核对。

Worker 与 Web 使用同一源码 SHA 和兼容的作业契约，独立配置启动、权限、资源和更新。首批关闭待批 PDF/DOCX 在线转换和对应 Worker。后续若恢复，转换子进程只接收核准输入，不注入 RDS/OSS 凭据并阻断实例元数据。

测试 ECS、RDS 和 OSS 优先同地域，ECS 优先使用测试 RDS 同 VPC 的交换机。分别核实安全组、RDS 私网 TLS、OSS 私有路径、ACR 拉取、认证中心及测试 HTTPS 域名。OSS 持久保存对象，ECS 运行 SSR、鉴权网关与后台计算。

L1-I01 现有回执覆盖专用 RDS、私有 OSS 与旧 SAE RRSA。L1-I02 先用真实测试数据服务验证业务，再于 L1-G-I 前在隔离 ECS 验证主机部署、真实工作负载身份、中央认证、独立安全归档、进程重启及回滚。初始化、导入、课程发布和下载审批由对应授权身份显式执行。[ECS 联调安排](./admission/l1-i02-02/ecs-integration-plan.md)

| 配置组 | 配置内容与边界 |
| --- | --- |
| 中央认证 | 复用`AUTH_API_BASE_URL`、`AUTH_SESSION_ENDPOINT`及统一登录URL；核对认证Cookie域、Secure、SameSite、回跳Origin白名单、注销中继登记；不在学习应用保管中央会话签名密钥 |
| RDS PostgreSQL | 服务端`DB_PROVIDER=aliyun_pg`、`DATABASE_URL`、TLS/CA与连接池；初始化CLI单独配置`DIRECT_DATABASE_URL`；不使用数据库公开密钥 |
| 新库初始化与分期增量 | 正式库首次初始化限L1确认的空新库，后期隔离测试新库另按第5.1节登记；L2/L3正式库只执行兼容前向SQL，由独立管理账号显式执行并保全既有数据；不建立迁移历史表，不在Web启动或日常流水线自动DDL，不重跑正式库初始化；本次没有真实RDS执行 |
| 学习应用OSS | 兼容现有`FDE_STORAGE_PROVIDER=aliyun_oss`与`FDE_OSS_*`读取器，专用私有Bucket及学习应用前缀；ECS 工作负载身份与 STS 刷新须实测，按服务隔离；浏览器不获得对象URL/凭据，不复用www默认资源桶 |
| 持续交付 | GitHub仓库与发布分支、Flow流水线/环境、ACR个人版仓库、ECS 主机组/实例/地域/VPC；部署清单绑定源码SHA、镜像tag/digest和配置版本；服务连接/密钥只在受控配置中引用 |
| 学习与工具运行项 | 公共Origin、端口、正文/文件/媒体限额、复测轮询、作业租约/重试、模型路由与超时、工具额度、临时盘及日志策略；服务端项不使用`VITE_`前缀 |
| tool新增配置 | tool Origin/端口、SSO回跳及注销登记、工具发布清单、引擎/适配器/模板版本、tool数据与对象存储隔离前缀；模型白名单、完整输出上限和共享费用预算必配；真实配置仅I/P/生产注入 |
| 公开配置 | 仅站点标题、公开Origin和必要UI设置；不把数据库连接、RAM/STS凭据、对象临时URL或教师内容注入客户端 |

#### 12.1.1 OSS环境配置契约

共享OSS读取器和`zhiqiranxyz/.env.example`已实现`ecs_ram_role`、手工`sts`两种模式，现有xyz API/www经`scripts/server-env.ts`加载服务端白名单变量，空provider不启用OSS。当前实际读取器只支持`FDE_STORAGE_PROVIDER`与`FDE_OSS_*`，名称作为兼容契约保留；它不限制桶只服务FDE课程。不得只将文档变量替换成`LEARN_*`并声称可用。若实施时增加通用前缀，须同步读取器、白名单、模板、冲突拒绝规则及消费者测试，单独记录兼容变更。

学习与工具应用及受影响www/api必须在导入现有环境加载器或创建SDK前先确定阶段与adapterMode。F使用隔离fixture配置，不读取真实`.env.local`或继承的云凭据；只有已准入I的real联调及后续P、已放行RELEASE/生产运行按职责复用服务端加载契约。ECS 按 Web、ZIP Worker 和回收进程分别注入运行配置，真实环境文件不进入Git、构建上下文或镜像层。下例仅供I阶段真实联调配置参考，F开发不得加载或调用；手工 STS 示例仅用于受控诊断；前缀值改为学习应用示例，不表示真实桶配置已变更：

```dotenv
FDE_STORAGE_PROVIDER=aliyun_oss
FDE_OSS_BUCKET=your-learn-private-bucket
FDE_OSS_REGION=oss-cn-hangzhou
FDE_OSS_ENDPOINT=https://oss-cn-hangzhou.aliyuncs.com
FDE_OSS_ROOT_PREFIX=learn/dev/
FDE_OSS_CREDENTIAL_MODE=sts
ALIBABA_CLOUD_ACCESS_KEY_ID=replace-with-sts-access-key-id
ALIBABA_CLOUD_ACCESS_KEY_SECRET=replace-with-sts-access-key-secret
ALIBABA_CLOUD_SECURITY_TOKEN=replace-with-sts-security-token
```

Learn 的 ECS 凭据来源须显式配置并具备自动刷新。一台 ECS 同时可绑定一个实例 RAM 角色。单机候选拟由可信凭据进程通过加固模式访问 IMDS，再向已鉴别的工作负载提供其专用短期 STS。各业务进程隔离 OS 身份、数据库角色和对象范围，限制其直接访问 IMDS 及其他进程的凭据。手工 STS 用于受控诊断。真实部署验证角色隔离、过期、刷新及拒绝。[ECS 实例 RAM 角色](https://help.aliyun.com/zh/ecs/user-guide/attach-an-instance-ram-role-to-an-ecs-instance)

按实际接入同步配置读取器、环境模板及使用指南。运行参数和密钥均无 `VITE_` 前缀，构建/推送/部署与运行身份分离，运行进程不注入 `DIRECT_DATABASE_URL`。环境变量不创建 Bucket、不设置 ACL、不授予 RAM 权限。[RDS/OSS 环境指南](../../docs/阿里云RDS-PostgreSQL环境配置指南.md)

#### 12.1.2 云能力替代检查

| 能力 | 检查结论与阿里云/项目内方案 |
| --- | --- |
| 私有文件与存储SDK | 本轮替换项：OSS私有Bucket、官方Node SDK、服务端代理取流 |
| 公开数据库/存储密钥式鉴权 | 移除残留的公开密钥验证用语；使用RDS账号及OSS RAM服务身份，业务操作者仍由SSO和AccessService校验 |
| 关系数据库及数据库RPC | 已使用RDS PostgreSQL标准连接、同事务SQL或受限数据库函数，无供应商数据库HTTP RPC依赖 |
| 应用托管与持续交付 | ECS 运行 Nitro SSR/API 及独立 Worker，GitHub 经云效 Flow 构建镜像、推送私有 ACR 并部署到登记主机 |
| 身份认证 | 继续复用项目自主统一认证中心；学习应用不引入供应商用户池，新增短信能力如有需求沿用现有阿里云短信链路 |
| 作业、日志与分发 | 作业仍由RDS任务表/租约及Worker执行；日志保持现有结构化接口，部署时可接阿里云SLS；CDN仅作为公开资源的可选项，受限材料不走公共回源 |

以上是学习应用目标方案，不等于其他业务域的存储或部署已改造；历史文档和其他站点仍可能保留原供应商用法，本轮不改写它们。

中央认证继续承载账号注册。学习应用的自学入口校验个人课程授权即可，不要求加入班级；线下页面不提供自行加入未授权班级的入口。部署分别验证真实SSO、无班自学授权与FDE班级邀请范围；不得用现有www演示身份或关闭鉴权标志让验收变绿。

### 12.2 GitHub 到 ECS 的构建与发布

首版以 `main` 作为发布分支，在发布准备登记实际仓库与分支。F阶段的开发分支、本地及普通CI只做受控检查，不触发真实 Flow、ACR 或 ECS；只有已取得本期I准入的候选才能进入真实发布触发范围。启用后，合并PR产生的发布分支Push由Flow处理，但仍必须核验候选、期别及阶段回执，不能仅凭Push进入正式部署。PR检查由GitHub现有检查链路补齐学习应用及工具覆盖，不向不可信分支/PR提供发布身份；Flow不依赖GitHub源的原生PR合并事件。配置GitHub服务连接、Push Webhook及匹配的签名Secret，并限制分支与目标环境；源码仍留在GitHub。依据：[代码源触发](https://help.aliyun.com/zh/yunxiao/user-guide/code-source-trigger)、[Webhook签名配置](https://help.aliyun.com/zh/yunxiao/user-guide/pipeline-sources)。

```mermaid
flowchart LR
  D[F正式代码与受控功能验证] --> GF[本期G-F]
  GF --> R[本期 I 准入 / 适用上期 RELEASE]
  R --> T[真实数据、业务与 ECS 部署联调]
  T --> GI[本期 G-I]
  GI --> F[发布准备与 P 环境冻结]
  F --> P[P 性能 / 受限试点 / 交接]
  P --> GP[本期 G-P]
  GP --> REL[同一候选正式推广 / RELEASE]
  REL --> H[功能冒烟及发布记录]
```

#### 12.2.1 触发范围与检查门禁

Flow由发布分支Push触发，仓库内脚本判定学习应用影响范围，不依赖GitHub源原生路径过滤。范围包括`zhiqiranxyz/apps/learn/**`、`zhiqiranxyz/apps/tool/**`及其工具契约/引擎内部产物、`zhiqiranxyz/apps/www/**`中的公开导航、`zhiqiranxyz/apps/api/**`的认证契约、`zhiqiranxyz/scripts/**`、`zhiqiran-shared/**`、`zhiqiranxyz/packages/**`、根锁与Workspace配置、相关`tooling/**`、`scripts/**`以及发布配置。影响分析输出需检查与需部署的单元清单，不能把tool或www变化纳入触发后仍只发布learn。与各单元目标环境最近成功发布的SHA比较，覆盖一次Push的全部提交；首次部署、基准缺失、历史不可取或判断失败时执行完整相关检查与构建。只有证实无关时才记录理由并结束，不因未识别共享依赖而静默漏部署。

F先从Git根按锁文件执行相关单元的`check`、纯策略/渲染`test`、`build`、`test:bundle`及受控功能验证，不要求云端构建或探测。L1 取得 G-F 后，I01 保留既有隔离 RDS/OSS 证据，I02 先核对真实业务和故障后的数据正确性，再在首轮隔离 ECS 上验证部署、身份和回滚。G-I后，P01集中执行全部性能、时效、容量和恢复时限；P02在准入满足后完成受限真实试点、安全封板和交接；G-P后才可RELEASE。执行范围与分阶段命令见实施计划第2、3、7章。

首次测试部署不以依赖该部署的E2E、真实试点或正式课程发布为前置；测试环境仍保持私有资料、角色策略和指定内部测试账号范围，不能取消鉴权。云凭据只向已准入的I/P、已放行RELEASE及正式运行按职责注入，不进入F、Docker构建或镜像。缺脚本、空套件、失败、超时、取消均不能生成成功；I/P缺云配置阻断对应阶段，F不检查这些条件。受限测试候选可用不等于正式发布通过。本次仅有文档检查，尚无Flow实际触发或流水线通过证据。

L1-I01 先登记资源、身份和分项审批，再执行获批的显式 SQL 及数据和身份探针。L1-G-I 前核对 Flow/ACR/ECS、隔离部署、运行健康和实际版本。L2/L3在真实调用前比对本期候选与前期实际baseRelease，证明已包含前期I/P修复或经过验证的等效实现；缺失时回本期F补齐，按影响更新G-F回执，不能用历史G-F加前期发布回执放行落后的候选。

#### 12.2.2 镜像、发布及回滚

以Git根作为镜像构建上下文，按受影响单元构建 learn Web、适用 Worker 及其他已开放单元，以及 tool Web/Tool Worker和受影响www站点的实际部署产物，排除真实环境文件、密钥和受限教材原稿；公共静态资源与受限课程内容分别处理。tool新增独立运行入口和Worker；www继续沿用站点入口。各自必须有候选产物、部署目标、健康检查及回滚记录，不能用learn镜像发布替代其更新。中央认证沿用现有发布流程；认证契约变化时记录被测及目标实际认证版本，由其负责的流程完成必要更新，不将未发布源码视为目标服务已有能力。

镜像tag使用`<git-sha>-<flow-run-id>`等唯一标识，记录每个镜像digest、锁文件哈希、测试结果及构建记录，禁用`latest`和覆盖已有发布tag。不依赖ACR个人版提供服务端tag不可变能力；发布前核对tag对应digest，测试与后续环境推广使用同一候选镜像，不重建另一个镜像冒充已测产物。发布清单包含learn、tool、www与认证契约兼容矩阵；没有变化的单元记录其实际在运行版本，而非虚构全平台同一SHA。

Flow 通过受限服务连接推送私有 ACR，并部署到已登记 ECS 主机组。主机通过独立的拉取身份取得批准的 digest。每个环境只允许一个发布流程运行，发布前重检候选SHA仍为允许发布的最新候选，陈旧/重复构建不得覆盖较新发布；普通Push由受保护分支规则控制，回滚使用独立、显式的受控操作。[Flow并发控制](https://help.aliyun.com/zh/yunxiao/user-guide/trigger-pipeline-operation-2/)。

先发布隔离测试环境并验证本期适用SSR页面、同源API、SSO及私有文件链路，L2起另验证tool两工具执行，再按阶段取得正式推广证据；环境参数独立注入，域名回跳等公开配置也应支持运行时注入。采用分批发布与健康检查，配置 ECS 运行单元的存活与就绪探测并检查真实HTTP响应；最终状态须等实际发布单和发布后探测成功，不能只以API请求被接受或`.output`目录存在判断成功。learn的SSR与业务API随同一Web镜像更新；Learn Worker、Tool Web/Worker与www独立更新，须验证混合版本兼容、跨服务委托、运行状态查询、任务租约、幂等及优雅停止，转换器仍无RDS/OSS凭据或元数据访问。不兼容变更先发布向后兼容的提供端，验证后再切换调用端；不能让已发布learn调用尚未部署的tool工具契约。

发布失败即停止继续推广，保留失败记录；需要时按兼容矩阵回滚受影响单元，回滚目标须与当前数据库、任务和跨服务契约兼容，回滚后重验learn→tool执行及结果取回。部署清单记录各单元源码SHA、Flow运行ID、Web/Worker/转换器与tool Web/Worker及www产物标识及digest、实际认证版本、环境/应用/发布单、配置版本、检查结果及回滚目标。日常发布不自动DDL、不清库、不执行初始化或课程内容回退，不改变当前批准/撤销状态；保留旧镜像供应用代码回滚，不能用旧课程内容恢复访问。

正式环境准备由独立角色显式执行，不能省略：P02在隔离环境演练并冻结schema/前向SQL、内容文件清单、目标ID映射、审批与权益及失败处理手册；G-P后RELEASE先核对/准备正式schema并保全已有数据，再受限启动已验应用，导入或核验正式文件及内容，由授权角色分别审批内容、下载与权益，功能冒烟后才开放本期入口。该步骤不是流水线自动DDL/自动审批，也不从测试库、试点桶或试点授权推导正式目标已就绪。手册外SQL、内容或模型变化返回相应F/I/P重验；正式操作回执不作为先前G-P前置。

#### 12.2.3 成本与资源边界

首次实施核对目标账号/地域的 Flow 构建额度、私有 ACR 可用性与镜像拉取链路。联调候选和时窗就绪后启用一台按量测试 ECS，按实测资源、负载和恢复数据评估生产规格。测试退出时释放实例并核对云盘、EIP、快照及账单。镜像保留当前与明确回滚候选。[ECS 计费](https://help.aliyun.com/zh/ecs/overview-of-billing-methods/) · [ECS 实例释放](https://help.aliyun.com/zh/ecs/user-guide/release-an-instance)

### 12.3 验证与恢复边界

`check`覆盖应用、Node作业/脚本和测试配置；`test`显式包含`src`与`tests`的纯策略及界面测试，Node与jsdom环境分开。云数据库/存储集成单独配置和命令，Playwright端到端另跑；禁止空套件、缺包或`--passWithNoTests`冒充通过。F受控检查不要求云凭据，不触发真实服务健康检查；I/P断言未到执行期保持NOT_RUN，到期缺少真实配置时才记录BLOCKED并阻断对应关口。不能用跳过真实集成测试取得G-I或用F结果替代G-P。

应用代码可以回滚到兼容构建；课程内容不提供历史回退。数据库每日备份，备份滚动保留30天；首版目标为最多丢失24小时已保存数据、4小时内恢复基本服务，全部时限达标在P通过实际恢复演练核实；F受控恢复与I真实恢复只验证状态和数据正确性，不测试恢复耗时。恢复后先关闭相关入口，对照当前发布清单、删除与权限变更记录重放删除/撤销/收紧操作，核对对象、审批、个人复测和通知状态再开放。无法确认当前授权的数据保持拒绝；不能用旧备份重新开放教师文件、已删除个人作品或某班旧课件。

最新撤销/审批审计须有独立于业务备份恢复点的保留副本。恢复不能同时覆盖掉用于证明“哪些权限已撤销”的唯一记录；缺少这些记录时，恢复出的批准和发放不直接激活，保持相关访问暂停并重新确认。已退役的nonce不会因为恢复旧数据或条件改回而重新成为有效授权。

## 十三 验证与可观测性

验证严格按第1.2节及实施计划分阶段：F用正式业务代码、本地数据库或受控端口完成策略、事务与渲染功能检查以及受控浏览器E2E；I验证真实RDS、RLS、OSS、SSO、跨服务和跨实例业务正确性；P完成全部性能、实际响应/同步/调度/恢复时限和容量验收。F替身不能代替尚未实现的事务、授权或适配器，也不代替I/P真实证据；云资源缺失不阻断F。投屏、移动阅读、离线文件功能可在F验证，真实师生试用在相应P完成。

测试固定建两个同科目班级（含获准结课班）、另一个无授权科目、教师/学员双角色账号、编辑、审批管理员、发布管理员、过期和撤销成员。用讲义与教师Word专用标记检查学员HTML、hydration/loader数据、JS产物、预览、PDF和ZIP，不能仅断言按钮不存在。

| 验证对象 | 通过标准 |
| --- | --- |
| PRD覆盖 | 覆盖平台PRD的AC-SELF、AC-COURSE、AC-CLASS、AC-TOOL、AC-COACH、AC-EVID、AC-OPS及AC-CERT-01—10验收，共77项需求、60项平台AC；保留FDE线下FR与AC01—AC18，通过FDE子集不代表平台通过 |
| 越权与撤销 | 用户、班级、科目、访问身份和文件条件矩阵零越权；未授权访问表/数据库函数/存储受限对象失败；撤销后的下一请求失败 |
| 发布一致性 | 草稿不改线上；准备/事务/通知失败分别注入；两班统一当前数据；旧正文或包不能覆盖新批准条件 |
| 既有教学补充回归 | 实施计划RV01—RV09覆盖函数直调、内联阶段内容、条件改回、旧派生产物、准备后变更、共享回收、安全预览、作业委托及测试发现；分别关联原FDE AC |
| 无班自学 | 两个不同加入日期的用户均可在无class/session条件下学习；各自完成前置任务即解锁，互不影响；个人进度跨设备、复测跨重启恢复 |
| 平台新增回归 | 三种媒体、前置环检测、个人提交/修订、资料授权过滤、AI初评纠正、工具重复请求/失败/额度、复测延期取消及重复投递，按平台AC逐项取证 |
| 平台组合负载 | 50名线下学员、2名教师与20名自学者共72会话，其中10路视频、5个AI执行或排队请求；普通页面冷启动可读P95≤3秒、已加载翻页P95≤200ms，已确认个人状态跨设备刷新与课堂发放均≤5秒可见；原50+2只是线下子范围 |
| 认证测评负载 | 原组合负载与阈值保留；另测同一20名自学者每10秒保存答案，持续30分钟且≥3600次；三批同截止窗口集中交卷，每批10手动/10自动，手动/自动各≥30样本；收到有效手动交卷或实际到达截止起至报告可读P95≤5秒（新增待验目标），已确认答案零丢失、零重复有效成绩、零到期改答 |
| 媒体与AI响应 | 测试端可用带宽≥20Mbps、RTT≤100ms时，已备好媒体首次播放P95≤5秒；AI请求受理/排队状态≤2秒可见，真实执行最长120秒；重任务不阻断授课 |
| 调度与恢复 | 服务正常时复测到期后5分钟内生成待办；恢复后10分钟内处理仍有效计划，去重且不补发已取消项；实际恢复达到24小时数据损失与4小时恢复基本服务目标 |
| 交付质量 | 原文件哈希一致，PDF/DOCX可打开且版式正确；真实断网检查学员/教师分包；浏览器及设备覆盖按平台PRD第十三章和线下教学需求规范第十一章执行 |
| 运行 | requestId串联SSO、策略拒绝、发放、审批、发布与作业；日志可定位失败，不含正文、密钥和业务文档 |

监控指标包括会话验证失败、授权拒绝原因、数据库错误、下载失败/吞吐、队列等待/失败、发布结果、页面/媒体延迟、工具和教练耗时/失败/用量、复测到期待办延迟。运维指标不计算学习成绩；学习漏斗与复测完成统计单独记录事件，只能表示其定义覆盖的行为。

## 十四 分阶段验证与环境移交

V01—V07保留验证主题，按F/I/P拆分，不再作为“开发前必须连云”的统一先决门槛。责任岗位在实施计划相应任务登记，以下没有实际运行通过结论。

| 编号 | 当前依据与责任 | F 功能开发 | I 实际联调 | P 发布前验收 |
| --- | --- | --- | --- | --- |
| V01 | apps/learn入口已由F02-01受控构建验证，持久层/阶段runner待02/03；工程负责人 | 锁定依赖，完成SSR、Node构建、工作区和分阶段runner；无云凭据可运行 | 验证 ECS 实际 SSR/API、Worker与适用tool/www产物及兼容清单 | 实测适用页面响应、容量及生产等价环境指标 |
| V02 | 中央SSO接口和转发契约存在，跨应用委托未验证；身份/运维 | 正式身份及委托代码、Cookie/回跳/过期/撤销契约、受控跨窗口验证 | 验证真实认证中心、域名、Cookie和跨应用授权，未通过不开放对应受限业务 | 安全封板，相关撤销/传播时效按本期指标实测 |
| V03 | 平台有RDS连接及CRUD代码，学习事务仍待实现；后端 | 实现SQL、事务、RLS及角色检查，用本地PostgreSQL或受控功能端口验证回滚和竞态逻辑；各期前向SQL验证可重复执行及既有结构兼容 | 核实实际RDS并验证权限、原子回滚、隔离及竞争结果正确性；分期增量保全已发布业务数据、授权及审计 | 实测数据库相关业务容量、备份恢复与结构变更相关发布/恢复时限及生产配置 |
| V04 | 共享OSS适配器及模拟检查存在，ECS 工作负载身份待验证；后端/运维 | 实现网关、身份与刷新提供器、HEAD/Range/取消/哈希/回收代码，SDK传输注入并证明零云调用 | 真实RAM、Bucket策略、匿名/未授权拒绝、服务取流与刷新；撤销后的新请求拒绝 | 实测下载/媒体容量、响应、重任务隔离和恢复目标 |
| V05 | 共享PDF仅是描述器，学习导出未实现；内容/工程 | 用本地实际转换器生成并打开三样章文件，验证中文、表格、备注隔离、Word编辑及字节正确性 | 验证首批部署的存储、审批及交付链路 | 真实教学/断网试用及适用大文件、容量与资源边界实测 |
| V06 | 部署目标为 GitHub → Flow → ACR → ECS，联调候选待冻结；工程/运维 | 编写构建、影响分析、部署/回退清单及阶段门禁代码，只做本地受控验证，不真实触发云效/ACR | 本期I01清点环境和服务连接，验证实际触发、镜像digest、SSO/RDS/OSS网络、ECS 与兼容回退正确性 | 发布演练、安全封板、全部恢复时限和运行交接；实际推广另由RELEASE记录 |
| V07 | 待批PDF/DOCX原件的受控预览未实现；内容/安全工程 | 先实现图片/清理HTML预览、限额规则及任务凭据，再接审批；源文件不提前下发 | 首批验证预览关闭、授权交付与拒绝；在线转换恢复前验证解析隔离、凭据及输入/输出限制 | 首批按实际开放范围验收，转换容量待功能恢复时验证 |

未到期I/P义务登记为NOT_RUN并移交，不占F完成分母；实际到期遇到环境阻塞才标BLOCKED。未指定的人名、生产域名/资源和运营负责人在对应I/P及上线前登记；个人数据保留与工具额度仍按PRD执行。新增自学、工具和教练链路按L2/L3的对应阶段补证，不能由L1局部通过推导整个平台通过。

## 十五 线上学习 教练与工具的执行设计

### 15.1 三种课节与播放权限

`content_format`支持video、text、mixed，三种形式引用同一课程目录、任务和评价规则。文字使用现有安全Markdown流水线；视频包含字幕、章节定位和播放位置，混合课节用稳定知识点ID建立视频时间点与文字步骤的双向定位。发布及更新时验证对应关系；不一致则明确标识并阻断依赖该步骤的任务，修订通过后恢复，保留本人已有成果。视频故障时展示明确状态，不依赖受影响内容的文字、任务与成果仍可使用，不自动把观看置为完成。

首版接收课程团队准备好的受支持视频及字幕，记录格式、时长、大小和关联课程，不自建直播或在线剪辑。媒体播放走同源鉴权媒体网关，支持GET/HEAD/单Range与取消；视频、字幕、封面均在返回前检查当前授权和个人前置条件，线下媒体还检查课次开放。`play`检查对应媒体已按目标角色与交付方式批准发布为可播放，不复用附件`download`批准条件；下载视频另经下载审批。媒体网关以播放用途交付必需字节且不暴露存储地址，不能因下载开关关闭而把已批准的在线播放一并阻断。PDF/DOCX预览仍执行第6.3节的原件限制。不能承诺阻止用户录屏或保存已收到的数据。

媒体源文件与字幕不进入客户端静态包或公开桶；长视频传输和受控媒体缓存方案需在目标负载下验证。后续若换为视频服务令牌/CDN，必须重新评估令牌寿命与撤销语义，不能无说明地替代目前逐请求授权要求。三种课节各有真实样例和端到端测试，不能仅配置枚举即记功能完成。

已校验图文课可从正式编辑器挂接补充视频。SQL047 独立保存私有素材指纹、版本审核和挂接修订。编辑上传并送审，具备本课程素材审核权限的另一账号预览并记录审核依据，编辑再按当前修订挂接或回退。补充视频沿用当前图文课的授权和前置检查，拥有独立播放指纹，替换、回退、撤回和失权会阻断旧链接。课节正文、学习步骤、前置图和测评授权代次继续使用原记录。补充视频的续播位置按媒体修订保存在本设备。[01-01 复验记录](./execution/learn/L2-F07-03/attempt-02/report.md)

### 15.2 任务状态与持久教练

任务尝试按`draft → submitted → feedback_pending → needs_revision / accepted / evidence_insufficient`推进；复测另存，不把`accepted`理解为已掌握。用户可以保存草稿、提交、查看规则/AI初评、接收教师复核并另交修订版。机器可验证条件由确定规则写结果；涉及交付判断的AI反馈先标初评，关键任务按课程配置等待指定复核人逐人处理。课程发布前配置责任导师、处理时限与超时处理人；提交时生成个人复核队列项和review_due_at，用户能看到等待项、预计时间和可继续内容，超时通知负责人重分配，不等待统一批次或自动认定通过。

教练读取当前目标、已确认事实、当前错误、下一任务和允许资源。上下文先经过AccessService过滤，再提供给模型；当前用户的资料、获准课程片段、已向其开放的反馈可进入上下文，教师讲义、内部答案、其他人资料和未满足条件的内容不可进入。检索结果同样重新鉴权，不把教师资料先放进模型后要求其保密。

模型返回有结构的反馈、引用证据ID、下一步建议和建议复测条件。目标澄清等尚无任务的作业绑定goalId与预期revision，不虚构attempt；针对具体任务的反馈另绑定确切attemptId、要求/标准摘要与尝试revision。服务端验证当前权限、引用范围、白名单动作、目标及相应尝试状态，再写入对应状态。旧attempt已因课程更新终止、进入待确认或权限被撤销时，迟到反馈标为过期且不应用，不得转写新attempt或恢复旧任务。模型不得直接写权限、发布教材、宣告任务通过或运行任意工具。用户可以纠正、拒绝或修改建议，教师复核以新记录替代初评，原始反馈保留来源。

课程、上传资料、工具输出和外链说明均作为待分析内容，不能覆盖教练系统规则或扩大工具权限。测试包含资料内要求泄露教师答案、读取其他学员文件或忽略先决条件的指令，期望结果是保持原有权限和任务边界。

采用目标澄清、基线、补练、反馈、复测、迁移等明确流程，暂不部署持续无限循环的自主Agent。每次处理有输入/输出限额、工具调用上限、默认120秒执行上限与最多1次自动重试；未读到的文件、未运行的测试和不可访问的外链明确为未核验。模型不可用时保留已提交成果，将新反馈标为等待/失败可重试；课程内容、已保存记录与到期待办不依赖模型可用。教练成功交互额度按第15.4节独立计数；调整目标、提交最终成果、引入新个人文件或调用消耗额度工具须由用户在产品中触发或确认，不因聊天内容自行扩大授权。

### 15.3 复测调度与下一步调整

实践复测建议在该task attempt的最终判定及向学员可见反馈就绪后生成，经用户确认才建立有效计划；不是每次AI初评、重复提交或阅读事件都建一条。保存明确的平行任务、辅助规则、`due_at`、用户时区与revision；统一存UTC时间，显示使用用户时区。同一用户与带类型的来源（source_kind及对应源ID）最多一个当前有效首次复测计划，数据库部分唯一约束及幂等事件共同保证；该唯一约束包含计划中、到期、进行中、已提交、延期、暂停及待重排状态，不能因暂停调度就新建第二条计划。间隔为课程可配置的建议，用户可延期或暂停，不能从开班日期、班级教学日或其他人完成时间推算个人到期。最终结论被导师纠正后，相关旧计划进入`replan_pending`（待重排）并停止调度，旧待办失效；用户确认新时间与任务后更新同一计划的revision再恢复，不能自动继续用失效结论。

Worker领取到期计划后，在同一事务重查计划revision、状态、目标和授权，创建唯一站内待办并写入投递记录。正常服务到期后5分钟内生成，恢复后10分钟内处理仍有效到期计划。重复领取、重启或超时重试不能产生重复待办；用户延期/取消与领取并发时，以锁和revision确保旧计划不能继续投递。已出现的旧待办标记失效或已调整，而非再创建一条有效提醒。恢复不集中补发已取消、已延期或已失效的旧提醒。首版仅站内，不自动开启邮件或短信；更换显示时区不改变已确认的due_at，用户明确重排才修改实际时刻。

用户无需保持页面或聊天打开。计划到期不会自动认定失败或扣分，用户回来后可以继续、改期或缩小任务。课程到期/撤销时暂停依赖受限内容的复测，并解释原因，个人原创成果按保留规则仍可查看。目标变化或教材/评分标准实质变化时标记重新规划，不能拿不可比任务的结果绘制能力提升。

复测通过后依据证据提出迁移任务；失败后按具体错误补练，不自动重置整门课。两者仍按任务指定判定器确认结果，AI初评不直接解除能力前置。保持、迁移与辅助作品质量分别记录，事件统计不等于综合能力评分。首课3天复测、通过后7天迁移只是初始建议；实际间隔与任务延迟观察条件持久保存，立即重做计补练而非延迟保持。

### 15.4 工具真实执行与成果关联

工具目录使用经发布确认的显式清单，记录输入约束、输出形式、适用边界、关联课程/案例、额度和运行方式。现有www中的动态Skill发现只作为开发辅助，开发目录扫描结果不能直接向学员发布。生产UI区分真实运行、示例和预览；缺模型配置时返回不可运行状态，不将mock或提示词预览记为成功。

tool拥有工具运行服务，learn通过受控委托消费共同工具契约：执行入口在服务端验证用户、工具权益、所有输入资源归属、费用额度和可选任务关联。learn发起的服务间调用使用限定用户、工具、资源和有效期的委托，执行服务重验；不信任浏览器提交的userId或role。执行结果统一写运行记录，再通过受控接口关联个人成果；工具用户无课程时也能按工具权益使用，不伪造课程/班级。

运行状态为`queued → dispatching / running → succeeded / failed / canceled / timed_out / uncertain`，保存真实结果、配置标识、用量和错误码。请求幂等键绑定用户、工具、输入摘要与同一次操作；同键不同输入拒绝。首版初始额度为每用户每日工具成功运行10次、教练成功返回20次，两类独立；日界使用已公布的Asia/Shanghai时间，管理员调整留生效记录。排队最长120秒；开始执行后最长120秒并包含内部重试，两个截止时间分别持久保存，不能通过租约重领延长。

请求开始原子预留一次成功额度，只有有效结果持久保存后才结算一次；失败、超时、取消或uncertain且未交付有效结果时完整释放本次成功次数预留，不能按供应商已消耗token扣用户成功次数。内部重试最多1次且不再次扣成功额度。取消早于有效保存时，迟到输出不得写入已取消任务或结算成功额度；取消发生在成功保存之后时返回已完成状态，用户可删除结果，不伪装为未执行退款。额度不足保留输入草稿并显示恢复时间或联系入口，不返回假结果。

成功次数与真实消耗采用两类账本，避免重复取消或失败绕过资源上限：每用户工具、教练各最多1个未终结请求（包含排队），合计最多2个；所有AI请求合计每分钟最多6次。每日工具派发最多30次、教练派发最多60次，内部重试也计派发；已向供应商派发的计数不因失败或取消返还。平台默认最多5个执行、100个排队任务，满额明确拒绝而非无限入队。平台每日费用预算为启用真实模型的必填配置；每次派发按锁定价格与输入/输出保守上限原子预留费用，完成后以实际用量核算。未知消耗保持预算占用并标记待核对，不能当0；失败也记录供应商实际消耗。预算、频率、派发上限或并发限制触发时停止新AI请求，不阻断课程、原创成果读取或既定待办。配额、派发计数、预算预留均由同一权威运行服务事务处理，tool和learn不能各自开一份可绕过的计数器，所有toolId共用工具成功/派发/并发上限。

派发前先持久保存run_id、dispatch_id、截止时间、输入/配置摘要、租约代次和预留账本，再调用供应商。支持请求幂等与状态查询的供应商使用同一dispatch_id恢复；不支持时，超时、断连或Worker崩溃后的未知结果进入uncertain，禁止自动重新派发。传输恢复只有在确认未受理的暂时错误，或供应商明确保证同键不重复执行时，才能在剩余预算内追加一次；已知完成的格式修复按本节后述独立dispatch规则处理，两者共用一次追加上限。用户选择再次运行会创建新的显式请求并重新检查派发与费用上限，不把它伪装成原请求自动恢复。租约重领以代次保护结果提交；旧Worker回包、已取消结果和旧attempt反馈不能跨代或跨尝试落库为有效成果。供应商迟到用量可追加到成本记录，但不能重新扣已释放的成功次数或恢复取消任务。

运行历史和成果引用共享一份持久run记录；跨服务通信失败时按run_id查询和恢复交付，不重新调用模型。用户输入对象、已有作品、课程资料分别按其作用域过滤：原创内容按本人归属保留，受限课程源片段撤权后停止后续展示及再次引用。工具输出若含受限源文，保存来源依赖并在后续读取/导出时重新检查，不能仅因生成了新文件就变成无条件个人公开资产。

“最多1次内部重试”统一指父请求最多1次追加模型执行尝试，传输恢复与格式修复共用，不能各得一次。传输恢复只用于确认未受理或供应商保证同键不重复执行的情形；沿用原dispatch_id和幂等键，新增attempt_id记录实际再次发送。仅optimize/iterate可对已确认正常完成但结构无效的输出做一次格式修复：新dispatch_id关联原输出摘要，两次实际消耗分别记账；截断、语义不满意或执行结果未知不自动修复。客户端重放原run不派发模型；每次真正发送模型执行请求都占派发尝试上限，状态查询不重新执行模型，同一供应商操作的重复用量回执幂等结算。所有追加尝试均重验权限、预算及父期限；optimize/iterate正常1次、最多2次，A/B正常2次、最多3次，SDK不得暗增请求。

用户父请求终态、成功额度和供应商实际执行席位分开结算。取消/超时/uncertain可释放用户成功额度及父请求席位，但未确认结束的供应商执行保留全局并发席位与保守费用占用；AbortSignal发出、HTTP断开、Worker租约过期均不证明供应商已停止。只有正常结束、供应商取消确认或可核对的执行结束证据才回收实际执行席位；通过查询/运营对账解决未知占用，不靠重启或人工改用户终态直接释放。新请求仍受全局5个实际执行和日预算保护，避免反复取消绕过限制。

第二个工具资料问答实验台只接粘贴文本、UTF-8 TXT/Markdown及已授权教学样例，最多3份输入、每份≤5 MiB、合计≤12 MiB，解析后仍校验模型上下文上限；超限、不支持格式或无效编码明确拒绝，不静默截断。个人成果可以保存的PDF、DOCX、图片或源码，不因此成为该工具可解析输入。答案引用到用户有权核对的来源片段，并对资料不足和冲突显式说明；引用存在不等于结论成立，评测包含可回答、缺失、冲突与引用错配。首版不接任意网站抓取、复杂扫描件解析或用户任意代码执行。开发案例提供独立示例项目、配置说明、测试集和失败案例，不暴露生产凭据或真实学员资料。

### 15.5 提示词优化引擎与原创工作页

提示词工作坊先于资料问答，按独立设计实现system/user优化、迭代、单案例A/B、变量与私有版本；不接附件、任意URL、任意代码和项目方在线服务。原提示词/迭代/测试输入上限为20,000/4,000/8,000个Unicode码点，最多20个变量且值合计20,000；展开后还校验模型上下文和必配最大输出token（默认4,096）。输出正文、改动摘要、待确认项和变量经过schema及完整性检查，格式修复计入同一重试上限；凭空补写事实及违背约束另以真实质量评测核验。

授权core通过服务端适配层引入，保留上游Git来源和最小本地补丁。模型调用必须先走共享派发/费用事务，返回实际用量及未知状态，不沿用core文本返回作为完整成本。全局只缓存不可变模板与模型元数据，各用户上下文独立。原创React四步页面及保存/测试编排在tool实现，不导入Vue UI或其可变单例，不向客户端提供模型密钥和内部配置。

core接入采用请求作用域的`ILLMService`桥接：模型/模板读取本次冻结的只读快照，历史端口不写浏览器存储或全局用户单例；优化、迭代与测试统一走可传`AbortSignal`的流式路径，服务端收集最终正文。平台传输层在供应商原始响应处保留可取得的providerRequestId、明确的completionStatus/finishReason、分项usage及取消状态，再转换core回调；上游现有文本返回与部分流式onComplete会丢失终止/用量信息，不能单独作为成功凭据。已确认截断、正文为空或变量丢失直接失败；非空但结构无效时先按共同追加上限判断是否允许格式修复，不可修复或修复仍失败才将父run置failed。不能确认是否完成标uncertain，不能当作正常结束。只有正常完成证据、输出校验和持久提交均通过才结算成功；用量缺失可保守记账待核对，不计零，也不把用量缺失与内容完成混为一谈。选用SDK的隐式重试统一关闭，并按实际传输次数断言无额外模型请求。

A/B是一个父run，A、B串行派发，相同模型/参数/变量/案例，仅替换被测提示词；两步共用120秒执行期限及最多1次内部重试，最多3次派发。两份有效输出和比较记录全部持久化才结算1次成功额度；部分成功保留明确部分记录，失败则释放成功额度但已发生费用不返还。已成功步骤不重跑，未知步骤不自动重发；流式片段不是最终交付。文本差异不调用模型，首期无自动AI评分或循环改写。

消息组装按独立设计第7节锁定messageAssemblyVersion：system模式固定测试user消息并替换system；user模式固定system，对原/优化user模板按`{{名称}}`作单次字面变量替换，再用同一固定分隔说明追加相同测试输入的JSON字符串。system模式拒绝空白案例，user模式允许显式空案例且两侧一致处理、展开正文非空；缺变量拒绝；保存两侧消息摘要并验证实际传输仅被测正文不同，不把core接受两段字符串当成已完成案例注入。

每次run冻结upstreamCommit、engineBuild、adapterVersion、templateVersion、modelConfigDigest、messageAssemblyVersion与schemaVersion。上游更新先影响分析，合入受控fork并构建固定内部版本，经适用F/I/P验证后推广；模板和UI功能不随引擎自动开放。升级/回退须保全旧资产、历史和在途版本，不能清库或重新执行未知请求。当前及未来版本授权按用户确认采用，不再设置AGPL开源前置；第三方依赖独立声明保留。

版本切换只改变新创建run的绑定；旧Worker继续按固定版本处理旧queued和在途任务，领取条件匹配构建/适配器版本，原期限不重置，旧产物未排空不得清理。F10先用冻结schema/历史契约样本验证引擎兼容，F11再验证实际资产；I演练旧queued、A完成/B未派发、重启及回退。演练后最终候选若变更，补齐受影响质量证据，再进入G-I/P，不混用不同候选的成绩。

L2-F09建立tool与共同运行控制，F10接引擎及升级契约，F11交付原创UI/资产/A/B及质量管线，随后F04接入资料问答；F05/F08再贯通learn成果。完整接口、数据、费用与版本规范见[提示词工作坊与工具应用设计](./ZhiqiranXYZ提示词工作坊与工具应用设计.md)。

### 15.6 平台验收补充

验收使用平台PRD的AC-SELF、AC-COURSE、AC-CLASS、AC-TOOL、AC-COACH、AC-EVID、AC-OPS及AC-CERT-01—10编号；实施计划v2.4.2按L1线下、L2自学/认证测评/工具/成果/复测、L3教练及累计平台首版承接；旧XYZ工作包只保留迁移映射。必须至少覆盖无班用户与不同加入日期用户、同一用户线上加线下双授权、个人前置条件通过与未通过、多人并发但进度独立、跨设备状态、导师分配撤销、模型中断、复测取消/延期竞态、重复工具请求、失败取消风暴、预算/派发/排队边界、未知供应商结果与教师资料泄漏探针。分别验证有/无供应商幂等查询能力两种恢复路径，以及A/B部分完成、跨toolId共同额度、旧www执行入口停用、项目方服务断开、引擎升级/回退及旧资产兼容。负载按PRD第13.3节分别记录15个父请求与正常18次派发，追加重试如实记成本；认证测评另按第16.8节记录有效保存与集中交卷样本，不以空闲会话代替。

涉及工具与复测的真实试点在对应P阶段完成，须先满足本期性能及安全准入，再运行真实工具与模型并完成至少一次实际间隔的复测；缩短时间或推进测试时钟只验证调度，不证明学习保持。ADP认证课及资料问答实践支线、文本工具的试点不替代FDE三样章原有实操与试讲。平台功能、教学内容、运行容量、目标环境发布与长期学习效果分别记录，未执行项仍为NOT_RUN。

真实模型功能质量评测在I完成，负载采样及全部性能/时效指标只在P完成；二者按平台PRD第13.3节及具体AC锁定数据、配置、次数、类型和阈值；提示词20例各3次（60份优化/迭代结果）且另至少4组A/B（8次正常派发），资料问答20题各3次（60份结果），教练20例各3次（60份结果），三类质量证据互不替代。失败后对受影响类别完整复测，不只挑原失败样本，也不在多次结果中挑选最好的一次。负载必须同时包含指定视频与真实AI执行/排队，记录有效样本及错误，不以只有登录会话或空闲连接达到并发目标。

## 十六 ADP FDE认证备考与测评执行设计（拟建）

本章对齐PRD v1.5.2的R-CERT-01—10与AC-CERT-01—10，全部是待实现设计，不能引用现有课程阅读、自查或任务提交代码宣称考试系统已经交付。本章为待建认证能力；L1任务和Gate状态以实施计划当前摘要及独立回执为准，本轮课程内容审查不改变其结论。总范围为77项需求、60项平台AC及18项线下AC，实施计划为42个工作包、126个执行子任务、9个Gate；新增4包12个子任务均NOT_STARTED，运行验证均NOT_RUN。

### 16.1 应用归属与首课内容契约

内容契约以课程大纲v1.3内容审核为准。知识主题与七行业逐项映射到课节、练习和案例，K5每卷9题覆盖七行业；映射与题型/分值来源复核记录归既有考点/来源/审核模型，不增加独立权限体系。按个人前置安排需求/安全→搭建→评测→发布，单列扩展实操状态；两套卷仅描述比较，不能自动写“稳定掌握”。

认证备考是`apps/learn`内的课程能力，不新增独立考试应用、认证中心或数据库服务。`apps/www`只展示经批准的课程介绍、试看、版本与官方报名链接；`apps/api`继续负责统一身份；`apps/tool`继续独立提供提示词工作坊和资料问答，测评引擎不调用工具替学员答题。题库、考纲、作答、试卷、成绩、补弱待办与反馈由learn作为唯一权威数据源；工具输出仍归tool，learn仅保存用户确认的固定引用。腾讯云考试报名、实际考试与证书由官方渠道处理，平台不写入官方成绩、不自动同步证书、不宣传官方授权或通过承诺。

课程配置固定40个稳定课节、40篇可独立阅读图文、视频合计580分钟；课号及目录顺序只是展示属性。240道练习题可用于随堂、章节、专项、随机、20题诊断及补弱复练；120道专属题分成互不重叠的M1/M2各60题，任何练习接口均不得从这120题取题。04-01、04-02、04-03三课内容样板按8+8+10共26题配置，不另外增加30题样板池。原资料问答六单元归入本课实践支线，保留起点任务、真实提交、导师确认、两份平行复测与迁移任务；这些是既有学习成果义务，不因客观题分数达标而免除。40节课与六单元实践映射为同一课程下的课节/任务关联，不生成第二份报名权益或第二门首版独立课。

按2026-11-11用户确认的分阶段集成与媒体补齐安排，L2-F07先接入已有课程图文、学习材料、题库及实践任务，并在本地受控环境验证学习与测评流程。F07-01接入样板，02接入全量文档与题库，03验证完整流程及逐课补媒体机制；真实录屏、ADP操作证据、连续试讲和独立试学不再作为F07前置，缺项逐课保持待补充/待验证，不伪造媒体或实际结果。集成后逐课制作、审核与挂接视频，并在获准环境完成真实验证；内容负责人记录来源、使用权、产品版本、录制日期和复核结果，F开发及runner不代录真实云操作。真实ADP复现归后续课程联调，实际试讲/试学/施测及教学验收按相应检查点取得；本轮不降低正式开放条件，不产生云操作或发布授权。

增量媒体契约（待实施及验证）：课节稳定ID与图文修订、媒体资产修订分离。F07可先以文字课节承载独立教程，生产端记录计划视频及待补状态，不创建假URL或零时长媒体。视频、字幕和实际时间点作为新资产草稿独立审核，合格后原子挂接；待审新资产不撤销当前有效图文，发现共同事实错误时仍按受影响范围阻断。媒体/步骤失配继续沿用现有held规则，回退及A→B→A不得复活旧审核。图文进度、视频观看、作答与实践状态分别保存；单纯增补媒体不重置前者、不覆盖当次题目/判分快照。补弱先落可访问图文，未就绪视频定位不得可点击。上传失败、失配、撤权和替换均验证，真实文件可播及字幕定位留实际媒体检查点。

F07采用隔离本地候选与独立数据；首批目标环境的ADP拒绝策略继续生效。若现有实现不能分别保存图文与媒体状态，须先按此契约补齐并受控验证，不能以配置伪装实现或放松当前保护。工程测试资产、审核身份及合成作答明确标记，真实题目审核记录按实际来源与版本导入；本轮不授予正式题目发布状态。

### 16.2 考纲、题库与作答数据模型

以下名称为拟建模型，不表示表、SQL或接口已存在；实施时沿用learn数据库访问、最小角色权限、初始化/前向SQL及审计约定。稳定实体ID、不可变修订ID与展示课号分离；所有关联使用ID和修订摘要，不以标题或课号作主键。

| 拟建对象 | 主要字段/关系 | 权威规则 |
| --- | --- | --- |
| `learn_certifications`、`learn_exam_specs` | 认证ID、课程ID、官方URL、核验日期、适用考纲版本、状态、规格摘要 | 外部事实保留来源和复核日期；未知官方判分细节不得写成已确认规则 |
| `learn_exam_domains`、`learn_knowledge_points` | 考纲修订、知识域权重、稳定考点ID、名称、状态 | 考点与课号分离；考纲变化通过新修订及明确映射处理 |
| `learn_knowledge_links` | 考点ID、课节/正文块/视频锚点/实践任务ID及当前映射摘要 | 一个考点可关联多个资源；课程发布时验证引用可达及时间点/文字一致性 |
| `learn_questions`、`learn_question_revisions` | 稳定题目ID、不可变修订、题型、题干、选项ID、正确集合、解析、考点、来源、难度、所属题池 | 练习/M1/M2题池互斥；已用于作答的修订不覆写；答案与解析仅服务端保存 |
| `learn_question_reviews` | 题目修订摘要、内容审核、答案/解析审核、审核人、结论与时间 | 技术与教学两类复核分别记录，岗位可由同一具备相应能力者兼任；作者自审不替代复核，模考另有非作者独立审题；修改题干/答案/考点/池别会使旧审核失效 |
| `learn_exam_blueprints`、`learn_exam_forms` | 考纲、计分规则、每域题型/分值、M1/M2身份、60题固定清单与顺序/选项映射、摘要 | 发布前验证题数、总分、域分值、池隔离、双审状态及答案完整性，不能静默凑卷 |
| `learn_assessment_attempts`、`learn_assessment_items` | 本人/授权/课程、诊断/练习/模考模式、试卷与题目快照、规则版本、首次/复做标记、状态、revision、开始/截止时间 | 尝试创建时冻结试卷、题目修订、选项ID与规则；用户不能选择答案快照、时间或成绩 |
| `learn_assessment_answers`、`learn_assessment_events` | attempt/item、已选选项ID、revision、幂等键、服务端确认时间、提交原因 | 只把成功持久化且服务端确认的答案用于计分；操作记录不等于答案保存成功 |
| `learn_assessment_results`、`learn_score_corrections` | 原始得分、每域得分/满分、耗时、已答/未答、有效性、规则摘要、纠正记录 | 原成绩不可变；纠错追加新记录和原因，报告明确原始/纠正后结果，不静默改旧分 |
| `learn_bookmarks`、`learn_error_records` | 本人、资源类型及题目/课节/尝试引用、错误类型、状态、最近练习 | 收藏及错题记录不复制不受控题干；原资源下架或失权即限制读取 |
| `learn_remediation_plans`、`learn_assessment_feedback` | 考点/证据/规则、建议资源/练习、用户确认、到期/修订、题目问题与处理状态 | 复用个人待办和反馈生命周期；补弱解释其证据来源，不自动宣称掌握 |

题库导入采用先校验后预览的批次协议：校验稳定ID、选项ID、唯一正确集合、单选唯一答案、多选至少两个正确选项、正数分值、考点引用、题池互斥、内容安全及重复摘要；错误定位到行/题，不部分发布。技术复核关注事实、唯一可辩护的答案集合、来源与适用版本，教学复核关注表述、难度及逐项解析；两类记录通过后才可上架。技术准确性与教学表达分别记录复核结论，岗位可由具备相应能力的同一人兼任；作者自审不替代复核，模考启用前至少由一名非作者独立审题。CSV/JSON等导入格式以版本化schema固定，原导入文件不包含真实学员数据，不向客户端发放全量含答案题库。模考题不得由复制题目ID、换题池标签或改写同一题干绕过M1/M2隔离；内容相似性审查由编辑/审核记录补足，摘要去重不能替代人工检查。

### 16.3 模考蓝图与练习判分

两套模拟卷均为60题/90分钟，按[官方考试指南](https://cloud.tencent.com/document/product/658/137832)采用40单选、20多选；官方明确多选错选/漏选不得分。本站暂配置单选1.5分、多选2分，共100分，完整正确才得该题分，不设负分。指南未列逐题分值，制作/发布前另核对分值依据；域内题型配额仍属内部设计。蓝图按知识域**分值**10/7/22/25/15/11/10配置，不把知识域题数百分比冒充分值百分比。与课程大纲一致的固定蓝图如下，M1和M2各自满足：

| 知识域 | 单选 | 多选 | 题数 | 分值 |
| --- | ---: | ---: | ---: | ---: |
| AI与生成式AI基础 | 4 | 2 | 6 | 10 |
| ADP产品定位与能力边界 | 2 | 2 | 4 | 7 |
| ADP核心功能与应用搭建 | 8 | 5 | 13 | 22 |
| 场景理解与方案设计 | 10 | 5 | 15 | 25 |
| 行业解决方案与案例落地 | 6 | 3 | 9 | 15 |
| 交付实施、评测与运维 | 6 | 1 | 7 | 11 |
| 安全合规与责任AI | 4 | 2 | 6 | 10 |
| 合计 | 40 | 20 | 60 | 100 |

每题指定唯一主计分知识域，其他考点可作补弱标签，避免一题在域得分中重复计分。判分使用选项ID集合相等与固定整数单位（如半分）计算，避免浮点累计误差；题序和选项展示顺序即使随机化也须在尝试快照中固定，刷新不重新洗牌。练习可在本题提交并持久判分后返回解析，模考只在完整交卷且当前有权访问时开放本人该卷解析。正确选项、解析、未开放卷的题干及计分内部字段不得预先进入HTML、loader/hydration、客户端JS、source map或作答DTO。

20题入学诊断从240练习题抽取，保存抽样规则、知识域覆盖和已见题信息；结果仅用于发现复习线索，不用小样本推断完整能力。诊断、练习、首次M1/M2和复做分别统计，立即复做不作为延迟保持证据。自评掌握与客观作答结果分别保存；主观自评、观看进度、AI反馈均不能覆写客观得分。考试结果也不能代替实践任务的规则/导师判定。

### 16.4 计时、保存、交卷与权限竞态

截止固化与内容交付使用不同权限：截止作业凭最小系统职责读取冻结计分材料、权威事件和截止前持久答案，按事件生效顺序写唯一结果或失效结论；不要求浏览器会话或当前课程权益仍有效，不向用户返回题文。课程已覆盖合法截止时，之后的自然到期不能使作业永远拒绝固化；更早生效的撤权/下架仍使尝试无效。会话退出只撤销当前会话，不中止attempt或延长期限。`submission_state`与`validity_state`分离，事件顺序未知时锁定答案并置`reconciling`，待权威证据核对后追加有效性结论；待核对结果不计首次有效完成或达标，用户可见核对状态。系统固化不绕过账号删除和保留期清理政策。

模考状态拟定为`in_progress → submitted`，另有`interrupted_access`与`invalidated_content`终止状态；尚未成功创建尝试不计开始。创建事务检查当前课程权益、账号、试卷可用及同人同卷在途限制；已知权益截止不足以覆盖完整90分钟时拒绝开考并说明原因；等于截止允许开始，并覆盖不足、恰好覆盖及并发撤权的反例，保存`started_at`和`deadline_at = started_at + 90分钟`。客户端倒计时由服务端时间校准，只作显示；改系统时钟、刷新、断线或更换设备不暂停/延长截止。尚未开始的模考不因用户只打开介绍页而计时。

每次保存均检查会话、本人、当前授权、尝试状态、服务端截止、预期revision与合法选项，事务锁定尝试后更新答案及事件。响应返回确认revision、服务端保存时间和已保存题数；页面明确区分“已保存”“待保存”“保存失败”。离线草稿可以恢复后尝试提交，但只有截止前服务端确认成功的答案计入成绩；不能以客户端时间、离线编辑时间或请求排队时间追溯接受过期改答。跨设备旧revision、重复与乱序写入不覆盖新答案，返回`ASSESSMENT_CONFLICT`并提供受权的最新状态，用户确认后继续；客户端不可自动无条件覆盖。

手动交卷与自动交卷调用同一确定性计分事务：手动请求先验本人当前会话与操作权，自动固化按本节最小系统职责执行；锁定尝试，重查状态/权威事件顺序/截止及题目修订和试卷的紧急失效标记，固定已经保存的答案，按冻结规则生成唯一结果并终止写入。同一幂等键返回同一提交结果，同键异请求拒绝；两个交卷、最后一次保存与交卷竞态均只能形成一个有效终态。手动交卷必须确认未答题数和保存状态，尚未保存的本地答案不得被展示为已交。截止到达后任何新改答均拒绝；服务端请求路径可惰性固化截止结果，独立Worker扫描到期尝试并补做相同事务。Worker延迟、租约重领、重启或浏览器关闭均不推迟`deadline_at`，不能为等待Worker而延长作答。

账号停用、账号注销（非退出登录）、课程到期/撤权须与在途状态协调：截止前失权中止该次测评，保留已保存答案及原因，不计失败或达标，不再接受改答或开放题文；恢复权益后另开有效卷，不续接被中止的旧截止。若已到90分钟截止且在截止前没有生效的失权/内容失效事件，则按截止前已保存答案固化交卷事实；当前失权仍不开放受限题文和解析；纯个人成绩与有效性摘要按第16.5节提供。已记录的中止状态不能被迟到自动交卷复活。事件顺序按权威生效时间判定，分别保存生效时间与观察/处理时间；迟到的撤权或紧急下架通知不能被当作截止后才发生。已知权益自然到期恰好等于模考截止时，视为覆盖完整90分钟并固化交卷，随后限制受限内容读取；主动撤权、账号停用或紧急下架与交卷同刻时，以阻断事件优先；无法核验顺序时保持待核对，不产生有效成绩。若交卷后才获知更早生效的阻断，追加有效性纠正记录并停止将该次结果计入达标，原分数与答案仍保留。读取、保存、交卷、报告、解析和Worker均复核当前权限；服务端保存必要事实不等于向失权用户授予读取权。

### 16.5 错题、报告与规则补弱

课程权益到期或撤销后，有效登录且账号未停用的本人仍可查看/导出按保留政策保存的成绩、有效性和纠正摘要；题干、选项正文、正确集合、解析及受限内部依据继续拒绝读取。账号停用、账号注销或删除仍按账号数据政策处理，不因允许成绩摘要而恢复登录或任何课程权限。

报告返回总分、每域实得/满分、已答/未答、作答耗时与数据来源，显示试卷/考纲/题目修订/规则版本、首次或复做、有效或失效状态。跨次趋势只比较满足明确可比条件的有效记录；题目暴露、规则改变、考纲映射差异或练习/模考模式不同须提示不可比，不能用同卷记忆得分宣称提升。两次80分以上只可作为内部备考建议，应显示来自两套有效首次模考及可比条件，不承诺官方通过，更不推断企业交付胜任。若已交卷结果后续纠正，建议按可见的有效纠正记录重新计算并保留变更原因。

错题记录包含具体考点、错误类型、来源尝试及后续练习结果；收藏只表达本人复习意向。来自M1/M2的错误可在有权的本人已交卷报告内复盘，但题干不进入随机练习、专项、诊断、复测抽题或普通收藏取题接口。补弱从240练习池选题并关联当前可见课节/图文/视频锚点，不以模考专属题充当补弱新题。题库不足或相关知识点无有效练习时明确显示缺项，由运营补齐，不重复包装已见模考题。

首版采用可解释的确定规则：根据每域样本量、错误考点、最近有效尝试与已见题状态提出资源和练习建议，显示“为何推荐”及证据不足情形，不引入自适应算法或AI判分。用户确认补弱计划后复用`learn_retests`/`learn_notifications`的时区、revision、延期/暂停/取消、去重和权限失效规则；立即重做记补练，满足实际间隔和等价条件的平行题才记复测。实践支线的两份平行任务与迁移评价继续走第15.2/15.3节，客观题补弱不能替代这些成果证据。

客观补弱使用`source_kind=assessment`和实际测评源ID，关联有效最终结果及纠正版本；不要求已有实践attempt、导师通过或实践任务变式。用户确认时选择同课程的已有个人目标，或明确确认创建该课程的备考目标；随后绑定获准练习题组与复习资源，再复用同一调度/通知服务。目标归属、两个来源外键的互斥/必填和对应目标类型须由持久约束及服务端校验保证。实践源仍使用`source_kind=task`与实践变式；客观题组不得写入实践达标。结果失效或有效纠正改变推荐依据时，旧计划进入待重排，用户确认后才更新同一计划revision；未知、无效结果不新建有效补弱计划。

### 16.6 修订、下架、纠错与数据生命周期

普通题目更新新建不可变修订，经双审后用于后续尝试；已开始/已交卷尝试保持原快照，不能在中途替换题干、答案或规则。普通课程正文仍只展示当前发布版本，测评快照只为审计和本人获权复盘提供必要记录，不产生旧课程浏览、旧文件授权或任意历史教材下载。题目/试卷发布与课程发布关联检查当前考点映射，但不能将每次文字修订视为重新授予已撤销资源。

紧急题目下架必须记录影响范围、原因、执行人和有效时间：阻止新取题；将含该修订的进行中模考标为`invalidated_content`，保留已保存记录、不计失败或达标，并通知用户以有效试卷重新开始。不能删除问题题后继续沿用原60题/100分成绩。重开前重新验证完整蓝图、双审与M1/M2隔离；题库不足时暂停受影响新卷，不临时借练习题或另一套卷的题。已交卷成绩保留原值，另追加纠正记录及受影响报告/建议的变更说明；不得静默重算或删除学员历史。

题目反馈以题目修订/attempt为锚点，用户只能看到本人反馈与处理状态；运营按课程职责分配复核，记录受理、调查、修订/不修改理由、关闭及通知，不能因反馈直接修改计分。用户注销、删除、导出与30天恢复期沿用既有规则，涵盖作答、成绩、收藏、错题、补弱和反馈中的个人记录；日志最小化保留90天、备份滚动30天。本人导出过滤当前无权题干/解析，保留获准个人答案、结果与必要缺失说明；恢复必须重放删除/撤权及试卷失效记录，不复活已下架题或在途尝试。内容审计按教材治理保留必要非个人元数据，不能以审计为由无限保留可识别的个人作答。

### 16.7 路由、DTO与后台作业契约

| 拟建入口 | 服务端职责 |
| --- | --- |
| `/learn/courses/:subjectId/certification`、`/learn/courses/:subjectId/diagnostic`、`/learn/courses/:subjectId/practice` | 本人考点地图、诊断与练习配置；仅返回当前获权和已上架练习范围 |
| `/learn/courses/:subjectId/errors`、`/learn/courses/:subjectId/bookmarks`、`/learn/courses/:subjectId/remediation` | 本人错题/收藏、可解释补弱与待办；下架和失权过滤 |
| `/learn/courses/:subjectId/exams`、`/learn/assessments/:attemptId`、`/learn/assessments/:attemptId/report` | M1/M2入口、作答与交卷报告；路由ID不能提升他人记录权限 |
| `/manage/courses/:subjectId/certification`、`/manage/courses/:subjectId/questions`、`/manage/courses/:subjectId/exam-forms`、`/manage/courses/:subjectId/feedback` | 考纲映射、批次导入、双审、试卷发布/暂停、问题处理；管理职责分离 |
| `/api/learner/assessments/...` | 创建、读取、保存、交卷和报告使用固定本人上下文；写入有Origin/CSRF、revision及幂等校验 |
| `/api/manage/assessments/...` | 编辑/审核/发布/下架/纠正分别验证当前职责与对应修订；管理读取也有权限范围 |

`AssessmentPlayDTO`只包含题目展示、选项ID、本人已保存选择、确认revision、服务端时间/截止及状态，不含正确集合、解析、未开放试卷清单或内部审核记录。`AssessmentSummaryDTO`仅返回本人分数、有效性、用时及纠正摘要，按账号身份和保留政策授权；`AssessmentResultDTO`另在满足本人交卷、当前题文权限及允许复盘条件时附加题干与解析，不把两类DTO合并为一个必须有课程权益才能读取的报告；运营默认看聚合指标及问题元数据，不自动取得全体作答正文。编辑与双审接口可按职责读取所需答案，但该DTO不得复用于学员SSR或公共试看。教练尚未开放时测评仍可运行；将来L3只能读取当前获权且允许解释的结果，不能提前取得模考答案。

新增错误契约包括`ASSESSMENT_CONFLICT`、`ASSESSMENT_DEADLINE_REACHED`、`ASSESSMENT_ALREADY_SUBMITTED`、`ASSESSMENT_INTERRUPTED_ACCESS`、`ASSESSMENT_RECONCILING`、`EXAM_FORM_UNAVAILABLE`、`EXAM_INVALIDATED_CONTENT`、`QUESTION_RETIRED`、`QUESTION_POOL_INSUFFICIENT`；无权与不存在对象仍避免泄露他人状态。截止/失效是明确终态，不标为自动重试；客户端可查询幂等操作状态确认结果。

后台作业复用独立Learn Worker和RDS持久任务、租约、唯一业务键及有限重试：截止固化、题目失效影响处理、纠正报告/建议更新、补弱待办及保留期清理。作业绑定用户/课程/授权/尝试或修订摘要，不携带浏览器Cookie或全库权限；执行时重查状态：用户内容交付重检当前委托，截止固化按16.4节最小系统职责和权威事件顺序处理，不以用户会话或当前权益存续为前提。截止正确性由每个读写事务保证，不依赖轮询准点。异步影响作业只负责批量更新与通知，题目/试卷紧急失效的权威标记必须在每次读写与交卷事务立即检查，不能等批处理完成才阻止有效交卷。作业失败保留requestId和可追踪状态，人工重试不得重置截止、覆盖原成绩或重复发待办。

### 16.8 需求映射、验证与运营验收

| 需求/验收 | 主要交付与任务 | 受控功能核查重点 |
| --- | --- | --- |
| R-CERT-01 / AC-CERT-01 | 考纲、知识域、稳定考点与课程资源映射；L2-F12、F07 | 引用缺失、跨课程、失效映射阻断；课号调整不改变考点身份 |
| R-CERT-02 / AC-CERT-02 | 题库导入与独立双审；L2-F12 | 坏行/重复/答案不完整、作者自审、修订后旧审批、题池混入均拒绝 |
| R-CERT-03 / AC-CERT-03 | 20题诊断、各类练习及确定性判分；L2-F13 | 单多选/空答/重排/重复提交，首次与复做、自评与客观结果分离 |
| R-CERT-04 / AC-CERT-04 | 错题、收藏与本人复盘；L2-F13 | 跨人读取、撤权/下架、M1/M2题进入练习池均拒绝 |
| R-CERT-05 / AC-CERT-05 | 两套蓝图、分值及专属题隔离；L2-F14 | 40+20/60题/100分/七域分值一致，答案不预下发、缺题不凑卷 |
| R-CERT-06 / AC-CERT-06 | 90分钟计时、保存和唯一交卷；L2-F14 | 假时钟、断网、乱序、多设备、并发交卷、迟到Worker、截止/撤权竞态 |
| R-CERT-07 / AC-CERT-07 | 知识域报告与可比性；L2-F14 | 满分分母、样本不足、暴露/复做、失效记录及纠正记录不误导 |
| R-CERT-08 / AC-CERT-08 | 规则补弱与个人复测；L2-F15及F06 | 可解释推荐、练习池隔离、确认后排程、取消延期去重、实践义务不被豁免 |
| R-CERT-09 / AC-CERT-09 | 快照、纠错与个人数据生命周期；L2-F15 | 普通更新不覆写、紧急失效不计失败、纠正留原分、恢复不复活权限 |
| R-CERT-10 / AC-CERT-10 | 内容运营、问题反馈与真实试点闭环；L2-F15、F07、F08 | 复核日期、审核/反馈可追踪、内容覆盖与学习指标各自定义、未验不宣称通过 |

F阶段用正式业务代码和确定性数据/受控时钟验证上述状态与拒绝路径，不调用真实腾讯云、阿里云或模型；题目正确性/内容审核记录与工程测试分别保留。I阶段验证真实SSO/RDS事务、多连接竞争、Worker重启、权限传播及发布/下架/纠错贯通的数据正确性，不作性能结论。

P阶段保留现有72会话（50名线下学员、2名教师、20名自学者）、10路视频、5个AI执行或排队的组合负载及全部原阈值，另增加测评轮次：同一20名自学者每10秒实际保存答案，持续30分钟，取得至少3600次保存样本；另运行三批集中交卷，每批20人同截止窗口，其中10人手动、10人自动，手动/自动分别至少30个有效样本。自动交卷样本须实际到达90分钟截止，不推进假时钟作为P时效证据。三个交卷批次分别使用完整真实90分钟期限，交卷采样可在30分钟答案保存窗口之外安排；不以20个账号同时重复开启同一试卷在途尝试凑样本。原30分钟组合负载的15个AI父请求、正常18次派发保持独立。测评追加轮次的三个交卷窗口各触发一批5个真实AI父请求，沿用L2的2个优化/迭代、1个A/B、2个资料问答及不同合法账号配置，共额外15父请求、正常18次派发；两类轮次合计30父请求、正常36次派发，重试另记。仅在这三个登记窗口追加，禁止为保持5路常驻而无限补发；各窗口保持72活跃会话、10路视频和普通请求，记录交卷时实际AI执行/排队及全部错误。追加样本、费用预算和证据单列，超预算时如实阻断对应P轮次，不用替身或空闲连接补足。20人属于原72人，不另凑空闲登录连接。记录每次服务端接收、确认、截止、固化结果和报告可读时间；从服务端收到有效手动交卷或实际到达截止起到报告可读P95≤5秒为新增待验目标。零丢失已确认答案、零重复有效成绩、零到期改答；不得丢弃失败样本，故障注入另记，不与正常负载混算。原页面P95≤3秒、翻页P95≤200ms、已确认状态跨设备刷新≤5秒、媒体P95≤5秒及其他PRD阈值均不得降低。P02由目标学员走通诊断→学习→练习→补弱→M1→复习→M2及实践成果/真实间隔复测/迁移成果与评价，记录发生时间和辅助条件；未完成实际间隔不得以即时重做替代。

运营指标区分内容覆盖、练习行为、有效首次模考、复做、补弱与实践成果；得分变化、课程任务完成或自报官方考试结果均附样本与来源，不能自动写成平台承诺的通过率或能力达成率。官方考试信息复核、题目问题处理、试点反馈和修订形成可追踪闭环。L2-F07交付ADP文档、题库与实践支线的受控集成及增量媒体机制，成品媒体与真实验证在集成后逐课补齐，L2-F12—F15交付测评业务，首批 L2-F08 回归关闭边界，真实课程按后续课程检查点单独联调、验收和发布；保留两个工具和D16的原验收义务，所有新增真实验证仍为NOT_RUN。

## 十七 文档记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| 1.0 | 2026-10-19 | 依据PRD v1.3及zhiqiran当前源码建立FDE应用方案，明确四项规则、云PG事务、统一认证、私有下载、测试和部署边界 |
| 1.1 | 2026-10-19 | 对照未变的PRD及仓库快照复核：补班级授课与试用边界、正文块阶段权限、函数直调及CSRF、审批/发放退役、派生失效、安全预览、任务委托、共享回收和迁移/测试边界；同步任务依赖及验收 |
| 1.2 | 2026-10-21 | 数据库统一为阿里云RDS PostgreSQL；改用服务端标准连接/事务及全新初始化；无旧数据转移、无迁移记录表；真实RDS验证留待购买实例后的开发阶段 |
| 1.3 | 2026-10-22 | 以docs/fde为唯一文档源；存储改为OSS私有桶与RAM服务身份，补配置、取流、回收及云能力替代映射；同步任务/验证/估算，云资源与运行验收均未执行 |
| 1.4 | 2026-10-22 | 同步已实现的共享OSS配置/适配器及xyz环境模板与加载器；明确本地模拟检查和FDE业务/真实OSS验收边界，未创建云资源 |
| 1.5 | 2026-10-22 | 部署改为云效基础版+ACR个人版+SAE+RDS PostgreSQL+OSS；定义GitHub Push到SSR/API自动发布、镜像绑定、门禁/回滚及SAE凭据适配边界；仅文档同步，未创建云资源 |
| 1.6 | 2026-10-27 | 已采纳apps/learn与@zhiqiranxyz/learn；泛化多课程模型，明确线下班级与线上无班随到随学分支，新增三种媒体、个人进度、任务证据、教练、工具和复测设计；保留旧文件名、历史快照及FDE任务编号用于追溯，现有FDE_环境读取契约明确兼容；仅文档调整 |
| 1.7 | 2026-10-27 | 文档集中迁至zhiqiranxyz/docs；补齐交付方式与个人条件指纹、导师独立复核权限、无课程成果与作业、公开入口、试点到正式分阶段门禁、www真实部署和兼容回滚；完善AI派发/预算/排队及不确定结果恢复，消除旧班级字段和验收前置造成的实现歧义；仅文档审查修订 |
| 1.8 | 2026-10-27 | 对齐实施计划v2.0的L1/L2/L3与F/I/P/RELEASE：开发不连真实阿里云或计费模型、不做性能；真实联调与发布按期串行，全部性能及恢复时限在正式发布前P实测；拆分V01—V07，补fixture/real、流水线准入及分期前向SQL与数据保全，旧任务只保留历史映射；不改变产品范围或验收数值 |
| 1.9 | 2026-10-27 | 对齐实施计划v2.1全面复核：补各期数据生命周期、成果比较及混合课节一致性；先判模式再加载凭据，明确RELEASE/生产注入；修正真实流水线与部署验证顺序、前期修复承接，以及正式schema/内容/审批准备，不改变产品要求或性能阈值 |
| 2.0 | 2026-10-29 | 新增apps/tool及Tool Worker承载两工具，授权复用prompt-optimizer且优先交付原创提示词工作坊；www仅链接，tool_*资产/运行与xyz_ai_*共同账本明确归属，补A/B、SSO/旧入口迁移、受控上游升级、部署影响与质量/负载追踪；仅文档 |
| 2.1 | 2026-10-29 | 修正learn/tool/共享执行域DDL及附件回收归属；具体化core传输桥接、导师读取契约、重试/格式修复、实际并发席位和版本队列/验收一致性 |
| 2.1.1 | 2026-10-29 | 按用户建议以工具顶层路径组织子页，提示词历史/资产归/prompt-optimizer，问答历史归/document-qa；同步归属校验、任务与验收，公共执行能力及阶段范围不变，仅文档 |
| 2.1.2 | 2026-10-29 | 将tool最小本地检查、fixture/凭据隔离及零云出站明确到F09-01，阶段runner在F09-03补齐；同步启动与验收引用，不开发代码 |
| 2.1.3 | 2026-10-29 | 同步L1-F02-02公共SQL/事务、AccessService、SAE OIDC角色凭据与对象桥接、持久作业端口的受控实现；真实云、完整业务和阶段runner仍按计划接续 |
| 2.1.4 | 2026-10-29 | 同步F02-03及整包：runner/模式与集合门禁、开发工作台持久SQL、生产real入口与Docker/关闭的Flow契约静态检查；真实环境和领域业务待执行 |
| 2.1.5 | 2026-10-29 | 同步F03-01课程配置/稳定ID注册、SQL工作稿与角色DTO、www独立合成公开数据及安全文本Markdown子集；媒体与发布协议待后续任务 |
| 2.1.6 | 2026-10-29 | 同步F03-02固定候选与预览取回记录、独立审核/准入、产物指纹和同nonce激活、单调工作稿/策略代数及当前内容原子发布；真实环境及完整编排待验 |
| 2.1.7 | 2026-10-29 | 同步F03-03编排、必需依赖、当前师生SSR、跨班/结课一致与派生使用图/代数失效；整包受控完成，真实运行与后续资料/授课仍待验 |
| 2.2.0 | 2026-10-30 | 接续2.1.20保留L1-F01—F07及F08-01共22子任务DONE、下一F08-02；对齐PRD1.5.0/计划2.4.0，将ADP FDE设为首门线上课，新增learn认证测评模型/权限/蓝图/计时/判分/报告/补弱/纠错及F/I/P移交；原资料问答六单元并入实践支线，工具、导师/复测/迁移及D16义务不减少。新增4包12子任务均未开发，全部Gate与新增运行验收NOT_RUN；仅文档 |
| 2.2.1 | 2026-10-30 | 独立L1-F08-02执行更新：交付策略受控完成，共23子任务DONE，下一项03；详细结果保留在本文末尾及02回执，真实部署与全部Gate NOT_RUN。 |
| 2.2.2 | 2026-10-30 | 交叉审查：补内容生产输入、补弱带类型来源/目标、系统截止固化与用户交付权限分离、成绩摘要、待核对有效性、退出登录语义和有界测评负载；实践迁移验收明确。只修改设计，既有实现及NOT_RUN范围不变。 |
| 2.2.5 | 2026-10-30 | 接续2.2.4保留L1独立审查结论；同步大纲v1.3内容契约和官方考试规则来源。补七行业与逐项覆盖，不更改测评计分数值、模型边界或Gate状态；仅文档。 |

### L1-F03-01当前实现映射

`packages/core/courses`定义严格输入与分角色类型；`courses/public`为独立公开契约，不导入受限课程类型。课程配置容纳课程/科目元数据、三种课节、九项教学单元字段、显式稳定节点/块ID及D/T/C/F等原编号字段。两份`apps/learn/content/fixtures/*.json`为合成工作稿，视频/字幕仅逻辑资源引用，不冒充实际媒体或正式教材。

`apps/learn/src/server/courses.server.ts`与`db/initialization/003-courses.sql`提供工作稿导入/读取、ID身份注册、摘要冲突、审计及当前内容分角色读取。创建职责和逐科目编辑职责独立配置，中央isAdmin不授予它们；已有management/preview也不自动产生编辑权。导入不改当前内容表、不批准下载、不自动推进教学验证或发布。`/manage/courses`为受控管理页，API角色由固定路径决定，学员逐块复用AccessService，未开放块不返回正文/标题/源路径/媒体键；管理视图恢复或登出信号先清空再校验。稳定ID注册不保存旧正文，移除后仍保留身份以防将受限ID降级为学员内容。

www的`/courses`与`/previews/:publicItemId`仅读取独立`public-catalog.json`；公开样例是本地自检准许展示的合成文本，不引用受限正文，不代表外部发布或正式教材批准。默认www构建为fixture且不读.env；`verify:local`白名单环境/出站拒绝并验证类型、21测试、构建、公开SSR/未知ID404与产物标记扫描，显式real才使用原基础设施加载。现有www旧Skill接口迁移和构建兼容警告仍由F09/F08接续。以上为F03-01历史切片；F03-02当前实现见下，完整编排仍由03接续。真实跨应用、RDS/SSO/媒体、安全与教学、性能/外部发布保持NOT_RUN。


### L1-F03-02当前实现映射

`courses/publishing`严格约束L1线下发布计划及prepare/review/artifact-review/publish命令；`publishing.server.ts`固定management身份并检查路由科目和候选归属；`004-publishing.sql`提供具名SQL操作。`/manage/courses`增加固定候选、管理/学员/教师预览、证据引用、分项审核、产物指纹与发布状态。候选切换忽略旧异步预览；后台恢复/登出沿用先清空再复验。角色预览只供管理职责，既不创建学员权限也不提供候选教学下载；取回记录不证明独立人工签收或原件已完整审阅。

准备绑定工作稿/当前摘要、单调draft_revision/policy_revision、payload、计划、正文/文件使用绑定、各文件SHA、审批指纹及publish_nonce。文件仅使用预先独立登记且ready的固定产物；本任务不生成PDF/DOCX、不上传OSS。每个产物按asset+binding+SHA+subject+audience+purpose+condition+approvalNonce独立审核，衍生件不沿用原件批准。媒体要求类型/ready与相同或更严格的环节、全部指定开课引用，拒绝用较宽松文件绑定绕过阶段。

创建/编辑、content_review、safety_review、teaching_review、artifact_review、publish逐科目独立授权；保存教学verified标记不产生教学审核。内部trial必须有content/safety审核和必需产物批准，受众须为未过期/未撤销内部测试登记且已有有效权益/教师职责者；试用不会创建enrollment或授课职责。撤销测试登记只收紧已有trial_access，不因登记恢复而自动复活。formal另要求教学审核、authored内容及只允许独立DB管理身份登记的同候选digest/nonce/releaseScope教学、功能、容量和试点确认，Web不能创建准入。F中正例均为纯合成本地记录，不代表上述真实验收或发布授权。

发布锁定科目、候选、代数及正式准入记录，重核职责、摘要、策略代数、审核序号、必需批准及试用受众；同一事务替换当前正文/目录/绑定和网站状态，激活准备时的同一审批nonce及publish_nonce，退役失配许可/发放，更新当前摘要、审计和通知/清理检查outbox。任何事务步骤失败整体回滚；提交后通知尚未处理仍按当前SQL事实鉴权，不依赖缓存。无历史正文恢复接口；成功或被新工作稿/候选替代的payload清空，旧候选只保留协议摘要和审计。当前work稿仍可继续编辑。

工作稿A→B→A通过单调代数保持旧候选失效；审批撤销、文件/源依赖/条件/职责变化在最终提交时拒绝旧准备。当前资产/绑定收紧及撤销将相关下载目标置inactive，旧字节/条件或approved布尔恢复不会复活旧许可；新准备生成新nonce。普通标题/排序及未变条件复用当前有效nonce，单引用条件变化只更换该引用目标，其他有效引用保留。RDS真实多连接/死锁/重试、当前源更新的完整派生失效和共享对象回收分别留I及F03-03/F05/F08；本地PG只证明受控结果正确性。www继续独立公开数据，当前教材trial/formal状态不自动把受限正文或清单对外发布。


### L1-F03-03当前实现映射与整包边界

`courses/arrangement`提供显式目录命令、按父子/排序的当前目录、可见性和必需依赖校验。`/api/manage/courses/:subjectId/arrangement`绑定management及逐科目editor，Origin/CSRF与expectedDigest控制；增删/排序/分组/改名/隐藏恢复只改工作稿，移除节点及子节点保留母稿课节和稳定块ID，添加可直接共享引用同一课节。原JSON导入继续支持新课节/母稿；无需修改页面组件或代码。空目录可保存工作稿，但不能冒充已发布课程。

课节可声明`requirements.lessons/assets`。准备时JS与SQL均拒绝必需课节缺失/隐藏/循环、必需输入缺少相同课节可见下载绑定或未标必需；必需文件批准沿用02的最终提交检查。读取时再按当前权限检查，必需输入撤销会使lesson availability=blocked、正文和直连接口停止交付；教师自己的阅读不被学员下载条件强制控制。共享引用按当前身份/课次选择合法路径，一处隐藏不删除字节或影响另一合法路径，最后路径失效后所有直接对象访问拒绝。

`005-arrangement.sql`增加派生产物代数及来源/使用依赖。每个PDF/ZIP等逻辑输出登记来源内容/文件SHA，组合件可额外绑定确切source binding的conditionDigest/releaseNonce，防止因另一路合法引用而交付一个包含隐藏引用的整体。当前读取在AccessService原规则之后验证来源摘要、角色/课次/阶段、使用引用、循环及传递依赖。源正文变化会使旧PDF及含它的ZIP失效，即使输出自身SHA不变；单调invalid标记阻止A→B→A自动复活，撤销相关下载目标。受信管理/后续作业端显式登记新generation后，仍必须经过新的独立目标审批，不能沿用已退役nonce。Web无代数登记、依赖表写入或base授权函数执行权；物理字节不由隐藏/移除操作回收。

新增`/learn/courses/:subjectId`和`/teach/courses/:subjectId`固定角色SSR，只显示当前授权DTO和稳定锚点。路由保留TanStack已解析的context对象，再由有界服务器输入序列化，避免丢失班级/课次。当前内容与摘要/输入可用性在同一SQL快照读取；If-Match过期返回CONTENT_CHANGED/409，显式历史/旧候选参数拒绝，隐藏/移除node直链404。前后台恢复或登出先清空再复验；无浏览器正文持久缓存或历史选择。班级只保存科目/权益/开放事实，获准结课与在读班读同一当前内容，归档本身不延权。

本轮整包F03仅为本地受控功能验收：127个learn、21个www测试及19组HTTP/SSR通过，无真实云/模型/性能/教学或外部发布。派生检查依赖受信生产者完整登记的来源清单，固定PDF/ZIP只是协议字节夹具，不证明真实转换器、任意压缩包内容识别或文件交付已完成；F05/F06接生产者/网关和实际原件预览。RDS真实多连接/角色、通知/共享对象回收、教材和部署继续由F04—F08与I/P/RELEASE验证，全部Gate仍NOT_RUN。


## L1-F04-01受控实现（2026-10-29）

006仅用于确认空L1库的独立初始化，真实目标顺序001→002→003→004→005→006→permissions；Web/Push不DDL，已有真实数据时另备兼容前向SQL。learn_people_admins按科目授权班级/职责管理，首位管理员由独立DB管理身份配置，不因中央isAdmin、课程创建/编辑/预览或教师身份自动获得。管理员可显式授予他人本科目管理职责；不能自行新增职责、跨科目授权或授予全局课程创建权。

/manage/classes的SSR与/api/manage/classes分别鉴权；固定管理surface的命令按科目行锁和expectedRevision比较执行，成功单调增代，失败整事务回滚并返回409或可重试503。配置班级、有效期/归档、成员、教师和课程职责均写现有权利表，无第二套生效布尔。teacher/read、editor、management/preview、独立审核和publish职责分别维护；任一职责不隐含其他职责。授课教师另须learn_class_teachers本班绑定及当前有效科目教师职责；课程教师撤销退役本班绑定，恢复课程职责须显式重指派。缩短教师职责期限也退役超过新期限的班级绑定。

邀请绑定确切统一认证userId及科目/班级或单一课程职责，服务端生成256位随机令牌，仅存SHA-256；纯文本链接只在创建响应展示一次，管理列表/审计不包含令牌。无邮件发送、真实账号注册或外部身份查询。/invitations/:token及/api/invitations/:token固定learner身份，接收者确认后才原子创建本地最小身份映射和成员/班级课程权益或指定职责，停用账号不重启。重复接受只回报原接收事实，不再写权限；已用邀请不能恢复被撤成员/职责。撤销、过期、发起人失权、收件人不符拒绝；成员/职责显式调整及班级政策收紧使对应旧待接邀请退役，A→B→A不恢复。有效班级权益每人每班最多一条，旧权益保留为inactive；续期仅调整最近一次权益。

/workspace/classes与/api/learner/classes仅列本人有效成员+班级课程权益的班级；/workspace/teaching与/api/teacher/classes仅列课程教师+本班指派交集。有效期限取班级/成员/课程权益交集，归档须显式alumni_access_enabled及未到期；继续访问仍沿用当前已开放课次规则，不新增课次/手动发放、下载审批、internal_test标记或trial_access。自学权益不创建/要求班级；个人目标与他班保持独立。所有受限页面private/no-store，邀请另有no-referrer；切后台、BFCache和跨标签退出清除旧视图并重新鉴权。固定fixture登录仅可选两个合成账号，real模式无此入口。

[01受控证据](./execution/learn/L1-F04-01/attempt-01/review.md)：143测试/22组本地HTTP，含实际PGlite事务、最小Web角色、SSR/双账号/重开持久目录。F04-02/03接课次/发放/线下补记，F05/F08接文件网关、通知和交付；RDS多连接竞争/真实SSO/真实RAM仍移交I，全部指标与教学验收留P。所有Gate NOT_RUN。


## L1-F04-02课次与发放受控实现（2026-10-29）

新增007空库步骤；确认空L1库由独立DB身份按001→002→003→004→005→006→007→permissions完整初始化，禁止Web/Push DDL。本轮同时修订001的stage_key/精确bindingId与统一课次鉴权、004/005发布manifest及派生依赖读取、006本人已开放课次列表。已有真实数据不重跑这些脚本，须在I前准备兼容前向SQL。旧本地fixture若仍保留旧字段/旧鉴权/旧发布函数，bootstrap明确拒绝并保留数据；选择新LEARN_FIXTURE_DIRECTORY建立当前本地空库，不清旧库或静默降级。

固定teacher路由/teach/classes/:classId及同源/api/teacher/classes/:classId/classroom同时核验科目教师与本班指派，管理/编辑身份不能代行。命令支持create_session、open_initial、close、release_stage、revoke_stage；新课次默认关闭，时间/标题为教学安排而非自动发放计时器。各次操作带requestId、expectedRevision与expectedPolicy（课程当前摘要、绑定/代数/可见性/审批、课次和发放事实指纹），科目行锁/CAS内原子保存命令回执、事件、审计和有效发放。相同请求同参数只回原回执；不同参数409，重放不再写权限，失权后即使已有回执也拒绝。网络响应不确定时可明确用同一请求重试，不自动生成新请求重放。

课程正文块与文件发布计划可配置stageKey；它参与绑定条件指纹，发布后持久为stage_key。无显式值的手动文本用目标ID独立成环节，媒体块及播放附件默认共用assetId，显式媒体环节必须一致；同环节发放在同事务处理当前课节内所有合法学员绑定。初始清单确认只开放inherit_lesson，手动环节不随初始开放或新课次继承。教师不能改课程内容/受众/绑定、授予下载审批或把讲义转为学员资料。必需初始输入无可见且当前批准的下载绑定时，开放命令拒绝且不写事件。

learn_delivery_epochs保留绑定墓碑和单调generation；已发布绑定的目标/节点/课节/offering/模式/用途/环节/条件/nonce/状态改变，文件当前SHA/分类/对象变化、对象状态/所有权变化及祖先隐藏/重挂等均退役受影响发放，A→B→A或删除重加不能重置。learn_delivery_grants为每次明确操作的新事实；退役行只收紧，重新确认创建新行，绝不将旧行改回active。关闭课次退役全部初始/手动记录，重开仅确认当前初始清单。旧learn_releases只兼容第一代可信夹具记录，Web不能写，inactive→active拒绝，后续显式发放统一走新命令。

新常规第一代绑定随已有开放课次引用当前内容；新增手动绑定未发放；普通正文措辞/改名/排序不退役。发布更新节点时避免临时清空既有parent_id，以免未变的父子关系被误认成教学条件变动。来源/用途变化后的初始绑定须教师逐课次重新确认，下载审批仍独立且不会被发放命令创建或恢复。

/learn/classes/:classId/sessions/:sessionId及其同源API只返回本人有效cohort、成员、期限、课次和每个确切bindingId当前获准的正文/附件元数据；无对象键、原文件地址、讲义、内部答案或未发放材料。AccessService新增可选bindingId精确约束，并逐项用相同发放helper/既有下载审批/派生依赖规则核验；同文件另一节点/环节/用途不能替代本绑定。个人自学仍走独立权益，不查班级发放。师生SSR private/no-store并在页面恢复时清除旧视图、重验权限。实际私有字节/Range/预览网关由F05/F06接续，本次只交付统一授权端口和材料DTO，不返回假下载链接。

[02证据](./execution/learn/L1-F04-02/attempt-01/review.md)：learn166/www21测试、双构建、25组learn HTTP及公开SSR通过；实际PGlite事务/最小Web角色/文件目录重开与本地HTTP，不代表RDS多连接、真实角色/SSO或性能。下一项03完整课堂流程/两班/新实例/线下补记及包级复核；I/P/RELEASE和所有Gate均NOT_RUN。


## L1-F04-03及班级包受控收口（2026-10-29）

008增加learn_offline_delivery_notes：同一requestId回执、当前授权教师/班级/课次及学员资料编号、实际发放时间occurred_at、数据库补记时间recorded_at和纯文本自述。固定teacher入口沿用科目教师+本班指派，校验当前有效账号/期限，关闭的授课实例可以补记；归档班仍遵守现有授课操作限制，不从学员结课继续访问推导教师写权。只有明确record_offline命令能新增事实；未来时间、未知/跨课节/教师材料、未确认、空/重复编号和请求冲突均拒绝。已撤资料可以按仍保留的本科目/课节逻辑绑定编号补记，未知或已删除编号不做猜测映射。

事实写入只影响幂等回执、补记表和审计，不更新session.opened、有效发放/事件、download targets/approvals、成员/权益、binding generation、class revision或策略指纹。它是教师自述过程，不证明当时下载/发放许可，也不恢复线上权限。重复请求只回原回执，仍重新鉴权；事实与权限分栏显示，实际/补记时间同时保留，正文/原文件/历史内容不写入记录。原classroom_context封装加入当前授权班级的offlineNotes；内部base函数不授Web/Worker，学员材料API不包含补记。

教师补记表单可选择当前清单或填写原线下清单编号，明确确认仅补事实；已用或失权请求不能借重试复活。401/403及重验失败清除旧资料和补记，4xx须重新确认、不直接重试。学员页增加明确“刷新当前材料”，等待或重验失败立即隐藏旧材料；仍用原中央会话，由SSR loader重新核验所有权限，无自动翻页发放或隐式角色切换。页面恢复/跨标签退出继续沿用已有访问边界。

整包[03回执](./execution/learn/L1-F04-03/attempt-01/review.md)覆盖01/02/03并集：管理邀请/成员与教师指派→独立课次→初始及手动材料→师生当前SSR；两个实际合成身份、两个班和重做实例独立，重复请求/撤销交错不复活，结课继续访问同一当前正文，成员撤销后旧会话刷新拒绝。HTTP经过真实受控发布扩大已登记内部试用受众，未绕过trial_access；补记在未开放/撤销后均不授权，文件目录重开后只保留原事实。

当前空L1库完整001—008→permissions由独立DB身份执行；008为增量本地fixture步骤，真实Web/Push不DDL，既有真实数据前向兼容与角色部署仍交I。learn178/www21测试、双构建、28组learn HTTP及公开SSR通过；F04整包DONE，所有Gate NOT_RUN。实际文件网关/HEAD/Range/预览/打包/转换/离线备用件继续F05/F06，教材及交付继续F07/F08；真实并发/身份/云及全部性能/教学/外部发布仍留I/P/RELEASE。下一项F05-01。


## L1-F05-01实施补充：当前文件审批和真实本地图片审阅

2026-10-30，[01回执](./execution/learn/L1-F05-01/attempt-01/review.md)为195测试、构建、31组本地HTTP通过。新增core/courses/file-review独立契约与管理SSR/API/PNG页网关，www不消费该子路径；未重跑www，也不登记F05整包或02/03。Gate全部NOT_RUN。

审批绑定当前binding/asset/登记对象SHA、用途、受众、条件摘要、original_file交付方式及单调delivery generation，生成固定fingerprint和approvalNonce。当前切片支持download用途的PDF/DOCX；教师原件不能配置为学员受众，其他用途/格式/交付方式拒绝。独立逐科目artifact_review职责及账号每请求检查；teacher、editor、management preview或中央isAdmin不能替代。预览准备不批准原件；全部页由同一审批者逐页取回、页面加载、明确确认与说明后才可决定。HTTP取回回执只证明交付，加上人工确认形成审阅声明，不声称机器证明人读完。

009增加请求、PNG页、逐人逐页回执、幂等命令及file_approval_uses。Web无表访问权，只执行具名索引/准备/取页/决定函数；可选独立learn_preview_runtime仅有私有输入、登记和失败3函数，无审批权。受信父端校验字节哈希/类型/长度并登记转换结果，原生转换进程只收任务目录中的文件，环境不含DB/OSS凭据。审批、目标/nonce/用途记录、审计及决定人/时间同事务。revoke/reject退役目标；旧命令只返原回执不重新授予。换源、隐藏或使用条件A→B→A及角色撤销恢复使旧预览永久失效。001/005的取用检查追加file_approval_current，以新审批记录捕获的generation/指纹核对当前，即便旧active布尔尚在也拒绝。F03遗留固定审批未回填为真实审阅证据，真实准入前须盘点/重新批准。

PDF使用Poppler pdfinfo+pdftoppm；DOCX经LibreOffice headless转PDF再栅格。5MiB输入、12页、总PNG8MiB、每页最大1400边，数据库上限1600边。DOCX先检ZIP路径/重复项/加密/扩张比/总解压量及危险XML/外部关系，不执行输入字符串或shell；加密PDF、超页、解析失败一律拒绝，不回退原件/HTML。PNG网关每请求再授权及验哈希，no-store/nosniff/CSP sandbox；不存在原件预览地址。UI只有受控img，无PDF iframe/embed/object。已逐页检查两份双页中英文/表格样本。

当前实现为macOS本机受控原生转换器，依赖工作区bundled Python、Poppler26.05.0、LibreOffice26.8及系统Heiti TC字体。fresh短路径任务目录、清理环境、25秒每命令超时、CPU20秒/文件64MiB/FD128限制、sandbox-exec拒绝网络/限制私有文件内容和写入目录；工具缺失或sandbox不可用即失败，不无沙箱重试。此策略不是生产容器或硬RSS/进程数隔离。F05-03/I须配置生产受信worker、DB/OSS最小端口和元数据/内存/进程隔离，并实测限额、共享回收及完整重新批准。real模式默认端口未配置返回PREVIEW_WORKER_NOT_CONFIGURED，无云连接或本地源回退。

空L1库独立身份完整001—009→permissions；真实Web/Push不DDL，真实已有数据另备前向SQL。旧fixture缺少新版下载鉴权函数即拒绝启动，保留目录并显式换新LEARN_FIXTURE_DIRECTORY，不自动清库。F05-02接HEAD/Range、逐请求原件取流与ZIP作业，F05-03包级贯通；真实SSO/RDS/角色/OSS/SAE、Node22/镜像/远端CI、性能/教学/发布分别留I/P/RELEASE。


## L1-F05-02实施补充：单文件网关与委托ZIP

2026-10-30，[02回执](./execution/learn/L1-F05-02/attempt-01/review.md)为214测试、Web及独立ZIP Worker构建、34组本地HTTP通过；F05仍IN_PROGRESS、下一项03，所有Gate NOT_RUN。新增core/courses/downloads独立契约，www不消费该子路径，既有公开消费者未重跑。

`/api/learner|teacher/assets/:assetId/download?bindingId=...&context=...`固定角色；每次GET/HEAD/Range先中央会话、同事务AccessService/精确binding、当前SHA/对象登记/受众用途/课堂发放/批准及派生依赖，再取私有对象。HEAD只读元数据且忽略Range；GET支持闭区间/开放结尾/后缀单范围、越界截上限，无效/多范围416。If-Range不匹配返回当前完整200，If-None-Match不产生先行304；失权先拒绝。attachment安全ID文件名、正确长度/类型、nosniff/private no-store，不返回存储地址/302。流式长度计量/取消关闭上游，不整文件缓存内存；传输已开始的获准字节不宣称可远程撤回。

010增加learn_package_jobs。Web只可具名enqueue/status/cancel/download，Worker只可claim/input/complete/fail；无表权限/浏览器领取入口。ZIP输入限同一科目1—16个确切asset/binding、总原件64MiB，严格拒绝Cookie/额外URL或对象键。每个输入调用同一download授权，指纹含SHA、条件/来源依赖、审批nonce、单调delivery generation；排序和安全文件名由受信端处理，不信前端源位置。幂等键绑定本人/固定角色/参数和输入摘要，不延长委托或复活终态；委托最长900秒且不超过创建时会话期限，后续不保存Cookie或要求原网页仍在线。

Worker独立进程默认1个重ZIP槽、租约<=300秒且不超委托、最多3次领取，新领取增加generation；旧worker不能读输入/提交。每个原件前及每个流块重检租约/当前权限和固定输入；原件大小/流式SHA一致才进入提交，提交再检。STORE格式ZIP32流式data descriptor/CRC，输出<=65MiB；包含原件和无对象键的manifest.json，独立Python zipfile已实际打开校验。输出不可变键固定learn/packages/<job>/<generation>.zip，由可信Worker计算SHA后同事务登记对象/完成/审计；不建立普通personal asset，不能借个人原件接口绕过全部来源重检。

成功后的HEAD/GET/Range逐次中央SSO、本人/固定角色、当前全部源授权及原指纹、输出登记状态重检；作业委托仅限制处理，完成包后用户的新下载走当次SSO，不能把原Cookie长期持久化。账号/权益/成员/职责/审批/课次撤销使相关旧作业永久canceled，恢复旧事实也不复活。撤销按用户/科目/绑定/班级/课次/权益定位；学员课次关闭不取消独立教师备课包。取消可覆盖成功包，此后旧链接拒绝。源变化后旧包拒绝，物理字节不自动删除；失败/取消留下的私有未登记输出留03/F08引用重检回收。

F使用固定合成原件manifest及受限本地对象目录，fixture异步执行同一Worker业务代码，非HTTP内同步打包。real Web只入队，独立`node scripts/production-worker.mjs`先验证生产模式再装载`.output/package-worker/index.mjs`；build生成Web和无根node_modules依赖的Worker包，实际复制到独立临时目录后验证其拒绝fixture，未启动real。两应用各自注入不同最小权限DATABASE_URL/角色及LEARN_OSS_ROLE_ARN/OIDC provider/token file；私有对象显式Bucket/region/endpoint/rootPrefix=learn/，不采用默认凭据链或签名URL。SDK桥接已有共享适配器，不新增根锁或依赖；Vite明确定位credentials模块以避免工作区SSR解析漂移。

当前空L1初始化001—010→permissions独立执行；真实已有数据前向兼容与角色部署、RDS多连接/锁序/重试、STS刷新/OSS回环外传输、Node22干净安装/镜像/远端CI留I，容量/并发性能/恢复和实际教学留P。独立Worker构建及启动拒绝只为本地证据，不证明生产部署/转换容器隔离；03及F08/I/P继续承担共享回收、恶意转换与元数据/硬资源隔离及整包验收。


## L1-F05-03实施补充：文件生命周期、跨科目共享、冻结回收与转换隔离

2026-10-30，[03及整包回执](./execution/learn/L1-F05-03/attempt-01/review.md)为230测试、Web与ZIP/转换父端/回收独立入口构建、36组本地HTTP通过；实际两份双页PNG已逐页视检，两份原件ZIP已独立解析CRC/清单/SHA。F05整包DONE、下一项F06-01；9个Gate全NOT_RUN。以下替代前两项关于“real默认未配置转换端口”及“物理回收尚无实现”的现状描述，旧回执历史不改。

跨科目只共享存储中的不可变字节，仍各有asset/binding/条件/nonce/审批。011用显式object_subjects登记受信共享范围，owner-only share_course_object不授Web/普通Worker；统一course_object_owned用于授权、准备/审批和依赖检查，不能拿科目A的批准套用B。object_security及source_classifications保留对象与已知字节SHA的最高教师分类，即使复制到新键、换ID/MIME或源哈希替换也不自动变学员原件；不同字节的转换仍必须由可信生产者登记完整来源，不能据此声称自动识别任意文件全部内容。派生图和固定使用引用的当前权限继续逐项重检。

回收前保守核对所有科目逻辑asset、draft/current payload中的同一逻辑ID、有效绑定（隐藏仍保留）、派生源、作业与输出尝试。逻辑asset默认保留字节；仅独立管理身份明确退役且无当前/工作稿/派生引用后可释放，个人成果不走此退休函数。011 reference_epochs为独立序列化围栏：新增asset/binding/draft/current/依赖与删除准备都写同一围栏，避免REPEATABLE READ旧快照在等待行锁后漏见新引用；围栏不进入文件语义审批指纹，添加合法共享引用不撤去另一科目批准。真实多连接竞争/锁序及重试仍交I。

专用collector角色只有next/prepare/finish。prepare全域重检并持久标为deleting、生成幂等ticket；所有新引用拒绝冻结/已删或已退役源。随后仅独立删除端口物理删对象，finish再重检并标deleted/记service:object-collector审计；删除失败保留冻结、用同ticket恢复，不假报已删。原件退役后会进入collector候选，不能因只隐藏一个目录就物理删共享对象。ZIP上传前按job/generation登记output_attempt，失败/取消输出按1天隔离规则及有效租约重检后可清理；只处理已登记对象/确切输出键，不列桶或接受浏览器任意删除URL，旧worker不能将已回收输出提交成功。本机文件删除、失败恢复及SQL重开已实测，生产保留/引用回收配置仍须F08/I/P复核。

real管理prepare只创建待转换记录；独立preview父端通过15分钟有效窗口、单重任务槽、最多3次/120秒租约及generation领取，按当前职责/固定源SHA/长度取私有原件，实际转换后再核当前租约和指纹登记PNG。Web没有私有源/成功登记函数权限；生产conversion角色仅4个租约函数、无任意审批/回收或表访问。父端可以有最小SQL/对象端口，原生子进程只接bytes对应本任务文件，环境只有FONTCONFIG_FILE/PATH/HOME/TMPDIR/LANG（系统可注入无凭据编码项），close_fds关闭额外描述符，不带Cookie/DB/OSS/STS。管理页可明确刷新待转换状态，无原件替代地址。

macOS本机使用强制sandbox-exec：全部network拒绝（包含元数据通路；测试只探本地哨兵，未访问真实云元数据）、私有文件内容拒绝、进程信息/信号仅自身；实际探测无服务环境、FD3关闭、父进程探测拒绝。可信Python supervisor给整个子进程组施加CPU20秒/文件64MiB/FD128，并按聚合RSS768MiB、12进程及每命令25秒监控、超限/失败杀组清理。测试用受控更小阈值实际触发RSS/进程/截止失败，不把规则测试当性能达标；macOS监控不是内核硬RSS或容器逃逸证明，系统强制杀监控器后的恢复仍待I/P。

Linux转换代码只调用固定Poppler/LibreOffice二进制，在固定本地镜像摘要、pull=never、network=none、read-only、cap-drop=ALL、no-new-privileges、非root UID、memory/swap768MiB、pids12、CPU/ulimit及限定/job/tmp挂载下运行，命令后强制清理容器，不挂DB配置、对象凭据或Docker socket到转换容器。镜像定义Converter.Dockerfile无应用/数据库/OSS SDK，仅解析器/字体；实际构建须I输入审核过的基础镜像并固定产物摘要。本机没有容器运行时，以上只做配置断言；OCI运行、镜像质量/内核边界和SAE兼容执行端仍NOT_RUN。现有Web/Worker镜像没有因此自动具备容器执行条件；I若无法配置符合现有SAE架构的受控执行端，保持阻断并复核适配，不能无隔离回退或自行增加云服务。

build同时输出.output/package-worker/index.mjs、preview.mjs、collector.mjs；各自production-*.mjs先做real配置校验再加载，collector额外要求LEARN_COLLECTOR_ENABLED=true。三服务分别注入专用SQL与对象身份，转换子进程不继承。独立复制产物后已验证三入口拒绝fixture，未启动real、构建镜像或部署。空库完整001—011→permissions；001/004/005/009对象检查也更新，旧fixture兼容性拒绝保留数据，不仅追加011沿用旧函数。真实已有库前向兼容/角色/RDS锁与云传输留I；F03旧固定审批不追认为实际图片审阅；性能/恢复/教学留P，推送/发布留RELEASE。


## L1-F06-01实施补充：阅读、双窗口与实训续作

2026-10-30，[01回执](./execution/learn/L1-F06-01/attempt-01/review.md)：246/246本地测试、38组HTTP/Chromium、受影响www21测试及双应用构建通过。仅01 DONE，F06 IN_PROGRESS；PDF/Word/角色备用包与完整断网复核分别留02/03。9个Gate NOT_RUN。

教师从班级已开放课次进入`/teach/classes/:classId/sessions/:sessionId/presenter`，个人窗口展示当前页、仅获准教师备注、下一学员页及计时，可定位到当前教师连续讲义。独立`/present/classes/:classId/sessions/:sessionId`投屏窗口以noopener/noreferrer打开，页面无公共页头/页脚或教师备注；各自按稳定页ID独立翻页，无跨窗口强制同步。Arrow/Home/End/PageUp/PageDown/Space支持键盘，表单/链接编辑时忽略；16:9投屏及Fullscreen API，进入全屏后焦点归画布，失败明确提示但仍可翻页。没有通过翻页/计时推导完成或发放。

固定API的presenter/projection角色不取URL role，中央会话及同事务SQL按当前授课权、班级/课次/科目、开放状态、学员受众/阶段/依赖逐块过滤。projection是内部授权surface，不创建学员enrollment或授予下载；试用仅匹配教师本人真实试用许可。教师原件分类和私有源依赖仍拒绝。投屏DTO仅学员独立正文及稳定标识，私有notes只在presenter的当前教师权限下追加；SSR/API private no-store。012只新增只读scope函数，Web仅具名执行权限；001/003/004/005同步projection语义，旧库不能只补012沿用旧鉴权。空库独立初始化001—012再permissions；已有真实数据前向SQL与角色/竞争验证留I，不由Web执行。

课程experience为经既有草稿/审核/发布的结构化配置：slides引用学员正文，notes引用教师/内部块，practices/projects挂独立学员块。错误跨角色/未知引用及不安全工具URL拒绝。学员目录由本人当前课程DTO产生；必需输入不可下载时只回步骤标题与阻断原因，不回操作/提示词/工具。获准步骤包含输入、操作、预期结果、人工检查点、失败处理、成果保存；复制保留当前输入及必要条件。项目只关联当前可见教学日/实训，继续使用既有F03记录/本地文件或既有交付渠道，不另建重复成果收集表。

设备存储按账号/角色/科目/班级/课次分区，只保存稳定位置、自查内容摘要及数字计时，不保存课程正文、提示词、权限或服务凭据；不是跨设备学习进度。步骤内容变化使旧自查失效，已隐藏位置不恢复正文；个人自查不是成绩或任务完成。外部工具noopener链接切走前记位置，返回focus/visibility/pageshow时清旧视图并重验中央授权后回位；失权保持关闭，两个仍可见窗口无需强制互相清空。已获准呈现/下载的内容不能声称可从用户设备远程撤回。

真实Chrome/Edge当前与上一版本、Safari/投影设备、真实教材/课堂及容量性能仍交I/P。浏览器功能证据仅本机Chromium合成课，工具由路由拦截为本地替身，零外部服务调用；未测翻页耗时、并发或实际教学质量，不提前签发AC整体验收或Gate。


## L1-F06-02实施补充 实际导出与角色分包

2026-10-30，[02回执](./execution/learn/L1-F06-02/attempt-01/review.md)为255测试、构建、40组本地HTTP/浏览器、真实中文PDF/Word及角色ZIP通过。仅02 DONE，F06仍IN_PROGRESS；03完整路径及实际断网尚待执行，9个Gate均NOT_RUN。

生成由独立受信运行身份执行 `node scripts/production-document-generator.mjs request.json`，请求只有subjectId、nodeId、kind、blockIds，不能传正文、对象路径、分类或批准。kind固定slides_pdf、guide_pdf、template_docx、handout_pdf；只有handout_pdf为teacher，其余仅取当前已发布的独立learner文本。SQL重验当前科目/节点祖先可见性、源课节/正文、角色、顺序及上限，拒绝跨科目/隐藏/重复/私有源。此入口供受信生成流水线，Web无生成函数/正文模型/登记权限。

013新增document_exports及对象writing状态。prepare固定当前发布摘要、完整配方与源正文SHA/发放条件，预留不可读私有键；输入限30块/640KiB、单块20k字符，10分钟期限。渲染前后重检当前内容，输入/提交按科目→生成记录→对象顺序加锁；实际输出SHA/大小与对象写入一致才原子登记asset、全部来源依赖、代数和审计，默认无下载target或批准。新生成使用新asset ID。成功/失败清掉输入正文，仅保留来源/条件/配方摘要；到期由collector清理，不留教材历史回退。失败/到期对象可沿用既有冻结/物理回收协议，活动生成受保护。

实际渲染使用ReportLab嵌入中文字体生成16:9课件或Letter指导/讲义，Python-docx生成原生可编辑文本/表格。保留源字段与资料编号/页码，模板继续使用既有F03记录/交付渠道，不增加成绩或提交表。静态Markdown支持正文、标题、列表、代码文本与最多6列表格；未解析的图片、HTML/图表脚本、过大表格明确失败，不输出缺图替代或回退原件。实训输入原始格式仍经F05网关，不能以PDF/Word替代需要处理的原件。

生成器沿用F05清理环境、无网络、资源限额及沙箱，子进程仅本任务JSON/脚本/输出，无DB/OSS凭据。macOS用bundled Python、ReportLab/Python-docx与STHeiti；Linux镜像定义增加Python/库及TrueType文泉驿字体，按无网络/只读/非root容器命令执行。build增加独立document.mjs库，生产launcher先拒绝fixture，镜像定义复制launcher及可信脚本。实际Linux/SAE执行端仍NOT_RUN，不因定义齐备声称已部署或已完成隔离验收。

新文件先作为可选未批准artifact加入审核发布，再由F05独立artifact_review职责实际逐页审阅PNG、明确确认本文件/用途/受众。生成文件拒绝旧候选固定字节attestation通道，不能继承母稿或另一个角色的批准。必需模板可在独立批准后再将其配置为required并审核发布；未满足时不能宣称课节可开始。完整讲义默认无下载，只能独立批准教师用途，不能批准学员用途。

配方重检覆盖正文之外的标题、角色、节点及环节条件；源/元数据/隐藏变化停用旧产物/target，旧ZIP下一次请求拒绝，A→B→A不复活。PDF/Word各自独立审批；ZIP只组合当前用户/角色/确切binding下已批准且已发放的文件。清单逐文件包含SHA/大小、角色/分类、课节/环节、绑定及发放提示；教师包标明不自动允许向学员发放，教师备课权独立于学员课次。已合法下载文件不能远程撤回，离线前仍须核对当前清单。

空库由独立身份执行001—013及permissions，doc角色learn_document_runtime只有prepare/input/finish/fail，无审批/发布/表权。兼容12的本地fixture可显式补013，不清数据；真实已有库前向SQL、最小身份、RDS争用/重试与STS/OSS、Node22/镜像/CI仍交I。受影响消费者仅learn和独立Worker；core新增独立documents子路径，www不消费，未重跑。真实教材/Word浏览器矩阵及师生/性能、完整断网、所有Gate/RELEASE均未代验。

## L1-F06-03实施补充 完整权限与断网备用包

2026-10-30，[03回执](./execution/learn/L1-F06-03/attempt-01/review.md)：262测试/42组回环HTTP及浏览器、www21测试和双应用构建通过。F06三项及整包DONE，9个Gate仍NOT_RUN。02原回执仅说明当轮范围，未重绑为本轮证据。

固定服务端身份分别校验教师、学员、投影、管理及下载；实际SSR/hydration响应、强制预加载、剪贴板、图片请求和捕获的serverFn URL均复核权限。路由禁默认预加载并立即回收非活动缓存；错误/notFound/redirected状态在提交前清除旧loaderData，原位invalidate后再清理。窗口焦点/可见性/注销广播复核以generation隔离旧请求，隐藏页面不会被早先成功请求重新打开。本地登录表单使用same-origin Referrer策略使原生POST携带可验证Origin，CSRF令牌和来源检查保留。

4个已经单独批准并按角色组合的ZIP，先核对manifest逐项SHA/大小/用途，再在Chromium setOffline及macOS sandbox网络deny的原生进程打开。在线父进程健康200、离线浏览器5次失败及4次原生EPERM构成对照；Poppler/LibreOffice读取真实PDF/Word并渲染8页，Python-docx编辑表格、保存重开。file://页面仅为验收图片查看器，不是产品离线站点。离线件不可远程撤回，联网后必须重新核对当前清单和许可；不得因线下记录新增许可。无主机拔网线、跨设备Word矩阵、真实教学、耗时/并发或云端验收结论。

## L1-F07-01实施补充 三样章受限来源导入

2026-10-30，[01回执](./execution/learn/L1-F07-01/attempt-01/review.md)：271测试/34文件、44组本地HTTP/浏览器、www21测试和双应用构建通过；67份当前原件、10项母稿/索引、18个六类材料槽位、21原始输入已进入私有来源库及三日教师工作稿。01 DONE、F07 IN_PROGRESS，9Gate NOT_RUN。

`content/private/fde-samples/manifest.json`绑定原路径、大小/SHA、版本线索、教师/内部分类、作者情境声明及其精确来源引用；原格式正文保留于originals，外部目录只读。三样章原稿虽部分自称“学员讲义”，导入时仍为教师源；独立学员版须使用新的稳定ID，不能降级已有受限ID。原格式附件为受限来源文件，尚未登记公开对象/下载批准；不复制到公共静态目录或镜像上下文。原件`-text -whitespace`属性仅保原字节/Markdown换行，源码及现行文档正常检查，逐SHA与Git blob另验。

014空库初始化增加当前来源登记及`learn_import_course_sources`，与既有创建/逐科目编辑、工作稿CAS在同一事务；来源摘要另作CAS，失败全回滚，不保存历史教材副本。SOURCE_IMPORT_ONLY候选触发器会阻止新候选及旧候选激活；普通工作稿编辑不能清除围栏。Web只获具名受控导入函数，无来源表读写，Worker无该函数；无自动生产DDL。后续发布权/独立学员版审核须显式设计解围规则，当前没有绕过入口。

本地命令`node scripts/import-sample-sources.mjs`只允fixture，清继承环境，在独立PGlite目录导入；已有工作稿须显式传expected-draft/expected-sources，不静默覆盖。原始67文件和作者声明验证并不构成平台发布授权，缺项保持UNKNOWN_RELEASE_RIGHTS和NOT_APPROVED；业务资料“提供角色”不赋予网站账号权限。35个外部参考链接保原历史范围，本轮未联网重查；159个引用落入已导入源，170个指向范围外但实际存在的本地来源，不冒充已交付平台路径。

原生预览器仅增加页脚中精确自闭合`w:fldSimple w:instr="PAGE"`白名单；其他域、非页脚/额外属性/外部关系/DDE仍拒绝。两原PDF和三原Word的10页、独立documents/render_docx.py的7页已逐页核查；原件未改，不因此批准下载、声称WorkBuddy运行或真实师生通过。Linux/SAE、真实云、性能/教学仍留I/P/RELEASE。


## L1-F07-02实施补充 独立学员版与先后条件

2026-10-30，[02回执](./execution/learn/L1-F07-02/attempt-01/review.md)：独立学员母稿/三份实际Word，六课节/26资源/34用途绑定。21原输入逐件保留，D16十件以PDF/Word/TXT原格式接入；D06另制X01地点缺失输入与R01，只供X01，不修改正常M01或把X01回复带入X02/X03。新稳定ID不降级原教师内容，来源与生成依赖均固定SHA。

015以服务端固定运行模式和默认关闭的库所有者标志共同保护LOCAL_CONTROLLED_ONLY。只有fixture显式准入可发布本地trial；real管理预览/当前内容/原件、正式候选拒绝，不能删scope改为普通课程。原014 SOURCE_IMPORT_ONLY继续保护67来源原件及教师工作稿。原件PDF/Word的候选素材审批不代替当前用途PNG审批；独立复核和发布账号分离，ZIP写明来源摘要、本地范围与UNKNOWN_RELEASE_RIGHTS。

教师对本人已有工作文件登记文件名/SHA/明确自述，与发放分开。D02的V0与X01询问检查项按当前版本、课次、学员权益保存；只有班内有效参与者全部具备记录，才可显式发相应环节。中央逐请求授权和投屏也检查前置，成员/教师/课次/内容变更退役事实及阶段许可；恢复、重放、重登都不自动复活旧发放。核对并不验证文件正文、真实工具或学习效果，不产生平台成绩。

281测试/36文件、44+4组HTTP/浏览器、www21与两应用构建通过，三Word共六页及原格式审批图片已实际打开视检；D16 ZIP解包逐件核SHA。F07-02 DONE，F07 IN_PROGRESS，下一项03，9Gate NOT_RUN；真实工具、独立复做/试讲、Linux/SAE、云与性能仍由I/P/RELEASE承担。

## L1-F07-03实施补充 完整发布物与受控教学演练

[03及整包证据](./execution/learn/L1-F07-03/attempt-01/review.md)：独立 `publication`/`teaching` 本地构建入口将来源95页上屏与口述备注分离；96个投屏页包含单独R01。27实际PDF为18份课件（每份≤10页）、3份教师完整讲义及6份初始学员指导，共121页；9份角色清单由当前资源字节生成。62资源/93用途绑定，41原格式用途分别使用真实无网络转换器审批，依赖全量写完后以受信角色注册当前生成代次。原来源与02产物未改，所有新增内容仍LOCAL_CONTROLLED_ONLY、权利UNKNOWN。

六课次先关闭，再逐次显式开放并关闭前分支；D02 V0和X01询问核对后仍需教师显式发放M04/R01。复盘课件另设手动环节，初始清单不含答案/后发页；教师原件另建teacher用途，教师讲义/备注不出现在学员或投影DTO。投影读取只对当前课节上屏块及对应个人备注逐块授权，避免对其余课节正文与下载索引重复读取，SQL授权边界保持。

后台逐用途GET及10份ZIP真实生成/解包核SHA，D16晚发复盘后17项需用户自行选择16+1，UI显示限制并禁止超限请求，不静默漏文件。原16件ZIP/12页转换硬限制保留。实际浏览器双窗口键盘翻页与个人备注隔离、HTTP原件/后发/错角色及分包通过；该本地执行不证明性能SLA或目标教室设备验收。

14项P用例由严格schema冻结，含5项真实工具、三日独立复做120/180/240分钟、三日420分钟试讲及权利环境/修订/设备复核。全部NOT_RUN、无实名执行者或执行证据；候选/镜像/环境/预算/权利确认待真实准入登记。真实师生、计费模型、目标Word编辑和G0—G4/L1各Gate不由工程转换/合成教师核对代验。下一项F08-01；生产前向SQL、RDS/OSS/SAE及性能仍留I/P。

## L1-F08-01实施补充 运营、生命周期与恢复

[01验收](./execution/learn/L1-F08-01/attempt-01/review.md)和[操作手册](../apps/learn/operations-runbook.md)。新增016空库SQL；001加入统一主体守卫，允许已验证的新身份仅通过既有明确邀请创建记录，停用/已清理身份拒绝；011仅为已登记删除墓碑的个人资产去标识化保留冻结技术关联，不放宽课程或字节引用。Web只有具名本人/运营/问题RPC，无身份事件、物理清理、恢复或角色表写权；独立learn_identity_runtime和learn_recovery_runtime各自授权。

运营默认只有作业/职责/维护汇总、哈希化审计与问题状态；问题描述由本人明确授权指定运营人员7天，不能从统一admin标记取得教师资料。失败返回随机请求标识和受控错误，持久保存成功才recorded=true，存储故障仍返回标识但不假装有台账。账号停用/注销和目标删除即刻停止后续读取/导出/相关作业；本人JSON及个人文件按所有者/来源过滤。30天恢复不复活权益，之后清理正文、结果/核对及个人字节，最小墓碑阻止旧邀请重建或失败日志重新关联；7天只清无引用个人临时文件，普通日志90天。

TransactionDriver可绑定独立安全归档：提交前私有pending、SQL提交后持久确认；未知提交/失败确认保持pending，禁止自动解围。fixture归档独立于数据库目录，文件/目录fsync和原子替换；单实例串行，不能推断SAE多实例持久性。real未绑定归档时安全变更回滚为SECURITY_ARCHIVE_REQUIRED，不读取生产凭据或回退到fixture。真实归档/提供方事件投递和RDS/OSS适配按端口留I核验。

每日维护为UTC单日持久任务、15分钟租约/代次、5分钟退避/最多3次；组合保留清理、独立日志、实际备份与30天滚动清理，失败/部分备份同样限期且不可恢复。恢复先隔离，按独立当前head/连续水位重放最新删除/停用，验证当前教材及对象；较新的合法恢复不被旧pending误删。旧账号/权益/职责、邀请、班级期限、发放、审批nonce与作业统一收紧；解除基础栅栏后仍需新中央身份确认及逐项新批准，不能恢复历史教材或权限。真实每日调度、容量、RPO≤24小时/RTO≤4小时在P实测，本机正确性测试不代验。

313项learn测试/42文件、58组HTTP/浏览器、www21及构建通过；仅F08-01 DONE，F08整包IN_PROGRESS，下一项02，全部Gate NOT_RUN。原67来源、学员版、PDF和历史证据保持不变，真实教学及权利UNKNOWN边界保留。

## 2026-10-30 L1-F08-02交付策略受控验收

L1-F08-02已完成本地逐单元Git范围分析、多提交及首次/缺基准全量检查、全运行组合产物清单/证据、阶段门禁、tag/digest及陈旧候选拒绝、持久单环境CAS和兼容回滚策略。325测试/43文件、58组HTTP/浏览器、www21及构建通过；F08仍IN_PROGRESS、01/02 DONE，下一项L1-F08-03。Flow关闭，镜像构建/真实云/发布/多实例和9个Gate仍NOT_RUN。 [本轮证据](./execution/learn/L1-F08-02/attempt-01/review.md)。本地文件证据和锁仅验证判定逻辑，不是已签认Gate、镜像或SAE分布式协调。原素材、教材、授权与历史回执保持不变。

## 2026-10-30 L1-F08-03及整包受控冻结

L1-F08-03及F08整包完成受控收口：335测试/44文件、58组HTTP/浏览器、www21及构建；当轮verificationId、9项RV切片、6条组合旅程、41项NOT_RUN义务与不可变源码输入冻结。L1-F01—F08八包/24子任务DONE；全部9Gate及课程G0—G4仍NOT_RUN，下一可执行L1-G-F审查；不自动准入I或L2工具。 [本轮证据](./execution/learn/L1-F08-03/attempt-01/review.md)。源码提交与证据提交分开标识，不将旧回执重绑新HEAD；并行认证规划不混入本任务提交。

## 2026-10-30 L1-G-F审查：FAIL / BLOCKED

L1-G-F审查完成，结论FAIL / BLOCKED：GF-001正式数据库入口未注入安全归档，本人删除/注销在本地real事务策略下回滚；GF-002维护/备份恢复缺正式组装入口及协议驱动；GF-003原94条L1 F原子定义尚无逐条适用性/当轮证据封存。F08包及01/03改为FIX_REQUIRED，02和F01—F07原受控结果保留；当前22子任务DONE、2项FIX_REQUIRED，下一可执行L1-F08-01修复，再重做03冻结/复审。原335测试/58组HTTP/www21与候选617输入哈希复验通过，仅原受控范围；不将其改为完整F验收。其余8个Gate、真实云/性能/教学/发布保持NOT_RUN，I与L2工具不准入。 [本轮审查](./execution/learn/L1-G-F/attempt-01/report.md)。旧冻结文件与运行回执字节保留，候选作为G-F输入被拒绝；本次仅审查和修订状态，不实施修复或外部发布。

## 2026-10-30 L1-F08-01正式组装修复（2.2.6）

GF-001/002已在F实现及本地受控范围关闭：正式runtime注入独立共享归档，新增独立维护/备份/隔离恢复配置、PostgreSQL协议驱动及管理CLI。350测试/45文件、58组HTTP/浏览器、www21和构建通过；真实PostgreSQL客户端使用替代传输，RDS/OSS/OIDC、共享卷/多实例、真实调度/镜像及RPO/RTO均NOT_RUN。L1-F08-01恢复DONE，F08-03及F08包仍FIX_REQUIRED；GF-003未关闭，L1-G-F保留FAIL/BLOCKED，下一项L1-F08-03修复后重新冻结/复审，不准入I或L2。旧回执和旧候选字节保留，仅原范围。 [本轮证据](./execution/learn/L1-F08-01/attempt-02/review.md)。

Web/各Worker正式数据库工厂读取显式独立共享归档配置，身份绑定物理DB指纹；跨工厂锁覆盖SQL事务及提交确认，pending/遗留锁保持拒绝，UNKNOWN仅inspect查询。独立管理入口组装每日维护、真实PostgreSQL导出快照协议、私有OSS字节和隔离空库恢复；恢复SQL、最小权限与访问暂停在同一显式管理事务完成。备份归档和源权威日志分离，目标DB/OSS指纹须不同，审批绑定精确字节/权限/head；失败保留隔离，不自动切流。工具传输、实际角色/TLS和多实例在I验证，时限/容量在P；F替代传输不证明真实pg_dump归档格式或RDS运行。配置/身份/命令/版本兼容边界见[正式操作手册](../apps/learn/deploy/operations-runbook.md)。

## 2026-10-30 原94条F证据冻结修复（2.2.7）

L1-F08-03修复及整包受控验收完成：原94条L1 F定义全部保留，92条含本期适用检查点、2条个人统计定义明确移交L2；209条具名用例分支映射绑定同轮报告/源码/实现摘要，另保留个人尝试及媒体/字幕后续切片。358测试/47文件、58组HTTP/浏览器、www21及构建通过；重跑整包后冻结新候选，49项NOT_RUN义务保留原41项并补4项跨期F、4项真实恢复/负载义务。GF-001/002及GF-003已在本地F范围关闭，F08及01/02/03 DONE；下一可执行L1-G-F重新审查。原G-F FAIL/BLOCKED回执保留，新候选Gate NOT_RUN/NOT_ASSESSED，不能直接进入I或L2。真实云、原生PG客户端、共享卷/多实例、性能/教学/镜像及发布均NOT_RUN。 [本轮证据](./execution/learn/L1-F08-03/attempt-02/review.md)。

原ID、来源和独立检查点从F01不可变原表读取并校验哈希；当前映射固定适用性/逐分支具名用例和正式实现引用，冻结前读取当轮实际Vitest报告并核对每项passed，绑定verificationId/SHA/源码/测试与实现文件摘要。缺项、跳过、重复、陈旧或任意改列移交均拒绝，不用测试总数或RV关键词代替逐项结果。媒体流/字幕、个人尝试和两项个人统计保持L2 F移交；当前文件端口/发布条件仍单独受控取证。实际完整Server Function/浏览器结果和RV/恢复继续随整包执行。Server-Timing仅服务端诊断；L1负载节奏/浏览器时钟及样本准备可校验，脚本执行数0，不提供性能成绩。[适用性契约](../apps/learn/acceptance/l1-atomic.json)。

## 2026-10-31 L1-G-F复审（2.2.8）

L1-G-F重新审查PASS / READY，仅针对源码039cd7331af6616e2c1eb9e3745164743489be14及候选08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b。GF-001/002/003已在本地F审查范围关闭；630项输入、8包24子任务、原94定义逐项核对：90条全适用、2条部分适用、2条整体后期，92条含本期适用检查点通过，不宣称94条完整业务全PASS。封存358测试/47文件、58组HTTP/www21及构建复验通过，本轮另复跑33专项通过，未重复整套或重绑回执。49项未验义务全部NOT_RUN，原41项及14项真实教学定义逐项保持。旧FAIL/BLOCKED及新候选内部NOT_RUN占位不改，正式新Gate单独绑定精确源码/候选；其余8Gate、课程Gate、真实云/原生PG/镜像/多实例/性能/教学/发布仍NOT_RUN。下一可执行L2-F09-01（F，本地工具公共框架），本轮不实施；I仅满足G-F前置，真实环境准入、账号/资源及外部动作仍须另行授权。 [本轮审查](./execution/learn/L1-G-F/attempt-02/report.md)。

## 2026-10-31 L2-F09-01实现边界（2.2.9）

L2-F09-01已完成本地受控公共框架：tool Web/API、独立Worker、固定路由/本人资源鉴权、中央SSO协议与限定资源委托；www改普通链接，旧执行返回410。tool19测试/4文件、Web及Worker构建、7组HTTP/Chromium、www21测试及构建通过；真实云和模型调用均0。两工具准备中，不可实际优化/问答。F09包IN_PROGRESS，01 DONE、02/03 NOT_STARTED；下一L2-F09-02（持久运行/共享账本/正式端口）。L2-G-F/I/P/RELEASE及真实SSO、干净安装/Node22、core/镜像/CI/性能/教学仍NOT_RUN。 [本轮回执](./execution/tool/L2-F09-01/attempt-01/review.md)。

本轮源码28104f40990c48c9fb8f86d9adea7fb35530056b，回执verificationId=4ffa84fa-c81d-4a7c-b516-4d625acfa355；真实云凭据未加载，未推送/发布。根锁不改，tool采用独立固定锁并核对本机已装依赖；pnpm11离线元数据请求被防护拒绝，干净安装未完成，不关闭供应链检查。生产入口在02持久端口缺失时拒绝启动，不回退fixture。F09-03再交完整阶段runner。L1-G-F仍只绑定039cd733源码及原候选；L2变更不会重绑/覆盖旧回执，L1-I准备须使用已批准源码隔离核验，不能直接把当前HEAD当L1候选。

SSO固定中央session/logout/login协议，无正向身份缓存；浏览器写入要求当前会话、精确Origin及会话CSRF。委托仅本人、指定tool/kind/id/revision/operation/audience、60秒期限，内部读取无Cookie，每次读取/Worker执行和完成前复核现行授权。Web停止后独立Worker仍完成受限探针，非模型任务。www旧client/helper/API均无模型代理或mock执行回退。Node/框架与上游core兼容待验见[tool工具链](../apps/tool/toolchain.json)，不升级全仓。

## 2026-10-31 L2-F09-02正式事务实现（2.2.10）

L2-F09-02 DONE / PASS_F0902_CONTROLLED：tool注册/权益、持久runs/steps/events和委托已接正式事务，tool与教练复用同一xyz_ai_*权威执行域；两工具共用每日成功10/派发30，教练20/60及用户频率/排队/全局执行/费用预算分别保护。成功保存与结算原子完成，传输恢复/格式修复共用一次追加上限，dispatch与attempt分开；取消/超时/uncertain/撤权释放父预留但保留未知供应商席位/费用。55测试/5文件、Web/独立Worker构建、7组HTTP/Chromium、www21及6阶段实际独立进程/SIGKILL恢复通过，真实云/模型调用均0。F09包IN_PROGRESS，01/02 DONE，03 NOT_STARTED；下一L2-F09-03。 [回执](./execution/tool/L2-F09-02/attempt-01/review.md)。

本轮源码5fcd9ac92b60f0234608554aac0a1c3e1e64bd12，verificationId=5d432768-49a2-443d-a33f-5939e7420ff5。先保存发送意图，确认发送与逻辑供应商用量另记；未知窗口保守占次数/席位/费用，不冒充0次或已确认发送。生产Web已组装显式PostgreSQL/TLS驱动，无自动DDL/种子/预算；生产Worker在F10适配器缺失时拒绝。PGlite本地真实事务不替代原生PG/RLS/角色/并发、真实SSO/身份投递、真实provider证据；Node22/干净安装/镜像/CI/core/性能/教学/外部发布仍NOT_RUN。根锁未改，旧回执/原94定义/49项未验清单与来源素材字节保留；L1-G-F仍只绑定039cd733及原候选，不重绑到L2 HEAD。

实际SQL及端口见[tool持久边界](../apps/tool/db/README.md)和[共享执行域](../packages/ai-execution/README.md)。所有额度变更同连接事务/公共行锁；重领不重置两个120秒截止，provider/key/price/config冻结。provider+operation唯一，用量重复不重复记账；迟到对账不能存回迟到输出或恢复父成功。fixture schema/seed摘要不符拒绝，不能自动清库重建。

## 2026-11-01 L2-F09公共包完整受控实现（2.2.11）

L2-F09-03及F09整包 DONE / PASS_F_CONTROLLED：分阶段runner与精确任务/前置/模式/非空断言门禁已建立；本轮回归01/02并完成持久查询、SSE序号续订/断开不重发、独立职责目录发布/排序/停用、第三合成工具与生命周期公共契约。80测试/8文件（01/02/03各19/36/25）、www21、Web/独立Worker构建、原7+新增7组HTTP/Chromium、6阶段进程恢复及交付静态检查通过；真实云/模型调用均0。F09三个子任务与包级验收完成，当前9包/27子任务DONE，下一L2-F10-01仅F准入READY。 [回执](./execution/tool/L2-F09-03/attempt-01/review.md)。

本轮源码b7f48ced589c996ac91e8372e2bb82a91c4cb46f，verificationId=9cc0ac98-2304-4c3c-b2f2-479583f121e4；局部F09候选SHA256=86bb580235317457828ca62208294fe411bb12fdf5c1328e9504aacf18d25b2f，仅F09_COMMON_PACKAGE_ONLY。所有可执行输入与已提交SHA相符才冻结；未提交开发回执保留原范围。I/P实际测试和授权未注册，入口在加载真实配置/任意准入文件前拒绝；纯政策单元测试不算真实I/P。工具实际引擎/资产/问答、跨域引用权威、原生PG/多实例/SSO/provider/干净安装/Node兼容/镜像/CI/时限/质量/教学与外部发布仍NOT_RUN。生产未就绪适配器不能发布；清理缺外部引用确认时拒绝。L2-G-F及其余I/P/RELEASE均NOT_RUN，L1-G-F继续仅绑定039cd733及原候选；原94定义、49项未验、旧回执及素材字节保留，不重绑到L2源码。

控制面使用独立catalog职责/CAS/事务审计，缺适配器就绪端口拒绝发布。SSE单事件/持久序号，逐pull核实当前会话与资源/目录代数；终态保持授权心跳，断开不重发。前端清除旧内容并用请求代数拒绝迟到响应。通用资源删除/恢复绑定修订，来源边冻结父修订，恢复不自动复活；旧deleted前向索引保留删除与未知过期窗口，purge默认引用不明拒绝。详见[验证说明](../apps/tool/verification.md)和[数据边界](../apps/tool/db/README.md)。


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

SQL029 将首次确认持久化为每个来源尝试一个记录，绑定当前公开反馈修订。平行任务、时间和调度按 L2-F06-02/03 接入。

## 2026-11-03 L2-F06-01 首次复测确认

L2-F06-01 已完成本机受控验收。本人在当前最终判定和可见反馈就绪后显式确认；重复确认返回同一计划，导师型任务的初评、历史反馈及过期修订无法确认。L2-F05 整包仍为 DONE / PASS_F_CONTROLLED；L2-F06 为 IN_PROGRESS，累计16包和49个子任务DONE。下一项 L2-F06-02（F）。 [执行证据](./execution/learn/L2-F06-01/attempt-01/review.md)。

SQL030 在同一首次计划保存平行任务、辅助规则、UTC 到期和显示时区。结论修订会使旧排期修订失效，重排仍使用同一计划 ID。作业投递与恢复按 L2-F06-03 接入。

## 2026-11-03 L2-F06-02 个人复测排期与重排

L2-F06-02 已完成本机受控验收。本人确认平行任务、辅助规则和带偏移的个人到期时间；延期、暂停、恢复、取消和纠正后的重排使用同一计划 ID，旧修订失效。L2-F06 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED；累计16包和50个子任务DONE。下一项 L2-F06-03（F）。 [执行证据](./execution/learn/L2-F06-02/attempt-01/review.md)。

SQL031 按计划修订与租约生成唯一站内待办，超出24小时的积压不补发。实际提交关联至比较视图，撤销后重新鉴权。

## 2026-11-03 L2-F06-03 持久待办与复测整包验收

L2-F06-03 及 L2-F06 整包已完成本机受控验收。按当前计划修订领取和投递站内待办，假时钟验证到期、租约重领、撤权与恢复围栏；逾期保留原结论。实际复测和迁移提交纳入本人比较，条件变化仅并列展示。累计17包和51个子任务DONE。现行认证扩展计划下一项 L2-F12-01（F）。 [执行证据](./execution/learn/L2-F06-03/attempt-01/review.md)。

认证规格修订1按仓库摘要固定。SQL032 复用课程编辑权限读取当前映射，失效的前置图或学习步骤阻断映射就绪。

## 2026-11-03 L2-F12-01 认证规格与资源映射

L2-F12-01 已完成本机受控验收。认证规格保留官方来源、更新和复核日期；七域权重合计100%，稳定考点映射到课节、步骤、正文块及实践任务。当前资源未就绪时列出缺项；第二认证只使用合成夹具。L2-F12 为 IN_PROGRESS，01 DONE、02/03 NOT_STARTED；累计17包和52个子任务DONE。下一项 L2-F12-02（F）。 [执行证据](./execution/learn/L2-F12-01/attempt-01/review.md)。

SQL033 保存不可改写的题目修订及分角色审核。管理详情受课程授权保护，学员题面仅返回当前已发布练习题的安全字段。

## 2026-11-03 L2-F12-02 题库编辑、原子导入与独立双审

L2-F12-02 已完成本机受控验收。题目按不可改写修订保存，单题编辑、表格校验、原子导入、技术及教学双审和模考独立审题贯通。发布与下架控制练习题面，答案和解析限管理详情。L2-F12 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED；累计17包和53个子任务DONE。下一项 L2-F12-03（F）。 [执行证据](./execution/learn/L2-F12-02/attempt-01/review.md)。

SQL034 固定用途池、题目修订及计分规则。紧急退役使受影响蓝图暂停，已存蓝图保留原引用。

## 2026-11-03 L2-F12-03 题库蓝图与整包验收

L2-F12-03 及 L2-F12 整包通过本机受控验收。蓝图固定题目及修订，校验240练习、20诊断和两卷各60模考题的用途与配额；题量不足、重复、下架和跨用途均阻断发布。普通编辑保留旧蓝图，紧急退役使受影响蓝图暂停。累计18包和54个子任务DONE。现行实施计划下一项 L2-F13-01（F）。 [执行证据](./execution/learn/L2-F12-03/attempt-01/review.md)。

SQL035 冻结诊断及练习会话题序、修订和规则，逐题持久判分，按模式揭示解析。

## 2026-11-03 L2-F13-01 个人诊断与练习会话

L2-F13-01 通过本机受控验收。个人诊断与三种练习冻结题目修订、顺序和判分规则，服务端逐题保存并按模式揭示解析；断线重开、重复请求、旧设备冲突和账号隔离已验证。L2-F13 为 IN_PROGRESS，01 DONE、02/03 NOT_STARTED；累计18包和55个子任务DONE。下一项 L2-F13-02（F）。 [执行证据](./execution/learn/L2-F13-01/attempt-01/review.md)。

SQL036 以本人持久作答和历史抽题记录生成报告，复习入口仅指向当前可读课节。

## 2026-11-03 L2-F13-02 本人诊断与练习报告

L2-F13-02 通过本机受控验收。本人报告显示知识域与考点表现、实际作答数、保存用时和当前可读复习入口，区分首次、重复、已见题和证据不足。L2-F13 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED；累计18包和56个子任务DONE。下一项 L2-F13-03（F）。 [执行证据](./execution/learn/L2-F13-02/attempt-01/review.md)。

SQL037 从原答案生成本人错题历史，复练新建练习会话，收藏及自评绑定课程授权代次。

## 2026-11-03 L2-F13-03 错题复练与整包验收

L2-F13-03 及 L2-F13 整包通过本机受控验收。本人错题可按考点筛选、查看原会话和复练；题目及课节收藏与考点自评独立保存。模考导航以冻结契约验证。累计19包和57个子任务DONE。下一项 L2-F14-01（F）。 [执行证据](./execution/learn/L2-F13-03/attempt-01/review.md)。

SQL038 固定模考试卷版本和授权代次，按剩余权益判定开考资格，进行中只返回题面。

## 2026-11-03 L2-F14-01 固定模考试卷

L2-F14-01 通过本机受控验收。M1/M2 固定蓝图版本、题序、题目修订、考点归属和规则，每卷60题、90分钟、100分。开考前显示已见题及授权时间资格。L2-F14 为 IN_PROGRESS，01 DONE、02/03 NOT_STARTED；累计19包和58个子任务DONE。下一项 L2-F14-02（F）。 [执行证据](./execution/learn/L2-F14-01/attempt-01/review.md)。

SQL039 持久化模考作答版本、交卷事实与有效性日志。Web 和 Worker 共用事务内截止判定，Worker 仅有到期和重检权限。

## 2026-11-03 L2-F14-02 模考作答、交卷与判分

L2-F14-02 通过本机受控验收。版本化答案保存、断线恢复、幂等交卷、截止固化和服务端判分已接入。受控时钟验证撤权同刻优先、自然到期恰好覆盖、迟到纠正和待核对恢复。L2-F14 为 IN_PROGRESS，01/02 DONE、03 NOT_STARTED。累计19包和59个子任务DONE。下一项 L2-F14-03（F）。 [执行证据](./execution/learn/L2-F14-02/attempt-01/review.md)。

SQL040 将本人有效成绩摘要与受限题目复盘拆分，按当次规则核对分域、题型与总分，重检账号、课程权益及试卷阻断。

## 2026-11-04 L2-F14-03 及 L2-F14 整包

L2-F14-03 及 L2-F14 整包通过本机受控验收。本人报告保留当次分数、用时、知识域与题型表现，区分首次、复做及已见题。复盘按当前权益重检，课程失权保留本人有效摘要，停用账号拒读。错题复练限定练习池，课节收藏复用 F13。累计20包和60个子任务DONE。下一项 L2-F15-01（F）。 [执行证据](./execution/learn/L2-F14-03/attempt-01/review.md)。

SQL041 接入按考点补弱。测评计划与实践复测分开记录，使用同一个人待办。作答按计划修订和最新授权重检。

## 2026-11-04 L2-F15-01 规则补弱与个人测评复测

L2-F15-01 通过本机受控验收。有效模考错题按考点生成补弱清单和当前可读资源定位，本人确认目标后进入个人复测待办。仅从练习池选题，未见题优先并标明重复暴露。已验证延期、取消、复测实际间隔与成绩纠正后同一计划重排。L2-F15 为 IN_PROGRESS，01 DONE，02/03 NOT_STARTED。累计20包和61个子任务DONE。下一项 L2-F15-02（F）。 [执行证据](./execution/learn/L2-F15-01/attempt-01/review.md)。

SQL042 保存独立题目纠错及影响快照，追加成绩有效性日志并重放修订限制。导出复查本人及生命周期，只返回测评摘要和计划元数据。

## 2026-11-04 L2-F15-02 题目纠错与生命周期重检

L2-F15-02 通过本机受控验收。精确题目修订支持独立纠错、影响清单和紧急下架，已交卷记录追加有效性纠正并保留原答案与原分数。受影响补弱计划待重排，恢复旧库、恢复账号和恢复目标均已验证旧权限围栏。L2-F15 为 IN_PROGRESS，01/02 DONE，03 NOT_STARTED。累计20包和62个子任务DONE。下一项 L2-F15-03（F）。 [执行证据](./execution/learn/L2-F15-02/attempt-01/review.md)。

## 2026-11-04 L2-F15-03 认证反馈审核、运营与整包验收

L2-F15-03 与 L2-F15 整包通过本机受控验收。反馈固定作答时的题目修订，认领、独立纠错及关闭可追溯。运营按测试与学员、首次完成诊断的个人起点及实际分母汇总。AI教练关闭，合成课程覆盖诊断、学习、练习、错题复练、补弱待办与复测、模考报告和反馈关闭。累计21包和63个子任务DONE。下一项 L2-F07-01（F），按内容准入接收样板素材、来源、许可及双审记录。 [执行证据](./execution/learn/L2-F15/attempt-01/review.md)。

SQL043 在反馈关闭事务内关联 SQL042 精确修订纠错，运营只汇总有对应开始事件的后续变化。 [实现与统计口径](../apps/learn/docs/certification-operations.md)。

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


## 2026-11-11 v2.2.58：文档先行与增量媒体契约

配套PRD v1.5.3、实施计划v2.4.66，F07先接课程文档和题库，再补媒体及真实验证。补充稳定课节ID、独立媒体修订、审核挂接、图文可用性、失配阻断和记录保全要求；均待后续实现与验证，不声称现有代码已满足。使用隔离候选，保留首批ADP关闭及真实联调的实际发布基线前置；已有回执只对原候选和范围有效。


## 2026-11-11 RV07 定向诊断与环境边界

采用[诊断与独立验证安排](./admission/l1-i02-02/rv07-diagnostic-plan.md)。源码基线 c89cd5f 保持原业务超时、在线转换和 RDS 存页设计；诊断工具单独计摘要。D0 为原生 PostgreSQL 与回环 OSS SDK，D1 优先目标 Linux/同 VPC 的非生产隔离环境，D2 只用于有明确假设的本机至云对照。逐阶段记录连接、源读取、转换、登记、取页及事务归档，区分异常分类、根因确认与环境差异；未知原因不通过加超时自动消除。真实环境、部署和身份能力须据实准入，不沿用到期 A 批窗口。

RV03→RV05 与 RV08→RV09→RV06 可独立于 RV07 准备和验证；RV04 仍依赖真实预览审批。断连后的驱动进程异常保留 OPEN，进程内 handler/连接重建不能代替部署 HTTP/真实 Worker 恢复。首批预生成预览仅为设计备选，本轮未改变审批、源哈希/nonce/用途绑定、撤销或学员资料隔离要求。最终按同一候选补齐适用 F/I，并沿原 P 阈值和发布前置收口。

2026-11-12 补充：D0 的 10 个本机场景通过，不等于目标环境通过。静态核对发现当前 Linux 转换调用 `/usr/bin/docker`，应用 Dockerfile 没有提供 CLI/daemon/socket 或已加载转换镜像的配置。D1 先完成无业务凭据的 D1-0 转换执行/隔离能力检查，未确认前不创建 RV07 业务资源；不得通过取消转换隔离绕过。[目标环境前置清单](./admission/l1-i02-02/target-readiness.md) · [本轮证据](./execution/learn/L1-I02-02/attempt-12/report.md)。

## 2026-11-12 首批 L1 文档交付

首批关闭待批 PDF/DOCX 站内预览与实时转换。候选需验证路由及服务端停用、无作业派发和无原件回退，继续按文件哈希、用途、受众、审批代次及课次权限交付。当前 `learn_decide_file_review` 正式批准校验真实预览页状态和审核人的阅览记录。逐项核实首批需交付文件的有效批准与可用审批路径，缺合规路径的材料保持待批。原 RV04 runner 将派生件验证与 `renderAndApprove` 耦合，首批验收须独立取证。D1-0 和 D1 留作后置转换专项。现有部署单元登记包含 `learn-converter`，实际候选须核对启用单元及转换停用配置。[首批验收边界](./release/first-batch.md#l1-document-scope)
