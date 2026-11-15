# zhiqiranxyz

当前产品范围与执行入口见[平台文档导航](./docs/README.md)。2026-11-15 起，线上自学为唯一课程学习方式，原线下教学与线下资料交付退出范围，线上课程保留获准原件下载。[代码移除计划](./docs/ZhiqiranXYZ线下教学与资料交付移除计划.md)已获批准并在本地实施。真实环境部署按阶段准入执行。

## 历史开发记录

以下保留各轮实现、命令与验收范围，理解当前产品范围请以上方文档为准。

平台需求、技术方案、实施计划及 FDE 线下教学规则统一见[文档导航](./docs/README.md)。

`zhiqiranxyz` 是接入当前 Workspace 的二级 Monorepo 工程，目录结构与现有子工程保持一致：

- `packages/*` 放置可复用基础能力包
- `apps/*` 放置面向运行态或演示态的应用

环境配置统一使用根目录 [`.env.example`](./.env.example)，复制为同目录 `.env.local` 后填写。数据库使用代码已有的 `DATABASE_URL`，Learn 存储使用 `LEARN_OSS_*`；API/www 原共享存储的 `FDE_OSS_*` 契约保留在同一模板内。优先填写第 1、2 节，其余由执行人整理。API/www 的非 fixture Vite 配置从工程根读取环境文件，Learn/Tool 仍按服务注入环境变量，不自动加载 dotenv；不能把管理连接或多服务凭据整体注入普通运行服务。详细填写及旧字段迁移见[简化填写入口](./docs/admission/l1-i01/README.md#简化填写入口)。

当前提供了一个最小接入闭环：

- `@zhiqiranxyz/core`：基础模块包
- `@zhiqiranxyz/www`：基于 TanStack Start 的前端应用入口

`apps/learn`已完成L1-F02公共框架及L1-F03整包课程配置、审核发布、编排/依赖与当前内容；www已增加独立公开课程目录与试看。当前仅有本地受控F证据，当前内容发布协议已受控实现，实际媒体及真实教材仍未开放。`apps/tool`已建立Web/API与独立Worker公共框架（L2-F09-01），提示词工作坊优先于资料问答；工具页面和执行按[设计文档](./docs/ZhiqiranXYZ提示词工作坊与工具应用设计.md)由tool承担。当前F01—F08受控DONE；L1-G-F新候选PASS/READY，旧FAIL/BLOCKED原回执保留，F09整包受控DONE、当前共9包/27子任务DONE，下一任务L2-F10-01（F），其余8Gate仍NOT_RUN。F06包含讲义/独立投屏、实训续作、实际PDF/Word生成和完整权限/断网备用包验收，[整包证据](./docs/execution/learn/L1-F06-03/attempt-01/review.md)。

常用命令：

```bash
pnpm --dir zhiqiranxyz build
pnpm --dir zhiqiranxyz check
pnpm --dir zhiqiranxyz test
```

[L1-F07-01来源导入](./docs/execution/learn/L1-F07-01/attempt-01/review.md)已核实10项母稿/索引、67原件与权利缺项并导入三日受限教师工作稿；原格式附件保留。平台发布权UNKNOWN、下载未批，来源导入不自动发布；下一项02独立学员版及编排。

[L1-F07-02独立学员版与分时编排](./docs/execution/learn/L1-F07-02/attempt-01/review.md)已通过本地受控验收：281测试、44+4组HTTP/浏览器、www21及构建；三份Word、V0/M04先后条件、D06分支与D16十原件接通。平台发布权仍UNKNOWN，真实工具/独立复做/教学及全部Gate保持NOT_RUN；当轮下一任务L1-F07-03。

[L1-F07-03实际发布物与整包演练](./docs/execution/learn/L1-F07-03/attempt-01/review.md)：27份PDF/121页、9角色文件清单、六课次及10个实际ZIP；288测试、52组HTTP/浏览器、www21及构建通过。[教材索引](./apps/learn/publication-index.md)供本地受控审阅；14项真实教学P定义全部NOT_RUN，不授予外部发布权。

[L1-F08-01运营与恢复](./docs/execution/learn/L1-F08-01/attempt-01/review.md)：313测试、58组HTTP/浏览器、www21及构建通过；[操作手册](./apps/learn/operations-runbook.md)说明本人导出/删除/恢复、独立运营职责、中央停用事件、90天日志及30天备份/恢复栅栏。真实云/身份投递/性能/RPO/RTO及Gate未验，下一项F08-02。

## 2026-10-30 L1-F08-02交付策略受控验收

L1-F08-02已完成本地逐单元Git范围分析、多提交及首次/缺基准全量检查、全运行组合产物清单/证据、阶段门禁、tag/digest及陈旧候选拒绝、持久单环境CAS和兼容回滚策略。325测试/43文件、58组HTTP/浏览器、www21及构建通过；F08仍IN_PROGRESS、01/02 DONE，下一项L1-F08-03。Flow关闭，镜像构建/真实云/发布/多实例和9个Gate仍NOT_RUN。 [本轮证据](./docs/execution/learn/L1-F08-02/attempt-01/review.md)。本地文件证据和锁仅验证判定逻辑，不是已签认Gate、镜像或SAE分布式协调。原素材、教材、授权与历史回执保持不变。

## 2026-10-30 L1-F08-03及整包受控冻结

L1-F08-03及F08整包完成受控收口：335测试/44文件、58组HTTP/浏览器、www21及构建；当轮verificationId、9项RV切片、6条组合旅程、41项NOT_RUN义务与不可变源码输入冻结。L1-F01—F08八包/24子任务DONE；全部9Gate及课程G0—G4仍NOT_RUN，下一可执行L1-G-F审查；不自动准入I或L2工具。 [本轮证据](./docs/execution/learn/L1-F08-03/attempt-01/review.md)。源码提交与证据提交分开标识，不将旧回执重绑新HEAD；并行认证规划不混入本任务提交。

## 2026-10-30 L1-G-F审查：FAIL / BLOCKED

L1-G-F审查完成，结论FAIL / BLOCKED：GF-001正式数据库入口未注入安全归档，本人删除/注销在本地real事务策略下回滚；GF-002维护/备份恢复缺正式组装入口及协议驱动；GF-003原94条L1 F原子定义尚无逐条适用性/当轮证据封存。F08包及01/03改为FIX_REQUIRED，02和F01—F07原受控结果保留；当前22子任务DONE、2项FIX_REQUIRED，下一可执行L1-F08-01修复，再重做03冻结/复审。原335测试/58组HTTP/www21与候选617输入哈希复验通过，仅原受控范围；不将其改为完整F验收。其余8个Gate、真实云/性能/教学/发布保持NOT_RUN，I与L2工具不准入。 [本轮审查](./docs/execution/learn/L1-G-F/attempt-01/report.md)。旧冻结文件与运行回执字节保留，候选作为G-F输入被拒绝；本次仅审查和修订状态，不实施修复或外部发布。

## 2026-10-30 L1-F08-01修复及当前状态

GF-001/002已在F实现及本地受控范围关闭：正式runtime注入独立共享归档，新增独立维护/备份/隔离恢复配置、PostgreSQL协议驱动及管理CLI。350测试/45文件、58组HTTP/浏览器、www21和构建通过；真实PostgreSQL客户端使用替代传输，RDS/OSS/OIDC、共享卷/多实例、真实调度/镜像及RPO/RTO均NOT_RUN。L1-F08-01恢复DONE，F08-03及F08包仍FIX_REQUIRED；GF-003未关闭，L1-G-F保留FAIL/BLOCKED，下一项L1-F08-03修复后重新冻结/复审，不准入I或L2。旧回执和旧候选字节保留，仅原范围。 [本轮证据](./docs/execution/learn/L1-F08-01/attempt-02/review.md)。

## 2026-10-30 L1-F08-03修复及当前状态

L1-F08-03修复及整包受控验收完成：原94条L1 F定义全部保留，92条含本期适用检查点、2条个人统计定义明确移交L2；209条具名用例分支映射绑定同轮报告/源码/实现摘要，另保留个人尝试及媒体/字幕后续切片。358测试/47文件、58组HTTP/浏览器、www21及构建通过；重跑整包后冻结新候选，49项NOT_RUN义务保留原41项并补4项跨期F、4项真实恢复/负载义务。GF-001/002及GF-003已在本地F范围关闭，F08及01/02/03 DONE；下一可执行L1-G-F重新审查。原G-F FAIL/BLOCKED回执保留，新候选Gate NOT_RUN/NOT_ASSESSED，不能直接进入I或L2。真实云、原生PG客户端、共享卷/多实例、性能/教学/镜像及发布均NOT_RUN。 [本轮证据](./docs/execution/learn/L1-F08-03/attempt-02/review.md)。

## 2026-10-31 L1-G-F复审及当前状态

L1-G-F重新审查PASS / READY，仅针对源码039cd7331af6616e2c1eb9e3745164743489be14及候选08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b。GF-001/002/003已在本地F审查范围关闭；630项输入、8包24子任务、原94定义逐项核对：90条全适用、2条部分适用、2条整体后期，92条含本期适用检查点通过，不宣称94条完整业务全PASS。封存358测试/47文件、58组HTTP/www21及构建复验通过，本轮另复跑33专项通过，未重复整套或重绑回执。49项未验义务全部NOT_RUN，原41项及14项真实教学定义逐项保持。旧FAIL/BLOCKED及新候选内部NOT_RUN占位不改，正式新Gate单独绑定精确源码/候选；其余8Gate、课程Gate、真实云/原生PG/镜像/多实例/性能/教学/发布仍NOT_RUN。下一可执行L2-F09-01（F，本地工具公共框架），本轮不实施；I仅满足G-F前置，真实环境准入、账号/资源及外部动作仍须另行授权。 [本轮审查](./docs/execution/learn/L1-G-F/attempt-02/report.md)。

## 2026-10-31 L2-F09-01受控验收

L2-F09-01已完成本地受控公共框架：tool Web/API、独立Worker、固定路由/本人资源鉴权、中央SSO协议与限定资源委托；www改普通链接，旧执行返回410。tool19测试/4文件、Web及Worker构建、7组HTTP/Chromium、www21测试及构建通过；真实云和模型调用均0。两工具准备中，不可实际优化/问答。F09包IN_PROGRESS，01 DONE、02/03 NOT_STARTED；下一L2-F09-02（持久运行/共享账本/正式端口）。L2-G-F/I/P/RELEASE及真实SSO、干净安装/Node22、core/镜像/CI/性能/教学仍NOT_RUN。 [验收证据](./docs/execution/tool/L2-F09-01/attempt-01/review.md) · [独立tool运行命令](./apps/tool/README.md)。

本轮源码28104f40990c48c9fb8f86d9adea7fb35530056b，回执verificationId=4ffa84fa-c81d-4a7c-b516-4d625acfa355；真实云凭据未加载，未推送/发布。根锁不改，tool采用独立固定锁并核对本机已装依赖；pnpm11离线元数据请求被防护拒绝，干净安装未完成，不关闭供应链检查。生产入口在02持久端口缺失时拒绝启动，不回退fixture。F09-03再交完整阶段runner。L1-G-F仍只绑定039cd733源码及原候选；L2变更不会重绑/覆盖旧回执，L1-I准备须使用已批准源码隔离核验，不能直接把当前HEAD当L1候选。

## 2026-10-31 L2-F09-02受控验收

L2-F09-02 DONE / PASS_F0902_CONTROLLED：tool注册/权益、持久runs/steps/events和委托已接正式事务，tool与教练复用同一xyz_ai_*权威执行域；两工具共用每日成功10/派发30，教练20/60及用户频率/排队/全局执行/费用预算分别保护。成功保存与结算原子完成，传输恢复/格式修复共用一次追加上限，dispatch与attempt分开；取消/超时/uncertain/撤权释放父预留但保留未知供应商席位/费用。55测试/5文件、Web/独立Worker构建、7组HTTP/Chromium、www21及6阶段实际独立进程/SIGKILL恢复通过，真实云/模型调用均0。F09包IN_PROGRESS，01/02 DONE，03 NOT_STARTED；下一L2-F09-03。 [本轮证据](./docs/execution/tool/L2-F09-02/attempt-01/review.md) · [持久运行命令](./apps/tool/db/README.md)。

本轮源码5fcd9ac92b60f0234608554aac0a1c3e1e64bd12，verificationId=5d432768-49a2-443d-a33f-5939e7420ff5。先保存发送意图，确认发送与逻辑供应商用量另记；未知窗口保守占次数/席位/费用，不冒充0次或已确认发送。生产Web已组装显式PostgreSQL/TLS驱动，无自动DDL/种子/预算；生产Worker在F10适配器缺失时拒绝。PGlite本地真实事务不替代原生PG/RLS/角色/并发、真实SSO/身份投递、真实provider证据；Node22/干净安装/镜像/CI/core/性能/教学/外部发布仍NOT_RUN。根锁未改，旧回执/原94定义/49项未验清单与来源素材字节保留；L1-G-F仍只绑定039cd733及原候选，不重绑到L2 HEAD。

## 2026-11-01 L2-F09整包受控验收

L2-F09-03及F09整包 DONE / PASS_F_CONTROLLED：分阶段runner与精确任务/前置/模式/非空断言门禁已建立；本轮回归01/02并完成持久查询、SSE序号续订/断开不重发、独立职责目录发布/排序/停用、第三合成工具与生命周期公共契约。80测试/8文件（01/02/03各19/36/25）、www21、Web/独立Worker构建、原7+新增7组HTTP/Chromium、6阶段进程恢复及交付静态检查通过；真实云/模型调用均0。F09三个子任务与包级验收完成，当前9包/27子任务DONE，下一L2-F10-01仅F准入READY。 [本轮证据](./docs/execution/tool/L2-F09-03/attempt-01/review.md) · [runner命令](./apps/tool/verification.md)。

本轮源码b7f48ced589c996ac91e8372e2bb82a91c4cb46f，verificationId=9cc0ac98-2304-4c3c-b2f2-479583f121e4；局部F09候选SHA256=86bb580235317457828ca62208294fe411bb12fdf5c1328e9504aacf18d25b2f，仅F09_COMMON_PACKAGE_ONLY。所有可执行输入与已提交SHA相符才冻结；未提交开发回执保留原范围。I/P实际测试和授权未注册，入口在加载真实配置/任意准入文件前拒绝；纯政策单元测试不算真实I/P。工具实际引擎/资产/问答、跨域引用权威、原生PG/多实例/SSO/provider/干净安装/Node兼容/镜像/CI/时限/质量/教学与外部发布仍NOT_RUN。生产未就绪适配器不能发布；清理缺外部引用确认时拒绝。L2-G-F及其余I/P/RELEASE均NOT_RUN，L1-G-F继续仅绑定039cd733及原候选；原94定义、49项未验、旧回执及素材字节保留，不重绑到L2源码。


## 当前：L2-F10-01固定core构建

L2-F10-01 DONE / PASS_F1001_CONTROLLED：保留66 refs/1,022提交的本地上游bundle，固定01170aaa/core tree/原始锁/两份最小补丁；Node24.22.1、pnpm10.6.1下正式core和server入口ESM/CJS/DTS构建及固定产物重建/加载通过。88测试/9文件（原80+新增8）、tool Web/独立Worker构建与交付静态检查通过；真实云/模型调用0。tool构建/运行固定24.22.1，learn及共享包/根锁/tool锁不变；本机nvm按追加要求升级并设默认。F10 IN_PROGRESS，01 DONE、02/03 NOT_STARTED，共9包/28子任务DONE，下一L2-F10-02（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/模型质量/性能/教学/发布均NOT_RUN。 [验收证据](./docs/execution/tool/L2-F10-01/attempt-01/review.md)。

使用 `nvm use 24.22.1` 后执行 `node apps/tool/scripts/verify.mjs F --task L2-F10-01`。固定来源、补丁与离线恢复见[适配包](./packages/prompt-optimizer-adapter/README.md)。F10整包/02/03未完成；不据本项开放工具或实际模型调用。


## 当前：L2-F10-02请求级core桥接

L2-F10-02 DONE / PASS_F1002_CONTROLLED：请求独立ILLMService使正式core完成system/user优化、迭代和测试；冻结模型/模板/引擎，显式单次HTTP/SSE传输与AbortSignal，采集finish/usage/request/operation/结束及取消证据。schema/非空/变量/截断校验、格式修复与安全恢复共用一次追加上限并进入共享dispatch/attempt账本；未知结果uncertain，缺用量或未验证复杂计费保留费用预留。118测试/11文件（原88+新增30）、固定core重建/包装、tool Web/Worker构建及交付静态检查通过；独立已构建Worker经5次localhost HTTP完成3个持久run/4个attempt及1次直接core测试探针，两次成功、本地取消保留1个未知席位/100合成费用预留，客户端不含core或夹具密钥。真实云/模型调用0。F10 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，共9包/29子任务DONE，下一L2-F10-03（仅F）。L1-G-F仍只绑定039cd733及原候选，其余8Gate及真实云/镜像/CI/质量/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/tool/L2-F10-02/attempt-01/review.md)。

