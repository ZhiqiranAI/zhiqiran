# @zhiqiranxyz/learn

2026-11-15 范围调整见[平台 PRD](../../docs/ZhiqiranXYZ平台PRD.md)与[现行实施计划](../../docs/ZhiqiranXYZ学习应用开发实施计划.md#online-scope)。当前入口提供线上自学与获准独立原件下载。本地验证运行 `node scripts/run.mjs check`、`test`、`build` 和 `test:smoke`。以下命令和回执保留原执行范围，线下任务需从原候选复核。

L1-F02整包交付TanStack Start / React / Nitro学习入口、公共持久层和阶段runner。SSR与同源工作台API读取本人有效授权/个人目标数量；L1-F03整包已补课程工作稿、审核发布、编排/共享引用、必需依赖与派生失效、当前师生SSR；F04-01已补班级/职责/邀请管理；F04-02已补课次和初始/手动环节发放；F04整包现已完成受控课堂流程/线下事实补记；实际文件/媒体和正式教材待F05—F08。

在本目录执行：

```sh
node scripts/run.mjs check
node scripts/run.mjs test
node scripts/run.mjs build
node scripts/run.mjs test:smoke
node scripts/run.mjs dev
node scripts/verify.mjs F --task L1-F02
node scripts/verify.mjs F --task L1-F03-01
node scripts/verify.mjs F --task L1-F03-02
node scripts/verify.mjs F --task L1-F03
node scripts/verify.mjs F --task L1-F04-01
node scripts/verify.mjs F --task L1-F04-02
node scripts/verify.mjs F --task L1-F04
```

dev/start绑定127.0.0.1:3020，smoke临时启动/关闭服务并清理数据库。F启动器白名单继承环境、剔除真实云/认证凭据，预载远端TCP/fetch、DNS与UDP拒绝，localhost固定为回环地址；本机IPC保留给工具链。Vite/Vitest关闭.env读取，Nitro以dotenv:false创建。此为受控进程保护，不冒充真实容器网络/转换器隔离验收。

F02-03的fixture-bootstrap仅由F启动器为dev/start/smoke加载，延迟创建本地PGlite及合成账号/目标。开发数据在.artifacts/development-db，可显式设置LEARN_FIXTURE_DIRECTORY；smoke使用独立临时目录。认证fixture会话仍在内存，重启须重新登录，业务SQL状态独立保留。PGlite仍为devDependency，bootstrap/seed不进入生产镜像；build/test不启动开发数据目录。

路由：/公开入口、/workspace受保护SSR；/api/health健康、/api/auth/session当前身份、/api/workspace本人工作入口、POST /api/auth/logout同源且会话绑定CSRF。/auth/frontchannel-logout广播界面失效并重新查询中央状态，广播不撤销中央会话。工作台共用统一认证、身份事务和learn_workspace_summary，返回本人有效自学/班级授权与未删除个人目标数量，不暴露正文、对象键、其他用户或岗位权。数据库失败返回503，不回退内存空结果。

real认证适配器固定HTTPS Origin和中央会话/注销路径，每请求复验，不缓存正向身份、不把全局角色转换为业务授权。生产以start:production进入，显式real及完整认证/RDS/TLS配置后才导入SSR，拒绝fixture、本地标记/目录、NODE_OPTIONS和DIRECT_DATABASE_URL；不在导入/启动时执行真实DDL或云探测。当前没有真实生产部署回执。

公共服务工厂位于src/server/services.server.ts，身份事务采用REPEATABLE READ与局部actor/surface。learner/teacher/management入口固定；reviewer/operator与未实现的toolRunId跨域事实默认拒绝。个人目标/文件无需班级，对象键只用于内部取流。SQL与权限步骤见[db/README](./db/README.md)。

对象端口复用共享OSS私有流/哈希/刷新逻辑，显式桥接SAE OIDC角色提供者；共享钩子名ecs_ram_role已被覆盖，不假定存在ECS元数据。fixture必须注入凭据/客户端，无默认链或env/static回退；实际SAE令牌挂载、RAM/STS、ACL和网络留I验证。持久作业已有幂等、限3次领取、租约/代数、限定输入、取消/撤权/来源重检和产物依赖原子提交；常驻执行、转换器和领域HTTP入口由F03—F06/F08接续。

阶段runner、测试收集、生产配置及关闭的Flow契约见[deploy/README](./deploy/README.md)。当前F注册L1-F02及其01—03选择、精确L1-F03-01/02/03及整包选择；其余未实现任务明确拒绝；I/P/RELEASE具备执行框架，尚未注册真实业务集合，明确非零退出。receipt不自动签发Gate。

本地测试使用PGlite0.3.14实际执行SQL、回滚与文件目录重开，不证明RDS多连接、连接池、生产角色、云网络或性能。依赖与根锁未新增/升级，本轮Node24.12.0；完整干净安装、目标Node22、Docker构建、远端CI和真实I/P/发布仍未验收。


F03-01入口：获独立`learn_course_creators`或逐科目`learn_course_editors`有效职责者在工作台看到`/manage/courses`，可上传/编辑课程JSON并保存工作稿，随后查看稳定ID、分类及清理后的正文。普通本地fixture账号默认没有创建/编辑职责；HTTP用例在独立本地数据库显式登记合成职责后验证管理入口，中央账号isAdmin标记本身无效。职责由独立管理身份配置，不由Web授权自己。新增课程不改路由、模板或页面代码；配置示例见[第一样课](./content/fixtures/sample-inquiry.json)及[第二样课](./content/fixtures/sample-planning.json)。原编号与ID分开，改标题和顺序不改ID。

API：GET `/api/manage/courses`列本人职责内工作稿；POST同路径接收`{course,expectedDigest}`且校验Origin/会话CSRF（X-CSRF-Token），新稿expectedDigest=null，已有稿使用GET的draftDigest，冲突409且不覆盖。GET `/api/manage/courses/:subjectId`只供管理预览；GET `/api/learner/courses/:subjectId?context=<JSON>`与`/api/teacher/courses/:subjectId`固定角色并逐块鉴权，learner的context复用AccessService的授权/班级/课次结构；当前正式数据由后续发布任务写入，01切片未提供发布入口，02当前实现见下。角色请求参数不升权，响应private/no-store。管理页恢复/登出重验时清空编辑区，重验完成后须重新读取工作稿，不在浏览器存储正文。

母稿采用安全文本Markdown子集，支持标题/段落/围栏代码；原始HTML/MDX标签拒绝，所有代码与链接语法仅作为文本。当前不支持完整GFM表格、图像嵌入及媒体播放；视频/字幕仅逻辑资源ID。讲义和内部答案不能用学员分类导入，受限ID删除再导入也不能降级；导入操作仅保存工作稿、不改当前课程、不批准资源、不自动推进教学状态。真实母稿转换/角色复核在F06/F07及后续I/P执行。

www公开`/courses`及`/previews/:publicItemId`单独读取www自身公开清单，不导入learn配置。只有独立、明确标为公开的合成说明用于本地演示；所有课程显示筹备，合成材料不当正式教材。www默认fixture构建不读.env，`node ../www/scripts/verify-local.mjs`白名单环境与出站拒绝；F03-01 runner已包含它的类型/测试/构建/HTTP与产物检查。受控验收详见[回执](../../docs/execution/learn/L1-F03-01/attempt-01/review.md)。


F03-02在同一工作稿页提供审核与发布：先把编辑状态保存为review_ready，填写发布配置（已登记offline_cohort开课ID、trial受众与截止、固定产物使用条件），再准备固定候选。管理职责者分别取回同一候选的管理/师生视角；内容、安全、教学、产物审核及发布由独立逐科目职责控制，编辑不能自行审批。预览取回记录绑定账号/候选摘要，审核须有管理候选取回及证据引用；它不证明人工完成教学或文件审阅。语义/实际原件预览由内容复核及F05/F06接续。

GET/POST `/api/manage/courses/:subjectId/publication`分别读取上下文/执行严格命令；POST同源CSRF。prepare固定工作稿摘要、currentDigest、单调代数、字节/条件及nonce；review、artifact-review引用同一候选digest和独立产物fingerprint；publish还带publishNonce、expectedDraftDigest/CurrentDigest、expectedReviewRevision。冲突409、无职责403、无会话401。GET附candidateId/candidateDigest/view=management|learner|teacher取得固定管理预览；该接口仍是management入口，不能借view转换身份或教学下载权。

候选文件必须已在私有对象/资源登记中ready，输入与派生输出各自审批，发布原子激活准备时的同一nonce；可选未批准文件保持不能下载。title/排序及不变条件复用当前合法批准；撤销、文件/条件/源依赖变化与A→B→A使旧准备失效，旧批准不会自动复活。晚期事务失败整包回滚；提交后通知outbox未处理不影响按当前SQL鉴权。HTTP响应丢失可能发生在提交后，界面只报告结果未知并要求重读状态。

trial受众须预先具备有效权益/教师职责及独立内部测试登记，不新增真实学员或公开受众；formal要求authored、教学审核及独立DB管理身份登记的同candidateDigest/nonce/releaseScope教学、功能、容量、试点确认。Web无此登记权限，本轮只用合成本地记录验证formal拒绝与正确匹配分支，未正式启用教材、生成Gate或外部发布。SQL部署顺序001→002→003→004→permissions仅适用已确认空库，真实启动不执行DDL。详见[F03-02回执](../../docs/execution/learn/L1-F03-02/attempt-01/review.md)。


F03-03增加章节编排面板：添加/组合已有课节或分组、改名/编号、同级排序、换分组、隐藏恢复、移除目录引用，均通过POST `/api/manage/courses/:subjectId/arrangement`的expectedDigest/CSRF保存工作稿。课节母稿与稳定块ID保留，引用变动不复制正文或回收字节；仍可从JSON导入新课节。未保存JSON时禁用编排操作，避免覆盖；空目录可留工作稿但拒绝发布。

必需依赖表单记录requirements.lessons/assets，准备时JS与SQL检查缺失/隐藏/循环及必需输入的合法可见下载绑定和批准。未完成的隐藏媒体只留筹备母稿，不阻断无关可见内容；恢复显示须满足媒体完整性。运行时输入撤销/到期或依赖不可用会阻断课节并停止正文直连接口，不回发旧文件或提供空输入替代。

当前课程页为`/learn/courses/:subjectId?context=<JSON>`与固定教师`/teach/courses/:subjectId`，同源API沿用/api/learner或teacher/courses。班级context包含kind=cohort、本人enrollmentId/classId/teachingSessionId，最终由SQL重新核验。SSR/DTO仅读同一当前快照与可用性，private/no-store；stable节点/块锚点不随改名/排序改变。旧节点请求nodeId不存在则404，历史参数version/candidateId/digest/asOf/rollback拒绝；API If-Match过期409/CONTENT_CHANGED并引导重读，无历史目录或内容回退操作。两班/获准结课同一内容更新，归档不延权。

005在原AccessService后检查派生来源/使用条件和传递图：旧PDF/含它的ZIP即使自身字节没变也会因源变更停止交付；hidden/未发放/教师源不能借合法外壳泄漏。源A→B→A不复活失效标记，只有受信管理/未来作业端显式新generation及独立新批准才能恢复；Web无登记代数、写依赖或调用base授权函数权限。固定PDF/ZIP只是协议夹具，不是实际转换器输出，清单须由可信生产者完整登记；F05/F06接真实生成、原件预览与文件/媒体交付。整包F03回执见[03及整包复核](../../docs/execution/learn/L1-F03-03/attempt-01/review.md)，全部Gate仍NOT_RUN，下一项已推进为F04-02，01证据见下。


F04-01：`/manage/classes`管理班级、成员邀请、授课教师、课程职责、结课与期限；`/workspace/classes`与`/workspace/teaching`列本人有效学习/授课班级。先由独立DB管理身份为已有账号配置learn_people_admins本科目及期限；中央isAdmin或编辑/教师不自动获得管理权。初次新增账号通过收件userId绑定邀请、由已核实SSO身份确认，不注册中央账号、不发送邮件。

邀请链接仅创建时展示一次，持久层存摘要；复制后自行交付，过期/撤销不可用。重复接受幂等且不恢复撤销权益。所有修改携带expectedRevision；409时刷新确认，503为可重试数据库错误，请先重新查询再判断是否重试。成员/教师期限不能超过班级或相应教师职责期限；归档默认不续权，自学不加入班级。管理/邀请/师生班级SSR均无缓存，恢复页面重验身份。确认空库独立初始化新增006，permissions只授具名函数；生产启动和Flow不自动建表。

精确F集合仅登记L1-F04-01，143测试/22组本地HTTP已通过。整个L1-F04和02/03尚未实现，runner拒绝提前签发。www未引用新增people子路径，本轮未重跑www。见[验收与风险](../../docs/execution/learn/L1-F04-01/attempt-01/review.md)，下一项L1-F04-02，全部Gate NOT_RUN。


F04-02：授课班级链接到`/teach/classes/:classId`，管理独立课次、确认当前初始清单、发放/停止明确环节。每次操作显示班级、课次与材料，带revision/策略指纹和单次requestId；409后刷新重新确认，暂时失败可用同一请求明确重试。课次时间和翻页不自动开放，重新创建课次不继承手动状态。课程块及文件计划的stageKey把同环节正文和附件关联，改变该条件须重新审核/发布并重新确认发放。

学员本人班级列表展示已开放课次，`/learn/classes/:classId/sessions/:sessionId?enrollmentId=...`仅返回当前获准材料；附件为已过滤元数据，实际文件入口留F05/F06。正文/附件逐绑定重验，相同文件其他用途、其他环节或下载批准不能替代本次发放。被退役的发放不会因旧条件/文件/节点恢复而复活；新常规内容和未改变权限条件的措辞修订沿用当前开放规则，新增手动材料仍关闭。

初始化须当前空库完整001—007→permissions。旧fixture数据目录缺当前字段/函数时会抛FIXTURE_SCHEMA_OUTDATED并保留数据，选择新的LEARN_FIXTURE_DIRECTORY继续本地开发；不直接清库或重跑旧DDL。真实现有数据须另备前向兼容SQL。精确F04-02回执为learn166/www21测试、双构建、25组learn HTTP与公开SSR通过，见[02验收](../../docs/execution/learn/L1-F04-02/attempt-01/review.md)；F04包IN_PROGRESS，03及包级复核未完成，全部Gate NOT_RUN。


F04-03/整包：教师课次页新增线下发放补记，记录真实发生时间、数据库补记时间、资料编号和过程说明；只保存自述事实，不产生线上开放、发放或下载许可。当前清单外可填写原清单编号，服务端仅接受本科目/班级课节的学员资料逻辑绑定；未知、跨班课次、讲义或未来时间拒绝。关闭的课次仍可补记，过期/撤销的授课权限不能写入。补记与有效操作分开，学员接口不会返回教师自述记录。

学员“刷新当前材料”沿用原登录会话，等待/失败时隐藏旧数据；教师403也清除旧补记。挂载和翻页没有发放副作用。完整01/02/03并集使用`node scripts/verify.mjs F --task L1-F04`，learn178/www21测试、双构建、28组learn HTTP与公开SSR通过，见[03及包级证据](../../docs/execution/learn/L1-F04-03/attempt-01/review.md)。F04 DONE，下一项F05-01，Gate均NOT_RUN。

当前空库独立顺序为001—008→permissions，fixture在已有兼容007上追加008，不清原数据；real启动不执行SQL。实际私有文件、预览、Range、ZIP/转换及离线备用包尚待F05/F06，材料元数据通过不代表字节交付或真实断网教学通过。


## L1-F05-01 当前文件审批和真实本地审阅

管理入口`/manage/courses/$subjectId/file-reviews`只供本科目artifact_review职责；普通teacher/editor/preview/isAdmin无此权。当前PDF/DOCX的download/original_file用途、受众、条件摘要、文件SHA和单调代数组成固定审批指纹。准备→真实转换全部页→同一人逐页取回/加载→明确确认并写说明→批准；决定人/时间留存。页面仅img受控PNG，无原件预览/回退地址。审批与课堂发放独立；revoke/reject、源/条件/路径/角色撤销使旧预览失效，重放旧命令不重新授权。

仓库根运行`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F05-01`；195测试、构建、31组本地HTTP通过，[完整证据](../../docs/execution/learn/L1-F05-01/attempt-01/review.md)。www未消费新core子路径，未重跑；F05包和02/03 runner拒绝提前通过。01 DONE，F05 IN_PROGRESS，下一项F05-02，所有Gate NOT_RUN。

本机转换要求macOS sandbox-exec、`~/.cache/codex-runtimes/codex-primary-runtime/dependencies`下Python/Poppler/LibreOffice和系统Heiti TC字体，无需安装或云凭据；工具缺失/沙箱不可用即失败。PDF直接Poppler，DOCX经LibreOffice PDF再栅格；5MiB输入/12页/8MiB PNG、每命令25秒，CPU/文件/FD限制。环境清理并拒绝网络、限制私有文件内容/任务目录写入；尚无硬RSS/进程数容器限制，不能当生产隔离验收。测试使用固定manifest的合成源文件，重建命令`<bundled-python> scripts/generate-review-fixtures.py pdf`及`... docx`会更新对象SHA，需重新登记fixture并完整验收。四张真实输出已逐页视检。real默认受信输入/登记端口未配置，明确503，不连接云或退回fixture；生产worker/元数据隔离留F05-03/I。

空库完整001—009→permissions由独立管理身份执行；旧fixture鉴权函数不匹配时拒绝启动、保留数据并另选新目录，不能仅补009沿用旧001/005。真实已用数据库另备前向SQL，不清库。F03旧固定产物审批不是实际图片审阅证据，真实准入前须盘点/重批。


## L1-F05-02 单文件与ZIP

师生课程阅读页及学员课次材料页展示当前获准文件、创建ZIP/手动刷新/取消/下载入口，挂载不创建任务。原件路由`/api/learner|teacher/assets/:assetId/download`必须带bindingId及学员context（教师为{}），每次HEAD/GET/Range先中央SSO和AccessService；附件/no-store、不302/304绕过。HEAD不取正文/忽略Range；GET只支持单Range，非法/多Range416，If-Range失配取当前全文。取消请求或响应流关闭会上游取消。

`/api/learner|teacher/packages` POST严格requestId/inputs/context/delegateSeconds并校验CSRF；GET `/:id`状态、DELETE取消、GET/HEAD `/:id/download`取已完成包。任务限16原件/64MiB，同科目确切binding、当前全部批准；租约/代次/最多3次尝试及最长900秒委托（不超原会话期限），无Cookie。Worker每文件/流块/提交重检，ZIP真实流式STORE/CRC+manifest，独立zipfile已打开校验。旧包每次重检全部源，取消/撤权后恢复旧事实不复活；学员课次变化不取消独立教师备课。

仓库根`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F05-02`：214测试、Web/独立Worker构建、34组回环HTTP/私有ZIP服务重启通过，[证据](../../docs/execution/learn/L1-F05-02/attempt-01/review.md)。F05-01/02 DONE，F05 IN_PROGRESS，下一项03，Gate全NOT_RUN；www未消费新增独立契约，未重跑。

本地对象只读固定file-review manifest和自己生成的受限包目录，fixture异步驱动同一Worker；real只入队，另由`node scripts/production-worker.mjs`（已打包.output/package-worker）常驻处理。生产Web/Worker分别注入最小SQL身份及显式OIDC角色；`LEARN_OSS_BUCKET/REGION/ENDPOINT/ROOT_PREFIX=learn/`、`LEARN_OSS_ROLE_ARN/OIDC_PROVIDER_ARN/OIDC_TOKEN_FILE`和可选`LEARN_WORKER_ID`，无默认凭据链或环境静态密钥回退。此次未读取生产配置/凭据或连接云。010及permissions由独立管理身份初始化，Web不DDL；已有数据前向兼容、Node22/镜像/CI/云传输/并发在I。失败或取消输出仅私有且不可交付，物理引用回收在03/F08，生产预览转换隔离仍待03/I，性能/教学在P。


## L1-F05-03及F05整包

F05整包`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F05`实际执行01/02/03断言并集：230测试、Web/ZIP/preview/collector构建、36组本地HTTP通过，[证据](../../docs/execution/learn/L1-F05-03/attempt-01/review.md)。F05 DONE，累计15子任务，下一项F06-01；Gate均NOT_RUN，www未消费新契约故未重跑。

011提供受信跨科目共享登记（各科目独立asset/binding/批准）、对象/已知源SHA教师分类、全域引用重检/明确退役/冻结回收及输出尝试登记。隐藏不是物理退休；另一科目、当前/工作稿或派生源还引用时保留字节。仅独立管理身份share/retire，专用collector按固定票据删对象后确认，失败保留冻结可恢复；无Web删除入口。reference_epochs为引用写入与回收的独立序列化围栏，不改审批语义指纹；真实多连接争用仍待I。失败/取消的ZIP输出先隔离1天并验当前租约，未知未登记键不删除；个人成果不走此退休函数。

real审批prepare现在只排队；另用`node scripts/production-preview-worker.mjs`、专用learn_conversion_runtime和只读对象身份领取/转换/登记。界面明确刷新状态；子进程无父端DB/OSS凭据、Cookie或额外FD，强制沙箱拒绝网络/私有文件/父进程探测；CPU/文件/FD加RSS/进程/截止监控实际超限终止。macOS监控不是内核硬内存保证。Linux代码需固定LEARN_CONVERTER_IMAGE_DIGEST、本地OCI运行时，默认pull=never及无网络/只读/非root/cap/memory/pids限制；Converter.Dockerfile镜像和OCI/SAE适配实测仍NOT_RUN，不能无沙箱回退或增加云服务。

回收独立入口`node scripts/production-collector.mjs`要求LEARN_COLLECTOR_ENABLED=true、learn_collector_runtime及独立删除对象身份；ZIP/preview/collector各自最小SQL/对象身份，未在本次运行real。空库001—011→permissions独立执行；001/004/005/009对象检查也变化，旧fixture保留数据并换新目录，不仅补011。真实已有数据前向SQL、并发/重试、角色/云传输与回收生产准入留I，性能/教学和发布留P/RELEASE。


## L1-F06-01 阅读、投屏与实训续作

[受控证据](../../docs/execution/learn/L1-F06-01/attempt-01/review.md)：246测试、38组HTTP/浏览器、受影响www21测试及构建通过。F06 IN_PROGRESS，01 DONE；下一项02，全部Gate NOT_RUN。仓库根执行 `node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F06-01`；整包/02/03仍拒绝。

教师班级已开放课次进入 `/teach/classes/:classId/sessions/:sessionId/presenter`，含私人备注、下一学员页、计时及讲义定位。独立 `/present/classes/:classId/sessions/:sessionId` 只含当前课次学员正文；无需学员enrollment，逐次校验授课权、真实试用范围、开放/阶段与必需输入。窗口独立翻页，Arrow/PageUp/PageDown/Home/End/Space及全屏可用，不自动同步/发放/计成绩。切回先清旧视图再确认授权。

学员材料页进入“阅读本课目录、实训与项目续作”。已发布experience每步包含输入/操作/预期/人工检查/失败/保存；获准提示词可复制，工具HTTPS且noopener。缺必需输入仅显示标题及原因。项目关联当前教学日/实训，沿用F03文件与既有交付渠道。位置、自查摘要、计时按设备账号/角色/科目/课次分区，无正文或权限缓存；自查非成绩，内容变更使旧自查失效。

HTTP smoke复用桌面bundled Playwright/Chromium，不自动安装；只允许127.0.0.1，合成工具由route.fulfill替代，其他出站拒绝。截图/记录在 `.artifacts/reading-browser`。真实版本矩阵/设备/课堂/性能留I/P。空库完整001—012再permissions；旧fixture拒绝并保留，已有真实库前向兼容留I。PDF/Word/角色备用包与断网留02/03。


## L1-F06-02 实际PDF Word与角色包

[02证据](../../docs/execution/learn/L1-F06-02/attempt-01/review.md)：255测试、构建、40组本地HTTP/浏览器；实际3类PDF和可编辑Word、逐页PNG及角色ZIP。01/02 DONE，F06 IN_PROGRESS，下一项03，所有Gate NOT_RUN。

受信生成入口：`node scripts/production-document-generator.mjs request.json`；请求如 `{"subjectId":"course","nodeId":"course.chapter-1","kind":"template_docx","blockIds":["course.lesson-1.worksheet"]}`。这是独立生成身份的正式入口，不供Web调用；生产先校验real/环境，不在本轮执行。kind为slides_pdf、guide_pdf、template_docx或教师专用handout_pdf，源只取当前课程；不能从请求传正文/对象键/批准。

生成→登记全部源SHA/配方与条件→可选未批准文件加入审核发布→现有管理“当前文件审批”真实逐页PNG/明确确认→角色下载/ZIP。生成文件不能走旧候选attestation批准，母稿/其他角色批准不继承。新文档默认不可下载，完整讲义仅可另批教师用途；必需模板须独立批准后再配置required。中文/表格/原字段保留，模板更新既有记录，不重复填报成果。

本地生成器依赖既有bundled Python/ReportLab/Python-docx与字体，沿用无网络沙箱；原始输入不转写代替。只支持静态文本/表格/代码，未解析图像/HTML/动态图表失败并保持未发布。完整断网与包级验收留03，真实服务/镜像/设备和教学性能留I/P。

空库001—013再permissions；doc身份learn_document_runtime四具名函数，无表/审批/发布权。生成输入10分钟期限，成功/失败清正文留摘要，过期由collector清理；新asset与独立批准，源/标题/隐藏/环节改变后旧文件/旧包拒绝。ZIP清单新增每文件角色/分类/适用课节环节及发放提示，教师包不授学员分发权。

## L1-F06-03 完整权限与实际断网包

[03证据](../../docs/execution/learn/L1-F06-03/attempt-01/review.md)：262测试、42组HTTP/浏览器、www21测试及构建通过；F06整包DONE，下一项L1-F07-01，全部Gate NOT_RUN。前两轮回执仍只代表各自当轮范围。

`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F06`执行整包和www回归；`--task L1-F06-03`选择本任务适用断言。覆盖直接调用、SSR/hydration、强制预加载、复制、缩略图、GET/HEAD/Range、角色包及实际注销/撤权/换账号。窗口异步复核按代次隔离，错误路由提交前清私有数据；非活动缓存即时清理。

4份角色ZIP在实际浏览器离线和原生进程网络隔离下校验并打开8页PDF/Word；Word表格能编辑、保存、重开。在线对照可达、隔离进程不可达。仅已获准下载的文件可作备用；file://验收查看器不代表整站离线。离线副本无法远程撤回，重新联网须核对当前许可；真实设备/Word、教学、性能、Linux镜像及云端保持待验。

## L1-F07-01 三样章来源与原格式导入

[01证据](../../docs/execution/learn/L1-F07-01/attempt-01/review.md)：271测试/34文件、44组HTTP/浏览器、www21测试和构建通过。当前10项母稿/索引、67原件（含18个六类材料槽位、21原始输入）已进入私有来源库及D02/D06/D16教师工作稿。01 DONE、F07 IN_PROGRESS，下一项02；全部Gate NOT_RUN。

从仓库根运行`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F07-01`。独立显式导入命令为`node zhiqiranxyz/apps/learn/scripts/import-sample-sources.mjs`，仅fixture，写`.artifacts/fde-source-workspace`的PGlite。首次expected值为空；重导须显式提供`--expected-draft <SHA> --expected-sources <SHA>`（值见首次回执），不自动覆盖已有来源或工作稿。启动本地Web并显式选择这个fixture目录，可由本地学习账号在“课程工作稿”读取三日来源。

[私有来源说明](./content/private/fde-samples/README.md)及[清单](./content/private/fde-samples/manifest.json)保原路径/字节/SHA/版本/分类和权利缺项。来源正文只按安全文本子集进入教师/内部工作稿；讲义原称学员版也不自动向学员交付，后续独立学员块须使用新ID。原件不在静态目录、镜像上下文或客户端包中，未创建可下载对象/批准。已核对的作者情境声明不是逐文件平台发布权，仍UNKNOWN_RELEASE_RIGHTS/NOT_APPROVED；数据库来源导入围栏不随普通工作稿编辑解除。

两原PDF、三原Word共10页与独立Word7页已视检。转换器只新增页脚精确自闭合PAGE字段，其他域、外部关系及动态指令仍拒绝。原件未重写，未调用真实WorkBuddy、云服务或计费模型；学员版、分时发放/分包与真实教学仍待02/03/I/P。

## L1-F07-02 独立学员版与分时编排

[02证据](../../docs/execution/learn/L1-F07-02/attempt-01/review.md)。独立学员稿、三份空白可编辑 Word 和26项资源形成六课节、34个用途绑定：D02，D06正常/X01/X02/X03，D16。21份原输入按SHA原样保留，D16十件含PDF/Word/TXT；新稿来源、生成器与字节依赖保存在私有 `fde-edition`，原67件及01来源围栏不变。

从仓库根先运行 `node zhiqiranxyz/apps/learn/scripts/run.mjs build`。需要重建模板时运行 `node zhiqiranxyz/apps/learn/scripts/build-sample-edition.mjs`，随后重新构建；渲染器或学员版构建源变化会使旧配方拒绝读取。显式运行 `node zhiqiranxyz/apps/learn/scripts/setup-sample-edition.mjs`，在专用 `.artifacts/fde-edition-workspace` 创建合成账号、独立审批、仅本地试用和初始课次。重复创建失败而不覆盖已有库；改版使用新的受控目录/审阅流程。启动时显式选择 `LEARN_FIXTURE_DIRECTORY` 指向该绝对目录；本地教师为 fixture-learner，独立复核员为 fixture-reviewer，发布员为 fixture-publisher，学员为 fixture-other。fixture 登录入口在 real 模式关闭。

教师在 `/teach/classes/fde-class-a` 核对学员已有文件，登记文件名与SHA及明确自述。D02须先核对班内当前有效学员 G-V0 保存记录，再单独发放 d02-m04；X01须先核对判断、暂停点、询问和恢复条件，再单独发放 d06-r01。核对记录只存引用、不上传正文、不评分、不自动发放，也不证明实际工具调用。课次、成员、教师权限或当前内容变化会退役记录及对应发放；恢复权限、重放旧请求、重新登记均不会自动恢复旧发放。教师个人投屏也受当前前置约束。正常/X02/X03无法借X01上下文取得R01；已获准文件的人为跨分支使用仍需教学监督。

原件PDF/Word必须走当前用途的真实PNG审批，候选的普通素材审批不能替代。先建立无必需文件的关闭课次试用快照以审阅原件，再将已批准输入设为必需并独立发布，之后才创建/开放课次；中途输入许可不足时实训执行提示被阻断。ZIP保留逐件摘要、用途、来源版本及 LOCAL_CONTROLLED_ONLY/UNKNOWN_RELEASE_RIGHTS 声明；已下载离线字节无法远程收回。

本地受控课程同时要求 fixture 模式及库所有者单独开启的准入标志。015默认关闭，Web/Worker无权修改；real读、管理预览、原件和正式候选都拒绝。这里只允许本任务的本地受控验证，不授予生产、平台公开发布或转发权。正式验收入口：`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F07-02`；该历史轮次尚未登记F07整包/03；当前注册状态见下方03记录。

## L1-F07-03 实际发布物与教学演练

[03及整包证据](../../docs/execution/learn/L1-F07-03/attempt-01/review.md)和[教材索引](./publication-index.md)。95来源页及独立R01形成96页16:9投屏、27份实际PDF（18课件/3教师讲义/6学员指导，共121页）及9份角色清单；62资源/93用途绑定/41原格式用途审批。六课次逐次开启/关闭，合成保存/核对后显式发M04/R01；复盘页另发，D16十原件保留。

从仓库根依次运行 `node zhiqiranxyz/apps/learn/scripts/run.mjs build`、`node zhiqiranxyz/apps/learn/scripts/build-sample-publication.mjs`，再显式 `node zhiqiranxyz/apps/learn/scripts/setup-sample-publication.mjs`。setup只在新专用 `.artifacts/fde-publication-workspace` 本地库创建内容和合成身份，初始六课次关闭，不覆盖已有库。以 `LEARN_FIXTURE_DIRECTORY` 指定该目录启动已有fixture Web；本地学习账号为教师、另一合成账号为学员，教师手动选择课次/发放；不要与旧02工作目录混用。实际9清单写 `.artifacts/publication-cli/file-lists`，清单包含可验证SHA/角色/环节。

`node zhiqiranxyz/apps/learn/scripts/freeze-teaching-checklist.mjs` 固定14项P定义与62文件SHA，结果FROZEN_DEFINITION_ONLY、执行NOT_RUN。`verify.mjs F --task L1-F07-03`及`--task L1-F07`已实际通过：learn288、52组HTTP/浏览器、www21及构建。新集成权限校验明确使用30秒测试预算；不以测试预算宣称接口时延满足SLA。前置权限、离线包与撤权回归包含在本轮中，真实工具/独立复做/试讲和目标设备仍需P真实执行。

## L1-F08-01 运营、本人数据与恢复

[验收证据](../../docs/execution/learn/L1-F08-01/attempt-01/review.md)和[操作手册](./operations-runbook.md)。新增`/workspace/account`、`/manage/operations`，分别提供本人数据、失败请求标识/问题状态和独立运营汇总。本人确认删除/注销，30天内有条件显式恢复；停用/已清理身份不可借旧Cookie、邀请或日志重建。运营默认不读个人正文，问题描述仅本人明确授权指定处理人7天；岗位不扩张课程权限。

016加入生命周期、独立安全日志、维护租约和恢复栅栏。真实PGlite快照/磁盘对象恢复、独立持久提交确认、未知结果拒绝、日常维护/30天备份清理，以及7天孤立临时文件/90天日志规则均有受控执行；真实SSO投递、RDS/OSS、SAE/多实例持久介质及RPO/RTO留I/P。启动fixture时安全归档在`.artifacts/security-archives`，独立于库目录；出现pending保持拒绝，不手工删文件自称恢复成功。

正式本地入口：`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F08-01`，313测试/42文件、58组HTTP/浏览器、www21及构建通过。只有01 DONE、F08 IN_PROGRESS，整包/02/03 runner仍拒绝，下一项02，全部Gate NOT_RUN。

## 2026-10-30 L1-F08-02交付策略受控验收

L1-F08-02已完成本地逐单元Git范围分析、多提交及首次/缺基准全量检查、全运行组合产物清单/证据、阶段门禁、tag/digest及陈旧候选拒绝、持久单环境CAS和兼容回滚策略。325测试/43文件、58组HTTP/浏览器、www21及构建通过；F08仍IN_PROGRESS、01/02 DONE，下一项L1-F08-03。Flow关闭，镜像构建/真实云/发布/多实例和9个Gate仍NOT_RUN。 [本轮证据](../../docs/execution/learn/L1-F08-02/attempt-01/review.md)。本地文件证据和锁仅验证判定逻辑，不是已签认Gate、镜像或SAE分布式协调。原素材、教材、授权与历史回执保持不变。

## 2026-10-30 L1-F08-03及整包受控冻结

L1-F08-03及F08整包完成受控收口：335测试/44文件、58组HTTP/浏览器、www21及构建；当轮verificationId、9项RV切片、6条组合旅程、41项NOT_RUN义务与不可变源码输入冻结。L1-F01—F08八包/24子任务DONE；全部9Gate及课程G0—G4仍NOT_RUN，下一可执行L1-G-F审查；不自动准入I或L2工具。 [本轮证据](../../docs/execution/learn/L1-F08-03/attempt-01/review.md)。源码提交与证据提交分开标识，不将旧回执重绑新HEAD；并行认证规划不混入本任务提交。

## 2026-10-30 L1-G-F审查：FAIL / BLOCKED

L1-G-F审查完成，结论FAIL / BLOCKED：GF-001正式数据库入口未注入安全归档，本人删除/注销在本地real事务策略下回滚；GF-002维护/备份恢复缺正式组装入口及协议驱动；GF-003原94条L1 F原子定义尚无逐条适用性/当轮证据封存。F08包及01/03改为FIX_REQUIRED，02和F01—F07原受控结果保留；当前22子任务DONE、2项FIX_REQUIRED，下一可执行L1-F08-01修复，再重做03冻结/复审。原335测试/58组HTTP/www21与候选617输入哈希复验通过，仅原受控范围；不将其改为完整F验收。其余8个Gate、真实云/性能/教学/发布保持NOT_RUN，I与L2工具不准入。 [本轮审查](../../docs/execution/learn/L1-G-F/attempt-01/report.md)。旧冻结文件与运行回执字节保留，候选作为G-F输入被拒绝；本次仅审查和修订状态，不实施修复或外部发布。

## 2026-10-30 L1-F08-01修复及当前状态

GF-001/002已在F实现及本地受控范围关闭：正式runtime注入独立共享归档，新增独立维护/备份/隔离恢复配置、PostgreSQL协议驱动及管理CLI。350测试/45文件、58组HTTP/浏览器、www21和构建通过；真实PostgreSQL客户端使用替代传输，RDS/OSS/OIDC、共享卷/多实例、真实调度/镜像及RPO/RTO均NOT_RUN。L1-F08-01恢复DONE，F08-03及F08包仍FIX_REQUIRED；GF-003未关闭，L1-G-F保留FAIL/BLOCKED，下一项L1-F08-03修复后重新冻结/复审，不准入I或L2。旧回执和旧候选字节保留，仅原范围。 [本轮证据](../../docs/execution/learn/L1-F08-01/attempt-02/review.md)。

## 2026-10-30 L1-F08-03修复及当前状态

L1-F08-03修复及整包受控验收完成：原94条L1 F定义全部保留，92条含本期适用检查点、2条个人统计定义明确移交L2；209条具名用例分支映射绑定同轮报告/源码/实现摘要，另保留个人尝试及媒体/字幕后续切片。358测试/47文件、58组HTTP/浏览器、www21及构建通过；重跑整包后冻结新候选，49项NOT_RUN义务保留原41项并补4项跨期F、4项真实恢复/负载义务。GF-001/002及GF-003已在本地F范围关闭，F08及01/02/03 DONE；下一可执行L1-G-F重新审查。原G-F FAIL/BLOCKED回执保留，新候选Gate NOT_RUN/NOT_ASSESSED，不能直接进入I或L2。真实云、原生PG客户端、共享卷/多实例、性能/教学/镜像及发布均NOT_RUN。 [本轮证据](../../docs/execution/learn/L1-F08-03/attempt-02/review.md)。

## 2026-10-31 L1-G-F复审及当前状态

L1-G-F重新审查PASS / READY，仅针对源码039cd7331af6616e2c1eb9e3745164743489be14及候选08c02740ee7986915416e8bc90b623c195ae938e16e16acd77dfcc0382f1ff7b。GF-001/002/003已在本地F审查范围关闭；630项输入、8包24子任务、原94定义逐项核对：90条全适用、2条部分适用、2条整体后期，92条含本期适用检查点通过，不宣称94条完整业务全PASS。封存358测试/47文件、58组HTTP/www21及构建复验通过，本轮另复跑33专项通过，未重复整套或重绑回执。49项未验义务全部NOT_RUN，原41项及14项真实教学定义逐项保持。旧FAIL/BLOCKED及新候选内部NOT_RUN占位不改，正式新Gate单独绑定精确源码/候选；其余8Gate、课程Gate、真实云/原生PG/镜像/多实例/性能/教学/发布仍NOT_RUN。下一可执行L2-F09-01（F，本地工具公共框架），本轮不实施；I仅满足G-F前置，真实环境准入、账号/资源及外部动作仍须另行授权。 [本轮审查](../../docs/execution/learn/L1-G-F/attempt-02/report.md)。


## 当前：L2-F01-01个人自学权益

L2-F01-01 DONE / PASS_F_CONTROLLED：个人自学授权、登录领取、领取前有效期规则、管理员授予/续期/撤销、本人权益及管理页面/API已贯通；不创建class/session/member，重复领取不延期，到期/撤销不允许重领重置。恢复复用同一enrollment并保留个人目标/记录；旧管理请求重放不覆盖后续撤销，权益变更取消旧后台/ZIP作业，不因续期复活。SQL017增量、权限最小化、当前课程/职责/身份及CSRF复验，策略和授权进入原安全日志，恢复后关闭领取策略待人工重新准入。379测试/49文件（21本项、358回归），check/test/Web与Worker构建/原HTTP/本项浏览器共5命令通过；实际两名无班账号领取→获准正文→刷新→撤销→同ID恢复→服务器和PGlite目录重启可续读，未创建班级或课次。owner-only受控领取时间切口验证两账号起止相隔7天，Web无该helper权限，实际浏览器同日领取；不冒充真实7天试点。仅01完成，F01包IN_PROGRESS、02/03 NOT_STARTED；共11包/34子任务DONE，下一L2-F01-02仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、媒体/完整前置、课程AI、性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F01-01/attempt-01/review.md)。

