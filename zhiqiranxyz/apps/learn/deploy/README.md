# 阶段runner与部署静态契约

F02-03建立learn Web的本地运行和验证基础，未构建镜像、未创建Flow/ACR/SAE配置，也没有连接真实云。Dockerfile只通过静态检查；Flow文件是关闭的、可审查的步骤契约，含显式未配置占位符，不是可以直接导入云效的原生流水线。F08继续变更范围/多单元镜像清单、真实Flow映射和兼容回滚，I01才实际接入。Worker/转换器的领域执行与镜像由F05/F08接续；本任务不伪造这些服务的部署入口。

## 命令与收集

在apps/learn内执行：

| 命令 | 当前行为 |
| --- | --- |
| `node scripts/verify.mjs F --task L1-F02` | 完整F02回归：部署静态检查→类型→Node/jsdom功能集→构建→本机HTTP；可选择F02-01/02/03但仍回归本包全部切片 |
| `node scripts/verify.mjs F --task L1-F03-02` | 候选预览/审核/原子发布F切片，含learn全F回归和www独立本地验证；不签发Gate，整包/03尚未登记 |
| `node scripts/verify.mjs I --task L1-I01 --admission <file>` | 显式real、干净候选、GF/前期发布等准入、配置与I目录断言；当前未注册真实I用例，非零退出 |
| `node scripts/verify.mjs P --task L1-P01 --admission <file>` | 显式real、GI和冻结镜像/配置/环境、P目录断言；当前未注册P用例，非零退出 |
| `node scripts/verify.mjs RELEASE --phase L1 --admission <file>` | GP和候选检查框架，尚无RELEASE检查集合，非零退出；不执行部署 |
| `node scripts/verify.mjs I --task L1-I01 --admission <file> --validate-only` | 仅构建前准入检查，仍要求实际注册的非空阶段集合；不作为I通过。I01此时可无新镜像digest，真正I执行时必须已固定镜像 |
| `node scripts/deployment-check.mjs` | 检查关闭的Flow契约、步骤/模式/镜像tag、Docker入口与上下文排除；输出PASS_STATIC_ONLY |
| `node scripts/run.mjs check/test/build/start/dev/test:smoke` | F模式白名单环境和出站拒绝；start/dev接入本地持久fixture，smoke临时创建并清理数据目录 |
| `node scripts/production.mjs` | 不经F启动器；显式real并校验配置后才导入SSR；无云探测或DDL |

package.json提供verify:f/i/p、release:check、check:deployment、start:production及test:e2e/bundle/db:local入口。内容/作业执行、真实db/storage、tools/coach及PRD业务脚本仍随相应功能任务登记，不使用空命令或静默跳过冒充已实现。

F同时收集src与tests，I/P目录及命名后缀明确排除。收集测试实际放置会在加载时失败的I/P模块，执行Vitest list确认它们没有加载，并确认src与tests用例被发现。runner核验JSON中的总数、成功数、required files及全部F源测试，空/失败/skip/todo/遗漏均失败。I只允许tests/integration，P只允许tests/performance，阶段文件必须在scripts/stage-policy.mjs登记；目前空注册表示未实现，不能通过。未来套件可显式设置timeoutMs，不从默认test调用性能。

每次执行在`.artifacts/verify/<task>/<attempt>/`记录代码SHA/dirty、模式、Node、锁/源/集合摘要、断言ID、命令/退出码、测试JSON和日志，失败保留FAIL。sourceDigest覆盖src/tests/scripts/db/deploy的实际文件，排除Markdown和生成路由排序；文档和构建产物另在执行回执记录指纹。F结果是PASS_F_CONTROLLED，gateResult仍NOT_RUN，不自动推进实施计划或签发Gate。

## 准入JSON与模式

I/P/RELEASE的本地准入文件version=1，包含task、stage、candidateSha、environmentDigest、configDigest、releaseScope、imageDigest及receipts。每个前置回执项记录result、sha、evidence相对文件路径、evidenceDigest（文件SHA-256）；CLI实际读取该JSON证据，核验id/result/sha及摘要。Gate必须PASS，工作包须DONE；不接受仅内嵌PASS字符串、缺文件或陈旧候选。