使用Node24.22.1执行 `node apps/tool/scripts/verify.mjs F --task L2-F10-02`；core桥接/模型快照/Worker profile及零云边界见[适配包](./packages/prompt-optimizer-adapter/README.md)。F10整包/03及F11业务未完成，不据本项开放工具或实际模型调用。


## 当前：L2-F10-03及F10整包受控验收

L2-F10-03及F10整包 DONE / PASS_F_CONTROLLED：冻结运行/资产V0/V1读取契约；A原固定字节保留，B同上游SHA加独立身份补丁并重新构建，登记模板、依赖、协议及许可审查。配置切换只影响新建，领取精确绑定build+adapter；不兼容历史持久暂停派发，旧队列/期限/已完成A不改。137测试/12文件（新增19、回归118）、A/B重建、check/test/Web与Worker构建、HTTP及交付静态检查共10命令通过。七阶段独立进程演练含2次SIGKILL、7次localhost合成模型HTTP及1次结束查询，旧A恢复、B排空和回退通过；unknown不重发，显式结束对账后仍uncertain，可执行排空与历史/备份reader保留独立。真实云/模型调用0。共10包/30子任务DONE，下一L2-F11-01仅F准入READY。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/镜像/CI/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/tool/L2-F10-03/attempt-01/review.md)。