使用Node24.22.1执行 `node scripts/verify.mjs F --task L2-F01-01`。只登记01，F01整包/02/03仍拒绝。[API、有效期与权限边界](./docs/self-entitlements.md)；真实环境不自动DDL或种子。


## 当前：L2-F01-02受限课节媒体与映射

L2-F01-02 DONE / PASS_F_CONTROLLED：视频、文字、混合课节与当前任务要求入口贯通；原生播放/暂停、字幕、倍速、分段累计定位与本设备继续位置可用。稳定step/block及时间双向映射，正文/媒体/绑定更新持久held，A→B→A不能复活旧批准；当前编辑者显式校验后新指纹恢复，旧定位拒绝。SQL018增量、受信任媒体登记与Web权限分离；分段/封面/字幕逐项当前会话/本人权益/准确课节play绑定鉴权，Range/HEAD、流中撤销及no-store验证，播放不产生下载批准。401测试/51文件（22本项、379回归），check/test/Web与Worker构建/原HTTP/权益浏览器/媒体浏览器共6命令通过。实际四秒合成WebM解码、VTT、1.5倍速、双向定位、继续位置、正文修订阻断→编辑者重验恢复、旧指纹及撤销均有浏览器证据；不冒充10分钟720p性能或真实教学。仅01/02完成，F01包IN_PROGRESS、03 NOT_STARTED；共11包/35子任务DONE，下一L2-F01-03仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、生产媒体处理、账号跨设备进度、完整个人前置、提交评价、性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F01-02/attempt-01/review.md)。

