# ZhiqiranXYZ 平台文档导航

平台、教学子需求、技术设计及实施计划统一维护在本目录。原 `docs/fde` 三份文档已迁入，不保留第二份可编辑副本；三份文档已按线下教学规范、学习应用技术方案及开发实施计划命名。

| 阅读顺序 | 文档 | 用途 |
| --- | --- | --- |
| 1 | [平台 PRD v1.4.1](./ZhiqiranXYZ平台PRD.md) | 平台范围、线上自学、线下教学、工具、教练、67项需求、首版及50项验收 |
| 2 | [学习应用技术方案 v2.1.36](./ZhiqiranXYZ学习应用技术方案.md) | apps/learn与apps/tool边界、权限、数据、执行流程、部署与验证设计 |
| 3 | [开发实施计划 v2.3.40](./ZhiqiranXYZ学习应用开发实施计划.md) | 3期、38工作包、114子任务、9阶段Gate；F→I→P→RELEASE及原39包迁移映射 |
| 工具专题 | [提示词工作坊与工具应用设计 v1.1.2](./ZhiqiranXYZ提示词工作坊与工具应用设计.md) | 闭源授权依据、原创交互、独立tool应用、core复用、费用/资产及上游升级策略 |
| 4 | [线下教学需求规范 v1.5.1](./ZhiqiranXYZ线下教学需求规范.md) | 班级课次、讲义、资料审批、发放及原三样章规则 |
| 参考 | [平台初步方案](./ZhiqiranXYZ平台初步方案.md) | 产品定位和方法论背景；详细规则以PRD为准 |
| 复核 | [文档审查与修订记录](./ZhiqiranXYZ平台文档审查与修订记录.md) | 2026-10-27迁移历史、修正及当时验证边界 |
| 复核 | [实施计划覆盖与阶段复核记录](./ZhiqiranXYZ实施计划覆盖与阶段复核记录.md) | 历史复核、工具扩展、路径细化及启动顺序复核；覆盖、依赖及检查边界 |

线上自学不要求班级；必要学习顺序依据个人任务结果，个人进度与复测独立。线下按班级、课次及教师发放管理。未来线上训练营另行启用班级能力。