GF冻结源码，不要求F拥有真实环境/镜像。I01的validate-only可用于镜像构建前检查；实际I必须有sha256镜像digest。I02的I01、P的GI/P01及RELEASE的GP须与当前候选/环境/镜像/配置一致；L2/L3还核对前期RELEASE的真实SHA已被当前候选包含。准入JSON只承载已审阅证据，创建文件本身不构成用户授权或阶段批准。当前所有Gate均NOT_RUN，没有可用于真实执行的准入文件。

生产入口拒绝缺失模式、fixture、本地fixture目录/标记、NODE_OPTIONS、DIRECT_DATABASE_URL、非HTTPS Origin、不足的CSRF密钥和不完整RDS/TLS配置；Web使用独立运行角色。验证本身不读取CA内容、不连接数据库/SSO。数据库角色是否非owner/非超级用户、实际TLS/网络及SAE身份由I验证，不能仅凭用户名通过配置检查推断。

Docker使用Node22构建/运行、根锁及非root用户，只复制Nitro产物和生产入口；真实环境文件、私钥、受限教材、构建/测试目录不进入上下文或运行层。当前基础镜像标签尚未冻结digest，实际Node22/镜像构建与扫描、Flow原生配置及候选digest/目标验证留F08/I01，不以静态文字检查证明镜像可部署。新增GitHub workflow只执行fixture checks，无发布身份/动作；未推送，因此远端CI尚未运行。

F03精确集合01/02/03及整包均已登记，整包并集包含三项全部适用断言。02包含独立审核、固定产物、nonce、原子发布与角色/HTTP验证，受影响www作为独立消费者回归；sourceDigest现包含content、core课程契约和www源码/脚本，并记录各配置摘要。F结果不创建正式课程准入或外部部署回执。

F03整包完成本地编排/依赖/当前内容与师生SSR，真实教学、服务、转换器/媒体和I/P/RELEASE仍未运行，不以包级PASS签发G-F；F04-01现已另有143测试/22组本地HTTP证据，下一项F04-02；仅新增空库006独立SQL及具名权限，未运行真实SQL、镜像、Flow或部署。


F04-02受控证据：learn166/www21测试、双构建、25组learn HTTP/公开SSR通过；新增007及001/004/005/006空库定义配套变更，真实初始化须完整顺序和独立权限身份，不能仅补007而沿用旧函数。旧fixture目录不自动升级，兼容性拒绝后保留数据并换新目录。真实现有数据前向SQL、镜像/CI/Flow/SAE/云凭据与实际发布仍NOT_RUN。下一项F04-03，整包及Gate未验收。


F04整包受控完成：178个learn/21个www测试、双构建及28组learn HTTP/公开SSR，补记只保事实。新增008由独立身份初始化，real Web/Push不DDL；无镜像、Flow、云角色、真实数据库或外部发布新通过结论。下一项F05-01，所有Gate NOT_RUN，实际文件/离线包/教学不在本次通过范围。


F05-01受控完成：195测试、构建、31组本地HTTP，实际macOS Poppler/LibreOffice转换图片，所有Gate NOT_RUN，下一项F05-02。当前原生转换器是本机F实现，未打包或部署到SAE；real默认受信源/登记端口未配置时拒绝，无fixture/无沙箱回退。生产worker、无DB/OSS凭据的转换子进程、云元数据封锁、硬RSS/进程数隔离和实际限额留F05-03/I/P。空库需完整001—009→permissions，真实已有数据另备前向SQL/独立角色，不能重跑清库或Web自动DDL。本轮未连接真实服务、构建镜像、执行Flow/远端CI、推送或外部发布。


F05-02受控完成：214测试、Web/独立ZIP Worker构建、34组本地HTTP，实际私有ZIP及重启/取消重检；全部Gate NOT_RUN，下一项F05-03。build额外产出.output/package-worker（依赖已打包、chunk为.mjs）；镜像按现有COPY .output携带，并新增production-worker.mjs。独立Worker应用入口为`node scripts/production-worker.mjs`，先经同一生产配置拒绝fixture，再运行常驻领取；Web real只入队，不在页面请求中打包。Web/Worker的DATABASE_URL分别对应具名Web/Worker角色，分别配置OIDC Role/Provider/TokenFile及私有Bucket/region/endpoint、rootPrefix=learn/；不自动DDL，不使用初始化身份。010/permissions由独立管理步骤执行；真实已有数据前向SQL/角色与云环境验收留I。