使用Node24.22.1执行 `node apps/tool/scripts/verify.mjs F --task L2-F10`；固定双候选、只读契约、暂停/切换/排空/reader保留与未来真实准入要求见[适配包](./packages/prompt-optimizer-adapter/README.md)。F11业务与真实I/P/发布仍待验，工具保持准备中。


## 当前：L2-F11-01原创优化与迭代页面

L2-F11-01 DONE / PASS_F1101_CONTROLLED：原创四步页面接通system/user优化、本人已完成上一版的来源绑定迭代、正文/字符差异与纯正文复制；高级设置默认收起，A/B和资产保存明确待接入。Unicode码点20,000/4,000/8,000、变量20项/值合计20,000及完整core模板/修复消息与maxOutputTokens预留检查通过；模型上下文按显式版本化保守预算，真实tokenizer/包装留I。163测试/14文件（新增26、回归137）、A/B固定重建、tool check/test/Web与Worker构建、原HTTP/升级恢复、浏览器与交付静态检查共11命令通过。实际Chromium完成登录→优化→差异/复制→迭代→刷新恢复→user模式→空结果→取消→撤销会话，1366/390截图保留；5次localhost合成模型HTTP、3次成功、5次attempt，取消仍保留1席位/100合成费用预留，80合成成本。真实云/模型调用0。共10包/31子任务DONE，F11 IN_PROGRESS，02/03 NOT_STARTED，下一L2-F11-02仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/tool/L2-F11-01/attempt-01/review.md)。