工具扩展顺序为`L2-F09 → L2-F10 → L2-F11 → L2-F04`：先apps/tool公共能力、授权引擎适配、提示词工作坊，再接第二个资料问答工具。www只作普通导航；两工具均保留首版范围，原资料问答线上小课不变。L1-F01—F08受控DONE；L1-G-F新候选PASS/READY，旧FAIL/BLOCKED回执保留，F09整包受控DONE；当前下一项L2-F10-01（F），F09前置已满足，F04还须等待L2-F02。逐项前置和验收见[工具启动与验收](./ZhiqiranXYZ学习应用开发实施计划.md#tool-startup)。

平台PRD统领公共范围，线下教学需求规范只细化线下子范围。平台50项验收与原FDE 18项验收分别追踪，课堂子范围通过不能代替整个平台验收。

开发F阶段不连接真实阿里云服务、不做性能测试；I执行真实业务联调，全部性能与实际时限在正式发布前P验收。下一期F可在上期G-F后开始，真实I/P/发布必须等待前一期RELEASE，按期串行。

原FDE课程的10项母稿或索引已在F07-01收录，逐文件平台发布权仍UNKNOWN，已在[线下教学需求规范第十五章](./ZhiqiranXYZ线下教学需求规范.md#十五-依据与文档修订记录)登记，导入与教学复核是后续实施前置。当前已交付learn入口与公共服务的受控切片，完整业务、真实教学、模型、容量和发布验收仍待执行。

执行基线：[L1-F01-01三期范围、职责与来源](./execution/learn/L1-F01-01/attempt-01/baseline.md) · [复核回执](./execution/learn/L1-F01-01/attempt-01/review.md)。规范任务完成不等于功能或Gate通过。

业务契约与旧包/阶段移交：[L1-F01-02契约](./execution/learn/L1-F01-02/attempt-01/contracts.md) · [复核回执](./execution/learn/L1-F01-02/attempt-01/review.md)。

规范包收口：[L1-F01-03登记及整包复核](./execution/learn/L1-F01-03/attempt-01/review.md)；外部源稿已定位，尚未导入/完成平台发布转换或真实教学验收。

学习应用首个功能切片：[L1-F02-01受控回执](./execution/learn/L1-F02-01/attempt-01/review.md)，SSR/API/认证fixture已验证；[L1-F02-02受控回执](./execution/learn/L1-F02-02/attempt-01/review.md)补齐SQL/事务、AccessService、对象及持久作业端口。[L1-F02-03及整包回执](./execution/learn/L1-F02-03/attempt-01/review.md)完成runner、模式/部署静态门禁及工作台SQL贯通；真实I/P/发布仍NOT_RUN。

课程配置切片：[L1-F03-01受控回执](./execution/learn/L1-F03-01/attempt-01/review.md)，learn81/www21测试及双应用本地HTTP通过；F03整包仍IN_PROGRESS、全部Gate NOT_RUN。

当前内容发布切片：[L1-F03-02受控回执](./execution/learn/L1-F03-02/attempt-01/review.md)，learn105/www21测试、双类型/构建及固定产物审核到HTTP发布通过；formal正例仅为本地合成准入协议测试，全部Gate仍NOT_RUN。

课程编排及整包：[L1-F03-03与F03整包回执](./execution/learn/L1-F03-03/attempt-01/review.md)，127/21测试、双类型/构建、19组HTTP/SSR通过；9子任务DONE，全部Gate NOT_RUN，下一项F04-01。


班级管理切片：[L1-F04-01受控回执](./execution/learn/L1-F04-01/attempt-01/review.md)，143测试/类型/构建/22组HTTP通过，账号绑定邀请、课程职责、成员/教师及结课撤销均有页面/API/SQL证据；共10子任务DONE，F04包IN_PROGRESS，下一项02。全部Gate NOT_RUN，真实云/教学/性能/外部发布未执行。


课次与发放切片：[L1-F04-02受控回执](./execution/learn/L1-F04-02/attempt-01/review.md)，learn166/www21测试、双构建、25组learn HTTP及公开SSR通过。初始/手动发放、正文附件逐绑定过滤、独立用途/审批及退役不复活已验证；共11子任务DONE，F04 IN_PROGRESS，下一项03完整课堂流程/线下补记及包级复核，全部Gate NOT_RUN。


班级包收口：[L1-F04-03及F04整包回执](./execution/learn/L1-F04-03/attempt-01/review.md)，learn178/www21测试、双构建、28组learn HTTP及公开SSR通过，师生/两班/新实例/重复请求与独立补记具备受控证据；12子任务、F01—F04四包DONE，其余34包/102子任务未开始，Gate均NOT_RUN。下一项F05-01；实际文件/转换/离线包/真实教学与云和性能仍待对应任务。


文件审批切片：[L1-F05-01受控验收](./execution/learn/L1-F05-01/attempt-01/review.md)，195测试、构建、31组本地HTTP通过，真实Poppler/LibreOffice转换4页图片逐页视检、当前用途/受众/条件/nonce审批、旧预览/角色失效与原件隔离。13子任务DONE、101未开始；F01—F04 DONE，F05 IN_PROGRESS，其余33包未开始。全部Gate NOT_RUN；下一项F05-02，生产转换器/硬资源与元数据隔离、云/性能/教学/发布仍待对应任务。


文件与ZIP切片：[L1-F05-02受控验收](./execution/learn/L1-F05-02/attempt-01/review.md)，214测试、Web/独立Worker构建、34组HTTP和实际ZIP CRC/清单/SHA校验通过。精确单文件HEAD/Range、逐请求授权/取消上游、固定输入/短委托/租约代次ZIP、教师独立备课和重启后旧包重检已验证。14子任务DONE、100未开始；F05 IN_PROGRESS、下一项03，所有Gate NOT_RUN；真实云/角色/并发、生产隔离/回收、性能/教学与发布待对应任务。


文件包收口：[L1-F05-03及F05整包验收](./execution/learn/L1-F05-03/attempt-01/review.md)，230测试、Web/三个独立入口构建、36组本地HTTP通过；实际PNG/ZIP已打开复核，完整撤销/重批、跨科目独立审批/教师分类、共享冻结回收和转换无凭据/无网络及超限拒绝具备受控证据。F01—F05五包/15子任务DONE，33包/99子任务未开始，下一项F06-01；9Gate全NOT_RUN。Linux容器与SAE执行适配、真实角色/并发/云回收、性能/教学/发布仍待I/P/RELEASE。

教学包收口：[L1-F06-03及F06整包验收](./execution/learn/L1-F06-03/attempt-01/review.md)，learn262测试、42组HTTP/浏览器、www21测试及构建通过；完整权限路径和4份角色ZIP实际进程断网打开8页。F01—F06六包/18子任务DONE，32包/96子任务未开始，下一项F07-01；9Gate均NOT_RUN。真实云、性能、设备/师生及发布保持待验。

三样章来源：[L1-F07-01验收](./execution/learn/L1-F07-01/attempt-01/review.md)，271测试、44组HTTP/浏览器、www21测试及构建通过。10项母稿/索引、67原件/21输入和三日教师工作稿已导入；发布权缺项UNKNOWN，下载未批且保留SOURCE_IMPORT_ONLY围栏。19子任务DONE，F07 IN_PROGRESS，下一项02；9Gate全NOT_RUN。

三样章学员编排：[L1-F07-02验收](./execution/learn/L1-F07-02/attempt-01/review.md)，281测试/36文件、44+4组HTTP/浏览器、www21及构建通过。独立学员稿/三Word、D02先V0后M04、D06分支/R01隔离、D16十原件/ZIP接通；只准本地受控，发布权UNKNOWN。20子任务DONE，F07当轮IN_PROGRESS，当轮下一项03，9Gate NOT_RUN。

三样章发布物及整包：[L1-F07-03验收](./execution/learn/L1-F07-03/attempt-01/review.md)，27份实际PDF/121页、9清单、六课次/93用途文件/10角色ZIP及14项P定义冻结。288测试/38文件、52组HTTP/浏览器、www21及构建通过；21子任务/七包DONE，下一项F08-01。真实工具、独立复做、试讲及全部Gate为NOT_RUN，发布权仍UNKNOWN。历史回执只保留当轮范围。

运营及恢复：[L1-F08-01验收](./execution/learn/L1-F08-01/attempt-01/review.md)，运营/问题状态、本人数据/停用/清理、独立日志提交确认、每日维护及本地实际恢复通过；313测试/42文件、58组HTTP/浏览器、www21及构建。22子任务DONE，F08 IN_PROGRESS，下一项02，9Gate全NOT_RUN；真实身份投递/云/跨实例与RPO/RTO未验。

## 2026-10-30 L1-F08-02交付策略受控验收

L1-F08-02已完成本地逐单元Git范围分析、多提交及首次/缺基准全量检查、全运行组合产物清单/证据、阶段门禁、tag/digest及陈旧候选拒绝、持久单环境CAS和兼容回滚策略。325测试/43文件、58组HTTP/浏览器、www21及构建通过；F08仍IN_PROGRESS、01/02 DONE，下一项L1-F08-03。Flow关闭，镜像构建/真实云/发布/多实例和9个Gate仍NOT_RUN。 [本轮证据](./execution/learn/L1-F08-02/attempt-01/review.md)。本地文件证据和锁仅验证判定逻辑，不是已签认Gate、镜像或SAE分布式协调。原素材、教材、授权与历史回执保持不变。

## 2026-10-30 L1-F08-03及整包受控冻结

L1-F08-03及F08整包完成受控收口：335测试/44文件、58组HTTP/浏览器、www21及构建；当轮verificationId、9项RV切片、6条组合旅程、41项NOT_RUN义务与不可变源码输入冻结。L1-F01—F08八包/24子任务DONE；全部9Gate及课程G0—G4仍NOT_RUN，下一可执行L1-G-F审查；不自动准入I或L2工具。 [本轮证据](./execution/learn/L1-F08-03/attempt-01/review.md)。源码提交与证据提交分开标识，不将旧回执重绑新HEAD；并行认证规划不混入本任务提交。

## 2026-10-30 L1-G-F审查：FAIL / BLOCKED

L1-G-F审查完成，结论FAIL / BLOCKED：GF-001正式数据库入口未注入安全归档，本人删除/注销在本地real事务策略下回滚；GF-002维护/备份恢复缺正式组装入口及协议驱动；GF-003原94条L1 F原子定义尚无逐条适用性/当轮证据封存。F08包及01/03改为FIX_REQUIRED，02和F01—F07原受控结果保留；当前22子任务DONE、2项FIX_REQUIRED，下一可执行L1-F08-01修复，再重做03冻结/复审。原335测试/58组HTTP/www21与候选617输入哈希复验通过，仅原受控范围；不将其改为完整F验收。其余8个Gate、真实云/性能/教学/发布保持NOT_RUN，I与L2工具不准入。 [本轮审查](./execution/learn/L1-G-F/attempt-01/report.md)。旧冻结文件与运行回执字节保留，候选作为G-F输入被拒绝；本次仅审查和修订状态，不实施修复或外部发布。

## 2026-10-30 L1-F08-01修复及当前状态

GF-001/002已在F实现及本地受控范围关闭：正式runtime注入独立共享归档，新增独立维护/备份/隔离恢复配置、PostgreSQL协议驱动及管理CLI。350测试/45文件、58组HTTP/浏览器、www21和构建通过；真实PostgreSQL客户端使用替代传输，RDS/OSS/OIDC、共享卷/多实例、真实调度/镜像及RPO/RTO均NOT_RUN。L1-F08-01恢复DONE，F08-03及F08包仍FIX_REQUIRED；GF-003未关闭，L1-G-F保留FAIL/BLOCKED，下一项L1-F08-03修复后重新冻结/复审，不准入I或L2。旧回执和旧候选字节保留，仅原范围。 [本轮证据](./execution/learn/L1-F08-01/attempt-02/review.md)。

## 2026-10-30 L1-F08-03修复及当前状态

L1-F08-03修复及整包受控验收完成：原94条L1 F定义全部保留，92条含本期适用检查点、2条个人统计定义明确移交L2；209条具名用例分支映射绑定同轮报告/源码/实现摘要，另保留个人尝试及媒体/字幕后续切片。358测试/47文件、58组HTTP/浏览器、www21及构建通过；重跑整包后冻结新候选，49项NOT_RUN义务保留原41项并补4项跨期F、4项真实恢复/负载义务。GF-001/002及GF-003已在本地F范围关闭，F08及01/02/03 DONE；下一可执行L1-G-F重新审查。原G-F FAIL/BLOCKED回执保留，新候选Gate NOT_RUN/NOT_ASSESSED，不能直接进入I或L2。真实云、原生PG客户端、共享卷/多实例、性能/教学/镜像及发布均NOT_RUN。 [本轮证据](./execution/learn/L1-F08-03/attempt-02/review.md)。

## 2026-10-31 L1-G-F复审及当前状态

L1-G-F重新审查PASS / READY，仅针对源码039cd7331af6616e2c1eb9e3745164743489be14及候选08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b。GF-001/002/003已在本地F审查范围关闭；630项输入、8包24子任务、原94定义逐项核对：90条全适用、2条部分适用、2条整体后期，92条含本期适用检查点通过，不宣称94条完整业务全PASS。封存358测试/47文件、58组HTTP/www21及构建复验通过，本轮另复跑33专项通过，未重复整套或重绑回执。49项未验义务全部NOT_RUN，原41项及14项真实教学定义逐项保持。旧FAIL/BLOCKED及新候选内部NOT_RUN占位不改，正式新Gate单独绑定精确源码/候选；其余8Gate、课程Gate、真实云/原生PG/镜像/多实例/性能/教学/发布仍NOT_RUN。下一可执行L2-F09-01（F，本地工具公共框架），本轮不实施；I仅满足G-F前置，真实环境准入、账号/资源及外部动作仍须另行授权。 [本轮审查](./execution/learn/L1-G-F/attempt-02/report.md)。

## 2026-10-31 工具公共框架受控验收

L2-F09-01已完成本地受控公共框架：tool Web/API、独立Worker、固定路由/本人资源鉴权、中央SSO协议与限定资源委托；www改普通链接，旧执行返回410。tool19测试/4文件、Web及Worker构建、7组HTTP/Chromium、www21测试及构建通过；真实云和模型调用均0。两工具准备中，不可实际优化/问答。F09包IN_PROGRESS，01 DONE、02/03 NOT_STARTED；下一L2-F09-02（持久运行/共享账本/正式端口）。L2-G-F/I/P/RELEASE及真实SSO、干净安装/Node22、core/镜像/CI/性能/教学仍NOT_RUN。 [本轮回执](./execution/tool/L2-F09-01/attempt-01/review.md) · [tool入口与命令](../apps/tool/README.md)。

本轮源码28104f40990c48c9fb8f86d9adea7fb35530056b，回执verificationId=4ffa84fa-c81d-4a7c-b516-4d625acfa355；真实云凭据未加载，未推送/发布。根锁不改，tool采用独立固定锁并核对本机已装依赖；pnpm11离线元数据请求被防护拒绝，干净安装未完成，不关闭供应链检查。生产入口在02持久端口缺失时拒绝启动，不回退fixture。F09-03再交完整阶段runner。L1-G-F仍只绑定039cd733源码及原候选；L2变更不会重绑/覆盖旧回执，L1-I准备须使用已批准源码隔离核验，不能直接把当前HEAD当L1候选。

## 2026-10-31 工具持久运行与共享账本受控验收

L2-F09-02 DONE / PASS_F0902_CONTROLLED：tool注册/权益、持久runs/steps/events和委托已接正式事务，tool与教练复用同一xyz_ai_*权威执行域；两工具共用每日成功10/派发30，教练20/60及用户频率/排队/全局执行/费用预算分别保护。成功保存与结算原子完成，传输恢复/格式修复共用一次追加上限，dispatch与attempt分开；取消/超时/uncertain/撤权释放父预留但保留未知供应商席位/费用。55测试/5文件、Web/独立Worker构建、7组HTTP/Chromium、www21及6阶段实际独立进程/SIGKILL恢复通过，真实云/模型调用均0。F09包IN_PROGRESS，01/02 DONE，03 NOT_STARTED；下一L2-F09-03。 [回执](./execution/tool/L2-F09-02/attempt-01/review.md)。

本轮源码5fcd9ac92b60f0234608554aac0a1c3e1e64bd12，verificationId=5d432768-49a2-443d-a33f-5939e7420ff5。先保存发送意图，确认发送与逻辑供应商用量另记；未知窗口保守占次数/席位/费用，不冒充0次或已确认发送。生产Web已组装显式PostgreSQL/TLS驱动，无自动DDL/种子/预算；生产Worker在F10适配器缺失时拒绝。PGlite本地真实事务不替代原生PG/RLS/角色/并发、真实SSO/身份投递、真实provider证据；Node22/干净安装/镜像/CI/core/性能/教学/外部发布仍NOT_RUN。根锁未改，旧回执/原94定义/49项未验清单与来源素材字节保留；L1-G-F仍只绑定039cd733及原候选，不重绑到L2 HEAD。

## 2026-11-01 工具公共包整包受控验收

L2-F09-03及F09整包 DONE / PASS_F_CONTROLLED：分阶段runner与精确任务/前置/模式/非空断言门禁已建立；本轮回归01/02并完成持久查询、SSE序号续订/断开不重发、独立职责目录发布/排序/停用、第三合成工具与生命周期公共契约。80测试/8文件（01/02/03各19/36/25）、www21、Web/独立Worker构建、原7+新增7组HTTP/Chromium、6阶段进程恢复及交付静态检查通过；真实云/模型调用均0。F09三个子任务与包级验收完成，当前9包/27子任务DONE，下一L2-F10-01仅F准入READY。 [回执](./execution/tool/L2-F09-03/attempt-01/review.md) · [runner与边界](../apps/tool/verification.md)。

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