已在无node_modules的独立临时目录验证Worker产物能够启动到明确fixture拒绝，生产启动器错误模式也拒绝；无real启动、镜像构建、Flow、远端CI或SAE部署。真实私有传输/STS刷新/取消/并发、Node22干净安装、资源/恢复在I/P；失败/取消的不可交付私有孤儿由03/F08回收。F05-01本机预览转换器的生产容器/硬RSS/进程及元数据隔离仍未验，不能借ZIP Worker打包通过宣称隔离完成。


F05整包受控完成：230测试、Web及ZIP/preview/collector独立入口构建、36组HTTP，实际4页PNG/ZIP/本地物理回收/隔离限额通过；下一项F06-01，Gate全NOT_RUN。新增production-preview-worker.mjs与production-collector.mjs，三个入口共用已打包.output/package-worker且各有模式校验；collector还要求LEARN_COLLECTOR_ENABLED=true。各应用分别配置learn_worker_runtime/learn_conversion_runtime/learn_collector_runtime及不同最小对象身份，Web仅具名业务函数；转换容器内不挂DB/OSS配置或Docker socket。独立复制产物已验证三个入口拒绝fixture，未real启动或部署。

Linux执行要求固定本地LEARN_CONVERTER_IMAGE_DIGEST、非root UID、受控本地OCI端，执行命令包含pull=never/network=none/read-only/cap-drop/no-new-privileges/memory/swap/pids/ulimit及任务目录挂载，结束强制清理。Converter.Dockerfile仅解析器/字体，构建时须提供审核的CONVERTER_BASE并记录产物摘要。本机无容器运行时，镜像、OCI隔离、SAE兼容执行端及宿主权限边界全NOT_RUN；Web/Worker现有镜像不因此自动具备执行条件。I须在既定SAE架构内验证兼容适配；条件不满足保持阻断，不放宽隔离、不自行引入新云服务。

001—011及permissions独立身份初始化，已有数据前向SQL/独立角色/RDS多连接与恢复另验；真实OSS删除/STS刷新/元数据策略、回收保留和定时运维、Node22/镜像/Flow/远端CI在I/F08，性能/恢复/教学在P，对外发布留RELEASE。本轮零真实云、无镜像构建/推送/部署。


F06-01受控完成：[证据](../../../docs/execution/learn/L1-F06-01/attempt-01/review.md)，246测试、38组HTTP/Chromium、www21测试及双应用构建。仅01 DONE/F06 IN_PROGRESS，下一项02，Gate均NOT_RUN。新增固定projection及只读012，同步001/003/004/005；已有真实库须独立前向兼容/角色验收，Web不DDL。浏览器仅本机已装运行时，工具route.fulfill，零真实出站；无镜像/real启动/Flow/推送/部署或外部发布。


F06-02受控完成：[证据](../../../docs/execution/learn/L1-F06-02/attempt-01/review.md)，255测试/构建/40组本地HTTP及真实中文产物通过；下一项03，Gate全NOT_RUN。build增加.output/package-worker/document.mjs，production-document-generator.mjs先拒fixture，明确请求文件，无自动生成/审批/DDL。Web/Worker Docker定义携带生成launcher与render-course-document.py，Converter镜像定义增加Python/ReportLab/Python-docx及可嵌入TrueType文泉驿字体；没有构建/拉取镜像、执行real或部署。

受信生成应用使用独立learn_document_runtime和最小私有对象身份，不能兼用Web、审批或数据库初始化身份。Linux仍须既定SAE架构下受控隔离端，未知镜像/无沙箱不回退；实际容器/字体/SAE兼容、RDS前向SQL/竞争、云传输/身份及Node22/CI仍NOT_RUN。本轮未连接真实云、推送或发布。

F06-03及整包受控完成：[证据](../../../docs/execution/learn/L1-F06-03/attempt-01/review.md)。262测试、42组本地HTTP/浏览器、www21测试及构建通过；本机macOS原生网络deny与Chromium离线实际打开4包8页。没有执行real入口、构建/拉取镜像或部署；Linux转换/字体、SAE及真实服务仍交I，设备/真实教学和性能交P。9个Gate均NOT_RUN，下一项F07-01。