使用Node24.22.1执行 `node apps/tool/scripts/verify.mjs F --task L2-F11-01`；仅登记01，F11整包/02/03明确拒绝。固定引擎和完整消息预算见[适配包](./packages/prompt-optimizer-adapter/README.md)。工具默认仍准备中；F11未形成完整业务闭环，不据此开放真实模型或发布。


## 当前：L2-F11-02同条件A/B与部分恢复

L2-F11-02 DONE / PASS_F1102_CONTROLLED：业务compare按prompt-workshop-ab-v1冻结本人来源、模型条件、单案例/变量及A/B最终消息摘要；system只换system正文，user固定system并附同一JSON案例，user显式空案例可用、system空白拒绝，变量单次字面替换且展开预限额。A→B顺序，共用120秒和一次追加（最多3次尝试）；两回答/比较记录/成功次数原子提交，B失败或未知保留A与真实费用，不重跑A，条件损坏明确不可比。SQL004仅增量扩展，30天后合格purge同时擦除比较私有正文、保留审计摘要。203测试/16文件（新增40、回归163），固定A/B重建、tool检查/构建、原HTTP/升级恢复、工作坊及A/B浏览器、业务独立进程和静态交付共13命令通过。实际A/B浏览器9次localhost合成模型HTTP，3个source+3个compare，2个完整比较/1个partial，5次成功、9个attempt、180合成成本、无残留席位；另3阶段独立进程含1次预期SIGKILL，重启只发B、期限/spec/A不变。真实云/模型调用0。共10包/32子任务DONE，F11 IN_PROGRESS，01/02 DONE、03 NOT_STARTED，下一L2-F11-03仅F。L1-G-F仍只绑定039cd733及原候选，其余8Gate与真实云/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/tool/L2-F11-02/attempt-01/review.md)。