使用Node24.22.1执行 `node scripts/verify.mjs F --task L2-F01-02`。仅登记01/02，F01整包/03仍拒绝。[API、SQL018与媒体边界](./docs/study-media.md)；真实环境不自动DDL或种子。


## 当前：L2-F01-03及完整F01受控DONE

L2-F01-03及完整F01 DONE / PASS_F_CONTROLLED：交付个人前置图、提交型/规则型/导师确认型独立结果契约、当前引用/循环/起点及必需输入可达校验。管理端显式校验发布、CAS/持久幂等和草稿保留；底层资源/依赖/媒体/任务逐次本人图鉴权，缺口及补齐路径可见。课堂实际发放不解锁同账号自学，旧结果行/客户端伪造/AI初评不冒充人工；三生产者DB执行权分离，导师需当前指派。回执追加并绑定来源指纹，撤回上游会持久撤回下游及取消旧作业，资格A→B→A不复活旧确认；来源更新与恢复held后显式重验，保留历史结论。SQL019增量/RLS/最小权限/安全归档，真实提交/规则引擎/导师队列仍由F03接入。03与完整F01各424测试/53文件、7命令通过；03具名23断言、完整F01共66断言，实际权益/媒体/前置图三浏览器及原HTTP回归通过，本地F01候选绑定当前源码。完整F01仅涵盖权益、三种课节与前置/结果契约；不称F03端到端任务结果完成。共12包/36子任务DONE，下一L2-F02-01仅F；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/媒体处理/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F01-03/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F01-03` 与 `verify.mjs F --task L2-F01`；[SQL019、独立结果角色和接口边界](./docs/personal-prerequisites.md)。本地候选不提高阶段Gate，真实生产者、云和部署不由该命令启动。


## 当前：L2-F02-01人工目标与原始基线

L2-F02-01 DONE / PASS_F_CONTROLLED：本人可手工建立目标、可用时间并逐步填写场景/受众/成果/完成标准；未知时间null与明确0分开，不虚构计划、欠课或能力。基线任务/状态/原文/耗时/允许及实际工具由本人填写，声明后追加不可变记录与当时目标快照，不从课程或AI代填；不会/未完成及空原文/未知耗时可保存，自述完成不写能力通过。独立工具用户无需课程权益，关联只引用已有本人有效自学授权，撤销/到期不删除个人目标或基线。SQL020增量、本人分页、当前身份/CSRF/64KiB校验、账号/目标行锁、CAS/持久requestId及未知原请求确认、Web最小权限、本人导出/软删除恢复/到期清理/匿名化及恢复重放衔接。450测试/55文件（26本项、424回归）、check/test/Web与Worker构建/原HTTP/权益/媒体/前置/目标四浏览器共8命令通过；实际丢响应后同请求确认只有一条原始记录，原文/快照经目标改写及服务器/PGlite重启保留，双用户隔离、课程撤销、本人导出、1366/390与会话失效清除通过。人工来源为本人声明，不是站外内容溯源鉴定；实际AI/评价/成果工作流未代验。F02包IN_PROGRESS、仅01 DONE，02/03 NOT_STARTED；共12包/37子任务DONE，下一L2-F02-02仅F。F01仍按原56cbe2d整包回执受控DONE，L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/多实例/恢复环境/目标容器/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F02-01/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-01`；[SQL020、本人页面/API与隐私边界](./docs/personal-goals.md)。仅登记01，F02整包/02/03仍拒绝，真实环境不自动DDL或种子。