F07-01受控完成：[证据](../../../docs/execution/learn/L1-F07-01/attempt-01/review.md)。新增sources独立构建入口供本地受信导入工具，生产Web不自动导入源；Docker上下文显式排除`**/content/private`，本地原稿不进入镜像或静态客户端。014仍为空库初始化，生产须I显式准备前向SQL/角色。271测试、44组HTTP/浏览器、www21测试与构建通过，未构建/拉取镜像、调用real入口、连接云或部署。01 DONE，F07 IN_PROGRESS，下一项02；9Gate全NOT_RUN。

F07-02增加独立 `edition` 构建入口、本地 Word 构建及显式 fixture 编排脚本；私有稿件继续排除于Docker上下文。原件从本地固定SHA键读取，real不提供fixture对象回退，015默认不准入本地受控课程。`setup-sample-edition.mjs`只在专用本地库设置合成账号和本地试用，重复运行拒绝覆盖。没有调用real入口、构建/拉取镜像、运行Flow、连接云、推送或部署。[02证据](../../../docs/execution/learn/L1-F07-02/attempt-01/review.md)不替代素材发布权、Linux/SAE验证或真实师生教学，全部Gate仍NOT_RUN。

F07-03新增 `publication` 与 `teaching` 本地构建入口，显式构建27份真实PDF/冻结P清单/初始化独立受控fixture。私有95页稿及PDF继续排除镜像和静态路径，不提供生产自动导入或云对象回退。实际校验运行于本机断网转换子进程及localhost，不运行Flow、构建镜像、连接云、推送或部署。27件PDF、41用途审批/143转换页及10角色ZIP为本地F证据，真实工具与目标设备保持P待验；[03证据](../../../docs/execution/learn/L1-F07-03/attempt-01/review.md)不替代Linux/SAE/RDS/OSS、性能或正式发布授权。

F08-01增加operations/recovery独立构建入口及运营/本人数据页面；没有启动真实身份消费者、日常云维护、镜像、Flow或发布。真实部署需分别绑定Web、身份消费者、恢复/维护和对象删除身份；归档必须在业务快照之外持久保存并核验多实例原子性，不能把SAE临时盘当独立日志。`createRealDatabase(mode,securityArchive)`未绑定时安全变更回滚，不从环境猜测归档位置或使用fixture。备份/对象端口一致性与隔离安装须I验证，真实每日执行与RPO/RTO须P；[01证据](../../../docs/execution/learn/L1-F08-01/attempt-01/review.md)仅本地F，下一项02，全部Gate NOT_RUN。

## 2026-10-30 L1-F08-02交付策略受控验收

L1-F08-02已完成本地逐单元Git范围分析、多提交及首次/缺基准全量检查、全运行组合产物清单/证据、阶段门禁、tag/digest及陈旧候选拒绝、持久单环境CAS和兼容回滚策略。325测试/43文件、58组HTTP/浏览器、www21及构建通过；F08仍IN_PROGRESS、01/02 DONE，下一项L1-F08-03。Flow关闭，镜像构建/真实云/发布/多实例和9个Gate仍NOT_RUN。 [本轮证据](../../../docs/execution/learn/L1-F08-02/attempt-01/review.md)。本地文件证据和锁仅验证判定逻辑，不是已签认Gate、镜像或SAE分布式协调。原素材、教材、授权与历史回执保持不变。

新的[交付手册](./delivery-runbook.md)详列输入/清单/配置、信任边界、UNKNOWN保留和兼容回滚。NODE_BASE须由I显式提供审核的不可变Node22镜像；没有默认浮动标签或真实基础镜像摘要。

## 2026-10-30 L1-F08-03及整包受控冻结

L1-F08-03及F08整包完成受控收口：335测试/44文件、58组HTTP/浏览器、www21及构建；当轮verificationId、9项RV切片、6条组合旅程、41项NOT_RUN义务与不可变源码输入冻结。L1-F01—F08八包/24子任务DONE；全部9Gate及课程G0—G4仍NOT_RUN，下一可执行L1-G-F审查；不自动准入I或L2工具。 [本轮证据](../../../docs/execution/learn/L1-F08-03/attempt-01/review.md)。源码提交与证据提交分开标识，不将旧回执重绑新HEAD；并行认证规划不混入本任务提交。