使用Node24.22.1执行 `node apps/tool/scripts/verify.mjs F --task L2-F11-02`；只登记01/02，F11整包/03明确拒绝。组装版本与字面消息契约见[适配包](./packages/prompt-optimizer-adapter/README.md)。工具默认仍准备中，真实I/P及发布开关不变。


## 当前：L2-F11-03及完整提示词工作坊

L2-F11-03 DONE / PASS_F1103_CONTROLLED，整包L2-F11 PASS_F_CONTROLLED：本人私有提示词/历史列表与详情、变量、不可变版本/旧版分支、CAS冲突保留草稿、复制/JSON与TXT导出、删除/30天恢复和来源撤回已贯通；手工或优化/迭代结果可直接保存，不要求A/B，不派发模型。固定引用按当前用户/工具/来源及生命周期代次复验，恢复只修复同资产内部版本树，不复活旧任务或下游授权；purge遇未确认引用拒绝。SQL005仅增量。223测试/18文件（20项F1103、203回归）、16命令通过；实际资产浏览器2次localhost合成模型HTTP（优化/迭代）、2次成功/40合成费用/无席位；实际资产固定A/B升级回退5阶段含1次SIGKILL，8次localhost HTTP、7次成功/160合成费用，A不重跑、原期限/spec不变，旧资产/历史可重开。20例质量集（12首次system/user各6、8迭代）及4个A/B、评判依据和入门/失败案例已冻结；60优化/迭代槽与8回答槽真实质量全NOT_RUN。固定版本课程/导师只读契约已冻结，F05/F08实际贯通待后续。共11包/33子任务DONE，下一L2-F01-01仅F；F04仍受F02约束。L1-G-F仍绑定039cd733原候选，其余8Gate及真实云/SSO/PG/provider/tokenizer/质量/部署回退/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/tool/L2-F11-03/attempt-01/review.md)。

完整验收命令：`node apps/tool/scripts/verify.mjs F --task L2-F11`。资产API、CAS/生命周期、课程引用边界见[资产契约](./apps/tool/docs/prompt-assets.md)。数据集结构检查不产生真实质量成绩。历史段落描述各自当轮范围，以本段为当前能力说明；目录仍默认准备中。


## 当前：L2-F01-01个人自学权益

L2-F01-01 DONE / PASS_F_CONTROLLED：个人自学授权、登录领取、领取前有效期规则、管理员授予/续期/撤销、本人权益及管理页面/API已贯通；不创建class/session/member，重复领取不延期，到期/撤销不允许重领重置。恢复复用同一enrollment并保留个人目标/记录；旧管理请求重放不覆盖后续撤销，权益变更取消旧后台/ZIP作业，不因续期复活。SQL017增量、权限最小化、当前课程/职责/身份及CSRF复验，策略和授权进入原安全日志，恢复后关闭领取策略待人工重新准入。379测试/49文件（21本项、358回归），check/test/Web与Worker构建/原HTTP/本项浏览器共5命令通过；实际两名无班账号领取→获准正文→刷新→撤销→同ID恢复→服务器和PGlite目录重启可续读，未创建班级或课次。owner-only受控领取时间切口验证两账号起止相隔7天，Web无该helper权限，实际浏览器同日领取；不冒充真实7天试点。仅01完成，F01包IN_PROGRESS、02/03 NOT_STARTED；共11包/34子任务DONE，下一L2-F01-02仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、媒体/完整前置、课程AI、性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F01-01/attempt-01/review.md)。

使用Node24.22.1执行 `node apps/learn/scripts/verify.mjs F --task L2-F01-01`。只登记01，F01整包/02/03仍拒绝。[API、有效期与权限边界](./apps/learn/docs/self-entitlements.md)；真实环境不自动DDL或种子。


## 当前：L2-F01-02受限课节媒体与映射

L2-F01-02 DONE / PASS_F_CONTROLLED：视频、文字、混合课节与当前任务要求入口贯通；原生播放/暂停、字幕、倍速、分段累计定位与本设备继续位置可用。稳定step/block及时间双向映射，正文/媒体/绑定更新持久held，A→B→A不能复活旧批准；当前编辑者显式校验后新指纹恢复，旧定位拒绝。SQL018增量、受信任媒体登记与Web权限分离；分段/封面/字幕逐项当前会话/本人权益/准确课节play绑定鉴权，Range/HEAD、流中撤销及no-store验证，播放不产生下载批准。401测试/51文件（22本项、379回归），check/test/Web与Worker构建/原HTTP/权益浏览器/媒体浏览器共6命令通过。实际四秒合成WebM解码、VTT、1.5倍速、双向定位、继续位置、正文修订阻断→编辑者重验恢复、旧指纹及撤销均有浏览器证据；不冒充10分钟720p性能或真实教学。仅01/02完成，F01包IN_PROGRESS、03 NOT_STARTED；共11包/35子任务DONE，下一L2-F01-03仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、生产媒体处理、账号跨设备进度、完整个人前置、提交评价、性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F01-02/attempt-01/review.md)。