## 当前：L2-F02-02账号续学、必修与复测

L2-F02-02 DONE / PASS_F_CONTROLLED：本人稳定账号/授权/课节持久保存阅读块、累计播放位置、原样课节草稿与准备状态，当前同源CSRF/本人授权/媒体及阅读逐项鉴权、64KiB与字段边界、CAS及持久UUID保护。内容纠错及显式重验不重置记录，课程失效不删除原创数据，当前锁定课节隐藏记录而不阻断其他可达课节；本人导出及账号清理/恢复重放贯通。编辑者显式配置当前图的必修/复测，全部必修及指定人工确认才显示本轮课程任务完成，复测待办独立；新增必修保留旧记录，语义相同未撤回的可信结果保留，实质条件改变不推断等价。SQL021增量/RLS、Web检查facade与独立结果生产者隔离，无客户端勾选达标、掌握或颁证。480测试/57文件（30本项、450回归）、check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学五浏览器共9命令通过；实际两个同账号上下文、他人拒绝、合成视频解码/账号定位、正文纠错、人工确认/独立复测、新必修及服务器/PGlite重启/新登录/导出/1366与390/会话失效清除通过。结果只经本机独立类型契约测试口输入，不称F03真实提交/评价器/导师队列完成。F02仅01/02 DONE、03 NOT_STARTED，包IN_PROGRESS，共12包/38子任务DONE；下一L2-F02-03仅F。L1-G-F仍仅039cd733原候选PASS/READY，其他8Gate、真实SSO/原生PG并发/多实例/独立恢复/云/目标容器/性能/教学/发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F02-02/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-02`；[SQL021、API与结果/隐私边界](./docs/account-continuation.md)。仅01/02登记，F02整包/03仍拒绝；真实环境无自动DDL。


## 当前：L2-F02-03与完整F02受控完成

L2-F02-03及完整F02 DONE / PASS_F_CONTROLLED：账号续学暂停/恢复、状态修订代次与课节CAS、双客户端冲突保留/比较/明确采用、原请求UUID幂等、只读确认及保存中断恢复贯通。SQL022检查facade、账号/授权行锁、原入口撤权、最小回执与隐私清理/恢复重放；暂停不改访问期、不清原文或待办、不产生欠课/失败/达标/颁证。标签页sessionStorage恢复副本绑定当前本人/课程/授权，最长24小时；先确认身份再明确恢复，未知请求冻结同UUID/正文，applied只读确认，not_found不推断零次执行；显式退出或失效清理。服务器/PGlite真实重启保留暂停与原文，新会话恢复不覆盖记录。03与完整F02各518测试/60文件、10命令、原HTTP及权益/媒体/前置/目标/续学/恢复六浏览器通过；03具名38断言、整包94断言。同账号两个真实浏览器上下文交错冲突后明确采用一致，实际视频暂停，旧状态代次即使带新课节修订仍拒绝；提交成功后丢响应与未发出即中断均经同标签页重载恢复，只读确认不重复POST，明确原请求重试只写一修订。完整F02候选绑定当前源码，13包/39子任务DONE，下一L2-F03-01仅F。F03实际成果/评价/导师队列、原生PG并发/多实例/SSO/独立恢复/CI干净安装/目标镜像/同步耗时/性能/真实教学未验；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate及发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F02-03/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-03` 和 `verify.mjs F --task L2-F02`；[SQL022、暂停恢复与保存中断边界](./docs/continuation-recovery.md)。下一L2-F03-01，仅F，真实环境无自动DDL或外部发布。