## 2026-10-30 L1-G-F审查：FAIL / BLOCKED

L1-G-F审查完成，结论FAIL / BLOCKED：GF-001正式数据库入口未注入安全归档，本人删除/注销在本地real事务策略下回滚；GF-002维护/备份恢复缺正式组装入口及协议驱动；GF-003原94条L1 F原子定义尚无逐条适用性/当轮证据封存。F08包及01/03改为FIX_REQUIRED，02和F01—F07原受控结果保留；当前22子任务DONE、2项FIX_REQUIRED，下一可执行L1-F08-01修复，再重做03冻结/复审。原335测试/58组HTTP/www21与候选617输入哈希复验通过，仅原受控范围；不将其改为完整F验收。其余8个Gate、真实云/性能/教学/发布保持NOT_RUN，I与L2工具不准入。 [本轮审查](../../../docs/execution/learn/L1-G-F/attempt-01/report.md)。旧冻结文件与运行回执字节保留，候选作为G-F输入被拒绝；本次仅审查和修订状态，不实施修复或外部发布。

## 2026-10-30 L1-F08-01修复及当前状态

GF-001/002已在F实现及本地受控范围关闭：正式runtime注入独立共享归档，新增独立维护/备份/隔离恢复配置、PostgreSQL协议驱动及管理CLI。350测试/45文件、58组HTTP/浏览器、www21和构建通过；真实PostgreSQL客户端使用替代传输，RDS/OSS/OIDC、共享卷/多实例、真实调度/镜像及RPO/RTO均NOT_RUN。L1-F08-01恢复DONE，F08-03及F08包仍FIX_REQUIRED；GF-003未关闭，L1-G-F保留FAIL/BLOCKED，下一项L1-F08-03修复后重新冻结/复审，不准入I或L2。旧回执和旧候选字节保留，仅原范围。 [本轮证据](../../../docs/execution/learn/L1-F08-01/attempt-02/review.md)。

## 2026-10-30 L1-F08-03修复及当前状态

L1-F08-03修复及整包受控验收完成：原94条L1 F定义全部保留，92条含本期适用检查点、2条个人统计定义明确移交L2；209条具名用例分支映射绑定同轮报告/源码/实现摘要，另保留个人尝试及媒体/字幕后续切片。358测试/47文件、58组HTTP/浏览器、www21及构建通过；重跑整包后冻结新候选，49项NOT_RUN义务保留原41项并补4项跨期F、4项真实恢复/负载义务。GF-001/002及GF-003已在本地F范围关闭，F08及01/02/03 DONE；下一可执行L1-G-F重新审查。原G-F FAIL/BLOCKED回执保留，新候选Gate NOT_RUN/NOT_ASSESSED，不能直接进入I或L2。真实云、原生PG客户端、共享卷/多实例、性能/教学/镜像及发布均NOT_RUN。 [本轮证据](../../../docs/execution/learn/L1-F08-03/attempt-02/review.md)。

## 2026-10-31 L1-G-F复审及当前状态

L1-G-F重新审查PASS / READY，仅针对源码039cd7331af6616e2c1eb9e3745164743489be14及候选08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b。GF-001/002/003已在本地F审查范围关闭；630项输入、8包24子任务、原94定义逐项核对：90条全适用、2条部分适用、2条整体后期，92条含本期适用检查点通过，不宣称94条完整业务全PASS。封存358测试/47文件、58组HTTP/www21及构建复验通过，本轮另复跑33专项通过，未重复整套或重绑回执。49项未验义务全部NOT_RUN，原41项及14项真实教学定义逐项保持。旧FAIL/BLOCKED及新候选内部NOT_RUN占位不改，正式新Gate单独绑定精确源码/候选；其余8Gate、课程Gate、真实云/原生PG/镜像/多实例/性能/教学/发布仍NOT_RUN。下一可执行L2-F09-01（F，本地工具公共框架），本轮不实施；I仅满足G-F前置，真实环境准入、账号/资源及外部动作仍须另行授权。 [本轮审查](../../../docs/execution/learn/L1-G-F/attempt-02/report.md)。