使用Node24.22.1执行 `node apps/learn/scripts/verify.mjs F --task L2-F01-02`。仅登记01/02，F01整包/03仍拒绝。[API、SQL018与媒体边界](./apps/learn/docs/study-media.md)；真实环境不自动DDL或种子。


## 当前：L2-F01-03及完整F01受控DONE

L2-F01-03及完整F01 DONE / PASS_F_CONTROLLED：交付个人前置图、提交型/规则型/导师确认型独立结果契约、当前引用/循环/起点及必需输入可达校验。管理端显式校验发布、CAS/持久幂等和草稿保留；底层资源/依赖/媒体/任务逐次本人图鉴权，缺口及补齐路径可见。课堂实际发放不解锁同账号自学，旧结果行/客户端伪造/AI初评不冒充人工；三生产者DB执行权分离，导师需当前指派。回执追加并绑定来源指纹，撤回上游会持久撤回下游及取消旧作业，资格A→B→A不复活旧确认；来源更新与恢复held后显式重验，保留历史结论。SQL019增量/RLS/最小权限/安全归档，真实提交/规则引擎/导师队列仍由F03接入。03与完整F01各424测试/53文件、7命令通过；03具名23断言、完整F01共66断言，实际权益/媒体/前置图三浏览器及原HTTP回归通过，本地F01候选绑定当前源码。完整F01仅涵盖权益、三种课节与前置/结果契约；不称F03端到端任务结果完成。共12包/36子任务DONE，下一L2-F02-01仅F；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/媒体处理/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F01-03/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F01-03` 与 `verify.mjs F --task L2-F01`；[SQL019、独立结果角色和接口边界](./apps/learn/docs/personal-prerequisites.md)。本地候选不提高阶段Gate，真实生产者、云和部署不由该命令启动。


## 当前：L2-F02-01人工目标与原始基线

L2-F02-01 DONE / PASS_F_CONTROLLED：本人可手工建立目标、可用时间并逐步填写场景/受众/成果/完成标准；未知时间null与明确0分开，不虚构计划、欠课或能力。基线任务/状态/原文/耗时/允许及实际工具由本人填写，声明后追加不可变记录与当时目标快照，不从课程或AI代填；不会/未完成及空原文/未知耗时可保存，自述完成不写能力通过。独立工具用户无需课程权益，关联只引用已有本人有效自学授权，撤销/到期不删除个人目标或基线。SQL020增量、本人分页、当前身份/CSRF/64KiB校验、账号/目标行锁、CAS/持久requestId及未知原请求确认、Web最小权限、本人导出/软删除恢复/到期清理/匿名化及恢复重放衔接。450测试/55文件（26本项、424回归）、check/test/Web与Worker构建/原HTTP/权益/媒体/前置/目标四浏览器共8命令通过；实际丢响应后同请求确认只有一条原始记录，原文/快照经目标改写及服务器/PGlite重启保留，双用户隔离、课程撤销、本人导出、1366/390与会话失效清除通过。人工来源为本人声明，不是站外内容溯源鉴定；实际AI/评价/成果工作流未代验。F02包IN_PROGRESS、仅01 DONE，02/03 NOT_STARTED；共12包/37子任务DONE，下一L2-F02-02仅F。F01仍按原56cbe2d整包回执受控DONE，L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/多实例/恢复环境/目标容器/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F02-01/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-01`；[SQL020、本人页面/API与隐私边界](./apps/learn/docs/personal-goals.md)。仅登记01，F02整包/02/03仍拒绝，真实环境不自动DDL或种子。


## 当前：L2-F02-02账号续学、必修与复测