## 当前：L2-F03-01个人尝试与原始成果受控完成

L2-F03-01 DONE / PASS_F_CONTROLLED：独立个人实践不绑定课程；本人目标/自学授权/任务创建固定条件快照，精确文本、附说明HTTPS外链、实际工具/AI/帮助/用时/来源声明，受控文件预约/流量/格式/实际长度与SHA-256核验、独立lease及显式恢复、20MiB单文件与100MiB合计边界贯通；源码仅保存不执行、不预览或主动抓取外链。CAS、同UUID幂等、明确拒绝保留输入/未知不自动重发、当前本人/CSRF与私有强制附件下载保护；账号清理/导出/恢复重放、课程到期本人原件保留及旧教材快照过滤接通。显式确认后形成不可改写原始成果、清单、快照和摘要，提交型仅写submitted；规则/导师型保留待判定，不造通过/失败/颁证。571测试/63文件（53本项、518前序回归），check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学/恢复/尝试七浏览器共11命令通过，7项新浏览器检查包含真实页面创建/保存/附件/三类提交与隔离。L2-F03包IN_PROGRESS，仅01 DONE、02/03 NOT_STARTED；13包DONE/1包IN_PROGRESS、40子任务DONE，下一L2-F03-02仅F。F03-02完整判定/导师队列及F03-03更新迁移/迟到反馈/线下同管线尚未实现；真实SSO/原生PG并发/多实例/对象不可变部署/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F03-01/attempt-01/review.md)。

SQL023为显式首次安装增量，fixture先检查已安装表，真实Web/Worker无自动DDL。独立个人尝试不强制课程授权，课程尝试固定本人goal/enrollment/task；20MiB单文件/100MiB总量，源码不执行。仅本项登记，F03-02/03及整包仍拒绝；下一L2-F03-02。操作与边界见[个人尝试说明](./docs/personal-attempts.md)。


## 当前：L2-F03-02最终判定与个人导师队列受控完成

L2-F03-02 DONE / PASS_F_CONTROLLED：三类最终判定绑定实际不可改写原件，有限确定规则与创建时固定条件；明确责任导师、逐提交个人队列、独立个人作品本人选择服务并同意送审。导师仅看当前分配的已提交原件和必要依据，主管仅元数据；公开/内部反馈分离，选定证据与实际理由、追加纠错、双修订CAS和同UUID幂等，未知不自动重发。公布连续工作日历/时区，两个工作日截止及站内唯一超时升级持久化；真实本机服务/数据库重启、新会话CSRF轮换及主管重新分配不重置期限。旧结果撤回及下游失效、角色停用/目标删除/擦除/恢复隔离与最小Web/Worker权限贯通。615测试/65文件（44本项、571前序回归），check/test/Web与Worker构建/原HTTP及八浏览器共12命令通过，新增8项浏览器检查。L2-F03包IN_PROGRESS，01/02 DONE、03 NOT_STARTED；13包DONE/1包IN_PROGRESS、41子任务DONE，下一L2-F03-03仅F。样例节假日与受控时钟不等于真实工作日等待或教学验收；原生PG并发/多实例/SSO/角色迁移/私有OSS不可变性/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F03-02/attempt-01/review.md)。

SQL024为显式幂等增量并升级角色授权，真实Web/Worker不执行DDL；Worker仅受限推进站内超时升级。规则实际评价，人工结论绑定明确原件分配、选定证据和理由；独立作品须本人明确送审。公布日历两个工作日，重启/重分配不重置期限；公开与内部反馈分离。01/02已登记，03及完整F03仍拒绝；下一L2-F03-03。详见[判定、队列与时限契约](./docs/evidence-reviews.md)。


## L2-F03整包受控验收

L2-F03-03及完整L2-F03已完成本机受控验收。仅展示标题或图修订号变化保留冻结条件。实质变化暂停旧草稿提交。本人确认后按新条件创建关联草稿，原稿及附件保留。迟到反馈只关联原提交，另一模式成果只记录来源。有效课次由同一管线保存草稿、校验附件并确认提交。L2-F03包为DONE，累计14包和42个子任务DONE，下一项L2-F04-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../docs/execution/learn/L2-F03-03/attempt-01/review.md)。

SQL025接在SQL024之后执行。迁移保留旧原件并创建新草稿。线下按当前课次权限进入共用提交管线。 [操作与边界](./docs/attempt-transitions.md)。