L2-F02-02 DONE / PASS_F_CONTROLLED：本人稳定账号/授权/课节持久保存阅读块、累计播放位置、原样课节草稿与准备状态，当前同源CSRF/本人授权/媒体及阅读逐项鉴权、64KiB与字段边界、CAS及持久UUID保护。内容纠错及显式重验不重置记录，课程失效不删除原创数据，当前锁定课节隐藏记录而不阻断其他可达课节；本人导出及账号清理/恢复重放贯通。编辑者显式配置当前图的必修/复测，全部必修及指定人工确认才显示本轮课程任务完成，复测待办独立；新增必修保留旧记录，语义相同未撤回的可信结果保留，实质条件改变不推断等价。SQL021增量/RLS、Web检查facade与独立结果生产者隔离，无客户端勾选达标、掌握或颁证。480测试/57文件（30本项、450回归）、check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学五浏览器共9命令通过；实际两个同账号上下文、他人拒绝、合成视频解码/账号定位、正文纠错、人工确认/独立复测、新必修及服务器/PGlite重启/新登录/导出/1366与390/会话失效清除通过。结果只经本机独立类型契约测试口输入，不称F03真实提交/评价器/导师队列完成。F02仅01/02 DONE、03 NOT_STARTED，包IN_PROGRESS，共12包/38子任务DONE；下一L2-F02-03仅F。L1-G-F仍仅039cd733原候选PASS/READY，其他8Gate、真实SSO/原生PG并发/多实例/独立恢复/云/目标容器/性能/教学/发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F02-02/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-02`；[SQL021、API与结果/隐私边界](./apps/learn/docs/account-continuation.md)。仅01/02登记，F02整包/03仍拒绝；真实环境无自动DDL。


## 当前：L2-F02-03与完整F02受控完成

L2-F02-03及完整F02 DONE / PASS_F_CONTROLLED：账号续学暂停/恢复、状态修订代次与课节CAS、双客户端冲突保留/比较/明确采用、原请求UUID幂等、只读确认及保存中断恢复贯通。SQL022检查facade、账号/授权行锁、原入口撤权、最小回执与隐私清理/恢复重放；暂停不改访问期、不清原文或待办、不产生欠课/失败/达标/颁证。标签页sessionStorage恢复副本绑定当前本人/课程/授权，最长24小时；先确认身份再明确恢复，未知请求冻结同UUID/正文，applied只读确认，not_found不推断零次执行；显式退出或失效清理。服务器/PGlite真实重启保留暂停与原文，新会话恢复不覆盖记录。03与完整F02各518测试/60文件、10命令、原HTTP及权益/媒体/前置/目标/续学/恢复六浏览器通过；03具名38断言、整包94断言。同账号两个真实浏览器上下文交错冲突后明确采用一致，实际视频暂停，旧状态代次即使带新课节修订仍拒绝；提交成功后丢响应与未发出即中断均经同标签页重载恢复，只读确认不重复POST，明确原请求重试只写一修订。完整F02候选绑定当前源码，13包/39子任务DONE，下一L2-F03-01仅F。F03实际成果/评价/导师队列、原生PG并发/多实例/SSO/独立恢复/CI干净安装/目标镜像/同步耗时/性能/真实教学未验；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate及发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F02-03/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-03` 和 `verify.mjs F --task L2-F02`；[SQL022、暂停恢复与保存中断边界](./apps/learn/docs/continuation-recovery.md)。下一L2-F03-01，仅F，真实环境无自动DDL或外部发布。


## 当前：L2-F03-01个人尝试与原始成果受控完成

L2-F03-01 DONE / PASS_F_CONTROLLED：独立个人实践不绑定课程；本人目标/自学授权/任务创建固定条件快照，精确文本、附说明HTTPS外链、实际工具/AI/帮助/用时/来源声明，受控文件预约/流量/格式/实际长度与SHA-256核验、独立lease及显式恢复、20MiB单文件与100MiB合计边界贯通；源码仅保存不执行、不预览或主动抓取外链。CAS、同UUID幂等、明确拒绝保留输入/未知不自动重发、当前本人/CSRF与私有强制附件下载保护；账号清理/导出/恢复重放、课程到期本人原件保留及旧教材快照过滤接通。显式确认后形成不可改写原始成果、清单、快照和摘要，提交型仅写submitted；规则/导师型保留待判定，不造通过/失败/颁证。571测试/63文件（53本项、518前序回归），check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学/恢复/尝试七浏览器共11命令通过，7项新浏览器检查包含真实页面创建/保存/附件/三类提交与隔离。L2-F03包IN_PROGRESS，仅01 DONE、02/03 NOT_STARTED；13包DONE/1包IN_PROGRESS、40子任务DONE，下一L2-F03-02仅F。F03-02完整判定/导师队列及F03-03更新迁移/迟到反馈/线下同管线尚未实现；真实SSO/原生PG并发/多实例/对象不可变部署/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F03-01/attempt-01/review.md)。

SQL023为显式首次安装增量，fixture先检查已安装表，真实Web/Worker无自动DDL。独立个人尝试不强制课程授权，课程尝试固定本人goal/enrollment/task；20MiB单文件/100MiB总量，源码不执行。仅本项登记，F03-02/03及整包仍拒绝；下一L2-F03-02。操作与边界见[学习应用个人尝试说明](./apps/learn/docs/personal-attempts.md)。


## 当前：L2-F03-02最终判定与个人导师队列受控完成

L2-F03-02 DONE / PASS_F_CONTROLLED：三类最终判定绑定实际不可改写原件，有限确定规则与创建时固定条件；明确责任导师、逐提交个人队列、独立个人作品本人选择服务并同意送审。导师仅看当前分配的已提交原件和必要依据，主管仅元数据；公开/内部反馈分离，选定证据与实际理由、追加纠错、双修订CAS和同UUID幂等，未知不自动重发。公布连续工作日历/时区，两个工作日截止及站内唯一超时升级持久化；真实本机服务/数据库重启、新会话CSRF轮换及主管重新分配不重置期限。旧结果撤回及下游失效、角色停用/目标删除/擦除/恢复隔离与最小Web/Worker权限贯通。615测试/65文件（44本项、571前序回归），check/test/Web与Worker构建/原HTTP及八浏览器共12命令通过，新增8项浏览器检查。L2-F03包IN_PROGRESS，01/02 DONE、03 NOT_STARTED；13包DONE/1包IN_PROGRESS、41子任务DONE，下一L2-F03-03仅F。样例节假日与受控时钟不等于真实工作日等待或教学验收；原生PG并发/多实例/SSO/角色迁移/私有OSS不可变性/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [验收证据](./docs/execution/learn/L2-F03-02/attempt-01/review.md)。

SQL024为显式幂等增量并升级角色授权，真实Web/Worker不执行DDL；Worker仅受限推进站内超时升级。规则实际评价，人工结论绑定明确原件分配、选定证据和理由；独立作品须本人明确送审。公布日历两个工作日，重启/重分配不重置期限；公开与内部反馈分离。01/02已登记，03及完整F03仍拒绝；下一L2-F03-03。详见[判定、队列与时限契约](./apps/learn/docs/evidence-reviews.md)。


## L2-F03整包受控验收

L2-F03-03及完整L2-F03已完成本机受控验收。仅展示标题或图修订号变化保留冻结条件。实质变化暂停旧草稿提交。本人确认后按新条件创建关联草稿，原稿及附件保留。迟到反馈只关联原提交，另一模式成果只记录来源。有效课次由同一管线保存草稿、校验附件并确认提交。L2-F03包为DONE，累计14包和42个子任务DONE，下一项L2-F04-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](./docs/execution/learn/L2-F03-03/attempt-01/review.md)。

SQL025接在SQL024之后执行。迁移保留旧原件并创建新草稿。线下按当前课次权限进入共用提交管线。 [操作与边界](./apps/learn/docs/attempt-transitions.md)。


## L2-F04-01 资料问答入口与私有资料

L2-F04-01已完成本机受控验收。资料问答复用公共队列与本人历史，支持独立入口及 learn 课次或课程正文链接。课程资料在 learn 复核授权，tool 保存引用、长度和摘要。私有文本附件通过受限网关上传、下载、删除及事务回收。执行资料数量、单份及总大小、UTF-8 编码和上下文限制。F04 包为IN_PROGRESS，累计14包和43个子任务DONE。下一项L2-F04-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](./docs/execution/tool/L2-F04-01/attempt-01/review.md)。

SQL006 增加资料对象、附件和运行来源，按独立迁移流程应用。 [操作与权限边界](./apps/tool/docs/document-qa-intake.md)。


## L2-F04-02 资料问答执行与引用

L2-F04-02已完成本机受控验收。独立 Worker 按冻结配置执行，问答结果保存可核验的引用位置，区分有依据、资料不足与来源冲突。课程授权在派发、交付及核对引用时重新检查。取消后的迟到结果丢弃，结果不确定时保留保守账本占用并仅查询。F04 包为IN_PROGRESS，累计14包和44个子任务DONE。下一项L2-F04-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](./docs/execution/tool/L2-F04-02/attempt-01/review.md)。 [运行与引用协议](./apps/tool/docs/document-qa-execution.md)。


## L2-F04-03 共享账本与资料问答整包

L2-F04-03及L2-F04整包已完成本机受控验收。问答复用F09的成功额度、跨工具频率与并发、派发及费用账本。供应商明确临时未受理时最多重试一次，未知结果仅查询。可核验用量按冻结价格结算，其余保留预留。冻结20题及引用核验管线，真实60次输出移交L2-I02。累计15包和45个子任务DONE，下一项L2-F05-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](./docs/execution/tool/L2-F04-03/attempt-01/review.md)。 [题集和核验方法](./apps/tool/acceptance/document-qa-quality.md)。


## L2-F05-01 固定成果、导师证据与比较

L2-F05-01已完成本机受控验收。tool 权威保存原输出和人工修订，learn 本人确认后仅保存固定版本引用，正式提交将其纳入证据摘要。导师仅在当前分配下读取该提交的确切引用，tool 逐次复核，撤销和越版本拒绝。比较页显示首版、修订、来源、辅助条件和行差异，复测与迁移以冻结样本验证。L2-F05 包为IN_PROGRESS，累计15包和46个子任务DONE。下一项L2-F05-02（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](./docs/execution/tool/L2-F05-01/attempt-01/review.md)。 [使用与迁移](./apps/learn/docs/tool-evidence.md)。


## L2-F05-02 本人成果导出

L2-F05-02已完成本机受控验收。本人尝试可导出 ZIP，保留原创与公开给本人的反馈，课程到期仍可导出。当前依赖过滤课程材料、教师示例及不可拆分来源，已确认工具引用由 tool 重验。清单列出实际条目、大小和 SHA-256。L2-F05 包为IN_PROGRESS，累计15包和47个子任务DONE。下一项L2-F05-03（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](./docs/execution/tool/L2-F05-02/attempt-01/review.md)。 [导出与清单格式](./apps/learn/docs/owner-evidence-export.md)。


## L2-F05-03 成果撤销与生命周期整包

L2-F05-03及L2-F05整包已完成本机受控验收。撤权事件按单调修订送至两个域，恢复后的旧导师委托、固定成果和课程资料引用仍失效。受控时钟验证孤立上传7天、成果恢复窗30天和日志90天。tool 回收须核实后继引用、跨应用确认及供应商席位。累计16包和48个子任务DONE，下一项L2-F06-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](./docs/execution/tool/L2-F05-03/attempt-01/review.md)。 [回收与迁移](./apps/learn/docs/evidence-lifecycle.md)。
