# learn公共SQL与端口边界

## 线上范围前向切换

新空库由独立管理身份按顺序执行 001–049，再执行 `initialization/permissions.sql`。已安装 047 的库依次应用 [048](./initialization/048-retire-offline-teaching.sql) 和 [049](./initialization/049-online-retirement-fence.sql)，已安装 048 的库补做 049，随后执行当前权限脚本。Web 启动、普通 CI 和 Flow 构建均不应用 DDL。

实际切换前核对运行角色及存量，在已演练的窗口停止旧材料包和课堂文档进程。048 撤销线下权益和审批，终止对应授课、预览和材料包租约，保留线上原件审批、对象和内容记录。049 删除退役运行 RPC，收回旧文档角色的档案权限，恢复课程序列对首批开课、内容摘要和受众的校验。线上预览 Worker 和隔离转换器继续注册。历史表、留存字节及 001–048 原始文件保留。

回退镜像时继续使用 049 及当前授权。旧授权脚本因退役 RPC 已不存在而失败。恢复较早备份时，保持目标隔离，在开放前前向迁移到 049，核对实际角色、停用的旧审批与租约及线上批准原件的 GET、HEAD、Range。原生数据库与真实对象存储的恢复和回退待隔离联调验证。

## 历史数据契约

L1-F02提供空库初始化initialization/001-foundation.sql、工作台函数initialization/002-workspace.sql；F03-01补充initialization/003-courses.sql、02补充004-publishing.sql、03补充005-arrangement.sql，然后执行独立管理步骤initialization/permissions.sql，无迁移历史表。真实Web/Push不执行DDL；仅F启动器的本地替身显式执行这些SQL和scripts/fixture-seed.sql，不作为生产流程。002可在已有基础表上更新工作台函数；既有运行角色须由管理身份显式补授该函数执行权。真实RDS执行身份、数据、网络和配置留I01验证。

初始化包含课程/开课安排、可空班级权益、班级/课次、当前内容与资料使用条件、审批/发放nonce、对象登记、个人目标及作业公共模型。self_paced_online必须无class_id；offline_cohort必须关联同课程/开课安排与成员；personal没有课程或班级必填。NULL安全的活动自学唯一约束不允许借NULL重复授权。

运行角色须预先独立配置为非owner、非超级用户、无管理角色继承/建表权限。管理身份先在确认的空库执行001，再按权限SQL显式授权：Web仅能解析访问、入队、取消、工作台摘要及具名课程函数；Worker仅能领取、按有效租约读取输入及提交结果。所有learn表启用RLS并撤销PUBLIC，内部检查函数不授予运行角色；策略函数固定search_path并使用限定表名。F内SET ROLE测试不是生产角色部署回执。生产连接不使用初始化身份。

`createDatabase`要求驱动在同一连接中提供真实事务、回滚及参数绑定。每次事务显式REPEATABLE READ；身份事务设置事务局部actor/surface，结束不泄漏到连接池。会话每请求由统一认证适配器验证，课程/班级/个人权利由数据库当前事实决定。自学不查询班级发放或他人成绩；cohort核对当前课次/成员/nonce；教师无需学员权益，管理预览不转为教师阅读或下载。无有效身份、未支持上下文及未接入的导师/operator权限均拒绝。

`learn_resolve_access`返回内部授权结果，AccessService对外DTO去除objectKey；取流只允许内部回调在授权后访问对象端口。下载核对当前文件SHA-256、条件摘要及审批nonce；安全预览/播放状态为后续处理流水线写入的事实，本任务没有实现PDF转换、HTML清理或HTTP文件网关。后续内容写入/发布/审批/发放必须在同一事务维护摘要、nonce及派生失效，不能由前端设置ready字段冒充处理完成。

持久作业使用受限actor/固定surface、资源/用途/context、源摘要和最长900秒（且不超过认证会话）的委托，不保存Cookie。最多3次领取、租约最长300秒，过期重领增加generation；旧worker/代数、过期租约、取消、停用、撤权和来源变化不能读取或提交。内部readInput只返回当前租约的确切来源；真实Worker对象权限/临时凭据范围仍须I01/I02验证。完成必须指向已登记ready且哈希/所有权正确、源依赖一致的产物，与成功状态和审计同事务提交。常驻执行、转换/产物登记及HTTP入口由后续业务任务实现；本任务不伪造转换结果。

以上SQL只拥有`learn_*`；`tool_*`和`xyz_ai_*`不在此初始化。L1发布后新增领域表时，按技术方案准备兼容且可重复执行的前向SQL，不重跑001、不清库、不创建迁移历史表。本机测试不证明真实RDS并发/池连接隔离、生产RLS部署或时限/恢复指标，这些分别移交I和P。

F02-03工作台函数仅返回本人有效权益和个人目标数量，固定learner入口、同事务身份/快照及停用账号拒绝。该查询由正式SSR/API调用；本地HTTP测试关闭服务、变更本地持久目录后重开并重新登录，验证数量变化和跨用户隔离。它不提前实现L2个人目标编辑或课程页面。


F03-01新增003空库初始化：`learn_course_creators`为创建职责，`learn_course_editors`为逐科目编辑职责，独立于中央账号标记、teacher/read及management/preview。新课程由有效创建职责在同一导入事务创建科目并登记本人该科目编辑职责，期限继承创建职责的当前有效期限；撤销某科目编辑权须撤销对应editor行，不能假定撤销创建权会删除已登记职责。所有新表启用RLS且不授予Web/Worker表访问。管理身份显式应用permissions后，Web仅能执行具名函数，内部角色/账号/期限检查仍有效。

`learn_subject_drafts`每科目一工作稿，以expectedDigest比较及科目行锁处理覆盖冲突，失败整事务回滚，写入无正文审计。`learn_course_ids`仅保留稳定身份种类与受限分类，避免删除/重加将受限ID转为学员内容；不保存旧教材。`learn_current_courses`由004中的受控发布事务维护。导入不会写入当前课程/已发布块/绑定/审批/发放。

当前读取函数校验在读或获准结课成员/期限、教师逐科目职责，逐正文块再调用已有AccessService；个别块拒绝在SQL子事务内转为NULL，其他数据库错误仍传递而非吞掉。管理工作稿返回源路径等必要字段；learner/teacher按白名单构造DTO，learner不含讲义目录、内部答案、未发放讲评、路径或对象键。F03-01功能测试仅以独立管理员SQL布置当前内容来验证读取契约；02已另行贯通实际发布操作及其回执。

真实目标尚无已发布L1数据；001→002→003→permissions只适用于确认的新空库初始化。003不在真实Web启动/Push自动执行；本地fixture仅按独立表存在性执行003。后续若已有数据须按前向兼容变更规则另行准备，不重跑空库脚本或清库。


004新增独立publish_grants（content_review/safety_review/teaching_review/artifact_review/publish）、内部测试账号登记、单调代数、固定候选/预览取回/审核/产物目标、独立formal准入、当前发布状态及outbox。新表RLS且无Web表DML权限，仅具名函数；准入记录只能独立管理身份维护。已有编辑/创建/preview或中央isAdmin不产生审核和发布权；管理工作台按职责显示只读/可编辑内容，教学权仍由固定learner/teacher入口检查。

代数触发器覆盖工作稿、注册文件/对象/来源依赖、当前正文/目录/条件/批准、账号/权益及职责变化。账号只使其相关课程准备失效，不触及其他课程；文件/绑定撤销使对应下载目标inactive，恢复旧布尔/字节/条件不自动激活。内部测试标记撤销或期限缩短只收紧trial_access，恢复标记也须重新准备/审核/发布。

learn_prepare_publish只读已登记固定产物并创建候选目标；learn_review_publish必须匹配当前候选代数和取回记录/独立职责/指纹；learn_publish_subject锁定科目、候选、代数和正式准入后重验并在一事务安装正文/目录/条件与审批、退役失配授权、切换摘要/状态、记录审计及两类outbox。当前目标的approval_nonce沿用候选，publish_nonce也同准备值；成功候选payload清空，不形成教材历史列表。正文/媒体派生完整失效与共享回收由F03-03/F05/F08继续收口，outbox目前只登记待办而不执行通知或对象删除。

本地PGlite执行实际事务、SQL角色、回滚及关闭/重开持久目录；单进程结果不代表RDS多连接锁争用、死锁/序列化重试、云角色或性能通过。real适配器复用同样SQL端口，序列化/死锁交现有错误映射返回可重试503，不隐藏重试或自动回退。发布响应不确定时先查当前摘要/候选状态，不能假定回滚或盲目重复覆盖。


005增加learn_artifact_versions和learn_artifact_use_dependencies，全部RLS/撤销PUBLIC，仅受信管理端可登记完整来源和新generation，未授Web或通用Worker登记权。内容/对象/使用条件变化递归标记受影响输出invalid，并退役下载目标；依赖元数据变动也使旧准备失效。失效代数持久保存，不因旧摘要恢复而变回有效；新generation本身仍不产生下载许可。使用依赖绑定确切binding、conditionDigest、releaseNonce，防止共享的另一合法路径替整个混合件授权。

learn_prepare_publish在同事务再验必需课节/输入及派生图。仅当前可见节点参与准备，隐藏媒体可留筹备母稿；无可见学员课节、必需课节缺失/隐藏/循环和必需输入缺失拒绝。learn_resolve_access封装原基础策略后，再验trial受众、课节输入与派生来源/全体包含项，缺项拒绝；原base函数不授Web/Worker。learn_current_course_snapshot在同一身份/快照取得当前正文、digest和readiness。物理共享对象保持ready，隐藏/移除只撤路径，不直接删除字节。

信任边界：本期只验证预先登记的固定产物及可信来源清单，不自动识别任意PDF/ZIP实际包含内容；完整生成/解析与来源登记由F05/F06对接，受信端须在ready前完整列出来源与必要使用绑定。多来源/复合更新后应显式完成新generation，不能直接翻valid=true沿用旧批准。真实目标仍按确认空库001→002→003→004→005→permissions独立执行，Web/Push不DDL；已上线后变更另走兼容前向SQL，不重跑清库初始化或建立迁移历史。


006（F04-01）新增本科目people_admin、单调人员配置revision、班级标题、授课指派与哈希邀请。第一位管理员由独立DB管理身份设置，不能从Web自举；后续授权仅限本科目和明确期限，不含全局创建职责。邀请收件者由中央会话确定，未登记账号接受时只新增本地active映射，既有停用账号拒绝。正文、Cookie、令牌不写审计；操作/接受事实与权利变更同事务。具名入口people_index/people_command/invitation/my_classes授Web，其余helper不授；所有新表RLS且无Web/Worker DML。

班级配置只建offline_cohort，不能借online offering建班。每人每班最多一条active enrollment；接受新邀请退役旧权益，成员修改仅更新最近一次，已用邀请不重新授予。member/course duty撤销或调整同时退役相关待接邀请，teacher职责撤销或缩短时退役超限班级指派；管理员撤权使其未接受邀请永久失效。访问每请求核查账号/期限/班级/成员/独立课程职责，归档需明确继续访问和期限，既有发放/审批规则不变。无班自学和个人目标不受成员配置影响。

确认空库顺序001→002→003→004→005→006→permissions（独立DB owner），真实现有数据的前向兼容变更在I前另备；本轮未连接云或执行真实SQL。真实并发、角色部署与SSO在I01/I02，性能P01，真实教学P02。F04-02/03尚无课次或发放操作。


007（F04-02）增加课次标题/时间、班级revision、幂等命令回执、发放事件、新发放事实和绑定单调代数/墓碑。001增加stage_key和exact bindingId过滤，004/005把stageKey纳入发布条件及媒体配对检查，006返回本人已开放课次；当前空L1库必须完整001→…→007→permissions，由独立DB管理身份执行。旧真实数据不重跑空库SQL，不自动迁移或清库；I前另备前向兼容SQL。本地旧fixture按字段/鉴权与发布函数指纹拒绝启动，保留原目录并明确选择新目录。

统一delivery helper检查当前课次/课节/offering与binding generation；初始第一代继承开放，新手动项关闭，已退役项无论旧条件/文件/节点A→B→A或删除重加均不能继承。明确重发新增grant行，旧行不改回active；旧learn_releases只用于第一代可信初始化夹具且不授Web，退役后UPDATE active=true拒绝。文件/对象、用途/环节/分类/路径变化收紧发放；普通措辞不退役。Web仅可执行classroom_context/classroom_command/session_materials，不能直接写新表或调用retire/policy helper。

命令锁科目并比较class revision/当前策略指纹，role始终固定teacher且同时验科目职责与本班指派；学员/编辑/管理不能发放。命令回执、事件、审计、发放/停止同事务，重复requestId同参数只回执，改参数409，撤权后拒绝。正文与附件按确切bindingId逐项执行公共AccessService及派生/审批检查；审批与发放独立。初始必需输入无当前下载批准时整命令回滚。真实竞争/锁序/重试和云角色在I；性能与教学在P；本轮没有网关字节交付、Range或线下补记。


008（F04-03）为独立线下事实：occurred_at实际时间<=recorded_at补记时间，资料编号仅接受同班课次对应科目/课节/offering的学员绑定。只写learn_classroom_commands回执、learn_offline_delivery_notes和审计；不写发放/审批/成员权益、epoch、revision、策略指纹或有效事件。记录可描述当前未开放/已撤资料的既往自述，但不证明当时许可或创造当前访问，学员API永不返回这些事实。所有新表RLS，Web仅具名record_offline_delivery；context包装按当前教师权取本科目班级事实，base撤销Web/Worker执行权。

补记和在线发放共享requestId命名空间；先验当前角色/班级/账号，再以科目行锁检查回执、CAS和时间/资料范围，重复同内容仅返回原回执、改内容冲突，撤权后连旧回执也拒绝。事实单独持久，不复制旧教材；未知或删除的绑定编号拒绝，不补建权限。关闭授课实例可补记，已归档班级不额外开放教师写权。当前空L1初始化001—008→permissions；真实现有数据另备前向SQL，真实Web/Push不DDL。实际RDS多连接/锁序和恢复在I/P，不以本地文件目录重开代替。


009（F05-01）增加文件审阅请求/PNG页/逐人逐页取回/幂等决定/file_approval_uses，全RLS/PUBLIC撤权。Web仅具名管理索引、准备、元数据、PNG页、决定，不能登记成功或读源表；可选learn_preview_runtime只有input/register/fail三函数，无审批权。固定management及逐科目artifact_review，每次再验账号/职责。全页取回+明确确认、固定文件/用途/受众/交付条件/单调generation指纹和nonce后，审批/目标/审计/决定人时间同事务；旧命令不复活，撤销/拒绝和源/路径/条件ABA使旧页拒绝。001/005下载鉴权追加file_approval_current；F03 legacy审批不被追认为图片审阅，I前盘点。

当前空库完整001—009及permissions独立执行；旧fixture函数兼容性不符拒绝启动并保留数据，显式换新目录，不仅补009或自动清库。真实现有数据另备前向SQL/角色配置，Web/Push不DDL。受信父端持私有输入/登记端口，原生子进程不持DB/OSS环境，real默认未配置即503；生产worker/元数据/资源隔离留F05-03/I，原件HEAD/Range/ZIP由02接续。195测试和持久目录重开/最小Web及preview角色通过，非真实RDS部署/并发验收。


010（F05-02）增加package_jobs，Web具名download_resource/index、enqueue/status/cancel/package_download，Worker具名claim/input/complete/fail，表全RLS/PUBLIC撤权。download_resource按确切binding调用既有AccessService，再返回仅服务端objectKey/size/SHA和用途指纹；客户端索引只有asset/binding/title。包输入1—16个同科目当前获准原件，64MiB；request hash/source digest/短期委托、单槽领取/3次尝试/单调generation/有效租约，逐块和提交重检。完成同事务登记不可变私有对象/状态/审计，不建普通personal asset；取包按本人/固定角色及全部源当前指纹重新鉴权，状态不暴露源键。

撤销触发器按账号/科目/权益/班级/课次/绑定/角色定位，取消queued/running/succeeded旧包且不可因旧事实恢复而复活；独立教师包不依赖学员开放。委托仅约束生成，完成后用户每次新中央SSO及来源重检；旧登录Cookie不保存。取消成功包使旧链接失败，输出物理回收留F05-03/F08。空库完整001—010→permissions独立执行，真实现有数据另备前向兼容/角色配置；本轮实际PGlite和最小Web/Worker正负权限/目录重开通过，不证明RDS多连接锁序、死锁重试或生产部署。


011（F05-03）增加object_subjects、object_security/source_classifications、retired_asset_bytes、reference_epochs、package_output_attempts、object_collections及file_conversion_leases。统一course_object_owned替代原单owner检查（001/004/005/009一并更新），跨科目必须显式分享字节、创建本科目逻辑资源并独立批准；已知教师源SHA即使复制新键也不能作为学员原件。share/retire函数不授Web/Worker/collector，个人资产不可退役。

引用写入/退役/收集先写reference_epochs并锁对象；在REPEATABLE READ下并发新引用导致序列化冲突而非漏见，冻结后asset/binding/draft/current/依赖新引用拒绝。全科目保守检查逻辑ID/源依赖/作业，隐藏不等于可删；退役对象默认进入候选，collector只可next/prepare/finish，物理删成功才标deleted并记录service审计，失败保留ticket/frozen可重试。ZIP输出提前按确切job/generation登记并隔离1天，活跃租约保护，旧worker不能复活已删输出。

conversion角色只有claim/read/finish/fail四个租约函数（15分钟窗口、120秒租约、最多3次/单槽），Web只准备待转换记录和明确刷新。旧可选preview publisher权限只作受信注入端口兼容，生产常驻端使用专用conversion角色，不把其SQL/对象配置传入解析子进程。新表全RLS/PUBLIC撤权；Web/普通ZIP Worker无共享/退休/回收/转换登记权。实际PGlite权限与目录重开已验证，不代表RDS多连接竞争/重试或生产身份部署。空库完整001—011及permissions；真实已有库另备前向SQL，Web/Push不DDL，旧fixture不自动升级/清库。


012（F06-01）新增只读 `learn_projection_scope(class,session)`，Web具名执行，无新表/权益/发放写入。内部projection用当前class_teacher与确切开放课次，按learner_delivery、阶段、来源及必需输入过滤，不直接投出教师原件；trial匹配真实teacher许可，不插伪学员。presenter在同一快照切事务局部teacher追加获准备注。001/003/004/005同步修改，空库完整001—012再permissions；已有库独立前向SQL/角色验收，不能只补012或重跑清库。旧fixture缺projection定义时FIXTURE_SCHEMA_OUTDATED，保留目录。零学员教师/撤权/必需输入/阶段及读取无新增权益事件审批的本地测试通过，真实RDS仍NOT_RUN。


013（F06-02）提供受信prepare_document/document_input/finish_document/fail_document，只有独立learn_document_runtime获执行，无Web/ZIP Worker直接权或表权。预留writing对象与10分钟生成输入，当前科目→记录→对象锁序、CAS重检；提交登记完整内容依赖/版本及审计，不创建下载批准。完成/失败清正文，过期collector清理；模型摘要与来源字段留存，不提供教材历史回退。对象写失败/过期不可读，活动准备受引用保护。

artifact_matches包装器校验当前完整生成配方（正文SHA、标题、节点/角色及归一化环节），current_course更新后退役不符产物/旧target与包，恢复旧文不复活。生成产物不允许旧publish artifact-review直接批准，必须当前文件逐页独立审批。package_input补清单角色/分类/适用课节环节与发放提示；旧内部函数PUBLIC撤权，已有Web旧review入口授权显式撤销。空库001—013→permissions，兼容12本地fixture仅补013；真实已有库前向兼容、角色与RDS争用/序列化重试留I。

F07-01新增`014-course-sources.sql`空库初始化。`learn_course_source_imports`仅保当前私有来源manifest、摘要、导入者及时间；原始字节在受限来源目录，不作为下载网关对象。`learn_import_course_sources`与既有创建/逐科目编辑/工作稿CAS同事务，再核来源摘要CAS；冲突回滚全部写入。所有导入块为teacher/internal_answer且教学NOT_RUN，不生成当前内容、对象许可或审批。

来源记录固定SOURCE_IMPORT_ONLY；候选触发器拒绝创建/恢复候选，导入前已准备的候选退役；普通编辑不能通过删字段或改状态解除围栏，旧受限稳定ID不能降级。后续独立学员版/明确发布权及逐件用途审阅的解围流程留F07-02/03，不预先提供绕过入口。Web只获具名受控导入函数，无来源表SELECT/写权限；Worker不获该函数。真实运行角色、已有数据前向SQL及执行留I，未执行真实DDL。

F07-02新增 `015-controlled-teaching.sql`（完整空库001—015后再permissions）。默认关闭的库所有者准入标志与服务端固定fixture模式共同保护独立学员版；真实连接显式设置real，不因复制fixture库而开放。Web/Worker既无三张新表访问权，也无重命名旧函数的调用权；原014来源围栏保持。

`learn_learning_checkpoints`按课次/学员权益/检查项保存教师对已有文件的核对自述，固定当前内容摘要与请求；不存正文、不产生评分或许可。记录/发放使用班级修订与策略CAS，班内有效参与者须全部具备当前记录；变更成员/教师/课次/内容会退役证据及阶段发放，重放或重批不自动复活。D02 V0与X01询问分别控制自己的环节，授权查询和投屏也检查前置。`learn_record_checkpoint`是唯一新增Web业务入口。生产前向SQL、真实角色、并发重试/竞态及运行环境验证交I，F不执行真实DDL。

F07-03没有新增DDL或权限授权，仍完整001—015。新增27派生PDF逐块记录来源依赖，依赖全部写入后用既有受信 `learn_register_artifact_generation` 登记当前代次，再独立审批每个用途。教师原件新增明确teacher用途，不改变原分类；9角色清单同样绑定当前源块。六课次默认关闭，脚本逐次显式开/关、核对/发放；数据库不自动判断真实学员成果。62资源/93用途的受控演练及全部旧授权反例回归通过，真实多连接/生产数据/环境与教学不代验。[03及整包回执](../../../docs/execution/learn/L1-F07-03/attempt-01/review.md)。

F08-01增加`016-operations-lifecycle.sql`，完整空库001—016后显式permissions；真实已有库须I独立准备前向SQL/角色，不在Web/Push初始化。001统一主体守卫，016再收紧墓碑/停用/恢复边界；允许已验证新SSO身份走原邀请流程，不自动注册。011只有持删除墓碑的个人资产可在冻结状态去标识化技术关联，仍拒绝更改字节/课程分类。账号去标识化事务短暂延迟两项复合外键，提交前恢复立即检查，不解除约束。

Web/ZIP不得调用身份、清理或恢复函数；独立`learn_identity_runtime`接收可信单调事件，`learn_recovery_runtime`负责维护/快照与隔离重放。安全日志只含哈希化状态/当前教材摘要，Web归档票据无原始对象键或正文；真实归档未绑定时安全变更拒绝。冻结恢复会收紧全部历史邀请/期限/职责/许可/nonce，最新中央停用和删除逐项重放，新身份确认不自动恢复权益。本人数据清理及7/30/90天规则见[操作手册](../operations-runbook.md)。本地313测试和实际原生快照恢复不代真实RDS并发/角色/前向SQL或恢复时限验收。


## 当前：L2-F01-01个人自学权益

L2-F01-01 DONE / PASS_F_CONTROLLED：个人自学授权、登录领取、领取前有效期规则、管理员授予/续期/撤销、本人权益及管理页面/API已贯通；不创建class/session/member，重复领取不延期，到期/撤销不允许重领重置。恢复复用同一enrollment并保留个人目标/记录；旧管理请求重放不覆盖后续撤销，权益变更取消旧后台/ZIP作业，不因续期复活。SQL017增量、权限最小化、当前课程/职责/身份及CSRF复验，策略和授权进入原安全日志，恢复后关闭领取策略待人工重新准入。379测试/49文件（21本项、358回归），check/test/Web与Worker构建/原HTTP/本项浏览器共5命令通过；实际两名无班账号领取→获准正文→刷新→撤销→同ID恢复→服务器和PGlite目录重启可续读，未创建班级或课次。owner-only受控领取时间切口验证两账号起止相隔7天，Web无该helper权限，实际浏览器同日领取；不冒充真实7天试点。仅01完成，F01包IN_PROGRESS、02/03 NOT_STARTED；共11包/34子任务DONE，下一L2-F01-02仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、媒体/完整前置、课程AI、性能/教学/发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F01-01/attempt-01/review.md)。

使用Node24.22.1执行 `node ../scripts/verify.mjs F --task L2-F01-01`。只登记01，F01整包/02/03仍拒绝。[API、有效期与权限边界](../docs/self-entitlements.md)；真实环境不自动DDL或种子。


## 当前：L2-F01-02受限课节媒体与映射

L2-F01-02 DONE / PASS_F_CONTROLLED：视频、文字、混合课节与当前任务要求入口贯通；原生播放/暂停、字幕、倍速、分段累计定位与本设备继续位置可用。稳定step/block及时间双向映射，正文/媒体/绑定更新持久held，A→B→A不能复活旧批准；当前编辑者显式校验后新指纹恢复，旧定位拒绝。SQL018增量、受信任媒体登记与Web权限分离；分段/封面/字幕逐项当前会话/本人权益/准确课节play绑定鉴权，Range/HEAD、流中撤销及no-store验证，播放不产生下载批准。401测试/51文件（22本项、379回归），check/test/Web与Worker构建/原HTTP/权益浏览器/媒体浏览器共6命令通过。实际四秒合成WebM解码、VTT、1.5倍速、双向定位、继续位置、正文修订阻断→编辑者重验恢复、旧指纹及撤销均有浏览器证据；不冒充10分钟720p性能或真实教学。仅01/02完成，F01包IN_PROGRESS、03 NOT_STARTED；共11包/35子任务DONE，下一L2-F01-03仅F。L1-G-F仍仅绑定039cd733原候选PASS/READY，其余8Gate及真实SSO/PG并发/云、生产媒体处理、账号跨设备进度、完整个人前置、提交评价、性能/教学/发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F01-02/attempt-01/review.md)。

使用Node24.22.1执行 `node ../scripts/verify.mjs F --task L2-F01-02`。仅登记01/02，F01整包/03仍拒绝。[API、SQL018与媒体边界](../docs/study-media.md)；真实环境不自动DDL或种子。


## 当前：L2-F01-03及完整F01受控DONE

L2-F01-03及完整F01 DONE / PASS_F_CONTROLLED：交付个人前置图、提交型/规则型/导师确认型独立结果契约、当前引用/循环/起点及必需输入可达校验。管理端显式校验发布、CAS/持久幂等和草稿保留；底层资源/依赖/媒体/任务逐次本人图鉴权，缺口及补齐路径可见。课堂实际发放不解锁同账号自学，旧结果行/客户端伪造/AI初评不冒充人工；三生产者DB执行权分离，导师需当前指派。回执追加并绑定来源指纹，撤回上游会持久撤回下游及取消旧作业，资格A→B→A不复活旧确认；来源更新与恢复held后显式重验，保留历史结论。SQL019增量/RLS/最小权限/安全归档，真实提交/规则引擎/导师队列仍由F03接入。03与完整F01各424测试/53文件、7命令通过；03具名23断言、完整F01共66断言，实际权益/媒体/前置图三浏览器及原HTTP回归通过，本地F01候选绑定当前源码。完整F01仅涵盖权益、三种课节与前置/结果契约；不称F03端到端任务结果完成。共12包/36子任务DONE，下一L2-F02-01仅F；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/媒体处理/性能/教学/发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F01-03/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F01-03` 与 `verify.mjs F --task L2-F01`；[SQL019、独立结果角色和接口边界](../docs/personal-prerequisites.md)。本地候选不提高阶段Gate，真实生产者、云和部署不由该命令启动。


## 当前：L2-F02-01人工目标与原始基线

L2-F02-01 DONE / PASS_F_CONTROLLED：本人可手工建立目标、可用时间并逐步填写场景/受众/成果/完成标准；未知时间null与明确0分开，不虚构计划、欠课或能力。基线任务/状态/原文/耗时/允许及实际工具由本人填写，声明后追加不可变记录与当时目标快照，不从课程或AI代填；不会/未完成及空原文/未知耗时可保存，自述完成不写能力通过。独立工具用户无需课程权益，关联只引用已有本人有效自学授权，撤销/到期不删除个人目标或基线。SQL020增量、本人分页、当前身份/CSRF/64KiB校验、账号/目标行锁、CAS/持久requestId及未知原请求确认、Web最小权限、本人导出/软删除恢复/到期清理/匿名化及恢复重放衔接。450测试/55文件（26本项、424回归）、check/test/Web与Worker构建/原HTTP/权益/媒体/前置/目标四浏览器共8命令通过；实际丢响应后同请求确认只有一条原始记录，原文/快照经目标改写及服务器/PGlite重启保留，双用户隔离、课程撤销、本人导出、1366/390与会话失效清除通过。人工来源为本人声明，不是站外内容溯源鉴定；实际AI/评价/成果工作流未代验。F02包IN_PROGRESS、仅01 DONE，02/03 NOT_STARTED；共12包/37子任务DONE，下一L2-F02-02仅F。F01仍按原56cbe2d整包回执受控DONE，L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate、真实云/SSO/原生PG/多实例/恢复环境/目标容器/性能/教学/发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F02-01/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-01`；[SQL020、本人页面/API与隐私边界](../docs/personal-goals.md)。仅登记01，F02整包/02/03仍拒绝，真实环境不自动DDL或种子。


## 当前：L2-F02-02账号续学、必修与复测

L2-F02-02 DONE / PASS_F_CONTROLLED：本人稳定账号/授权/课节持久保存阅读块、累计播放位置、原样课节草稿与准备状态，当前同源CSRF/本人授权/媒体及阅读逐项鉴权、64KiB与字段边界、CAS及持久UUID保护。内容纠错及显式重验不重置记录，课程失效不删除原创数据，当前锁定课节隐藏记录而不阻断其他可达课节；本人导出及账号清理/恢复重放贯通。编辑者显式配置当前图的必修/复测，全部必修及指定人工确认才显示本轮课程任务完成，复测待办独立；新增必修保留旧记录，语义相同未撤回的可信结果保留，实质条件改变不推断等价。SQL021增量/RLS、Web检查facade与独立结果生产者隔离，无客户端勾选达标、掌握或颁证。480测试/57文件（30本项、450回归）、check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学五浏览器共9命令通过；实际两个同账号上下文、他人拒绝、合成视频解码/账号定位、正文纠错、人工确认/独立复测、新必修及服务器/PGlite重启/新登录/导出/1366与390/会话失效清除通过。结果只经本机独立类型契约测试口输入，不称F03真实提交/评价器/导师队列完成。F02仅01/02 DONE、03 NOT_STARTED，包IN_PROGRESS，共12包/38子任务DONE；下一L2-F02-03仅F。L1-G-F仍仅039cd733原候选PASS/READY，其他8Gate、真实SSO/原生PG并发/多实例/独立恢复/云/目标容器/性能/教学/发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F02-02/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-02`；[SQL021、API与结果/隐私边界](../docs/account-continuation.md)。仅01/02登记，F02整包/03仍拒绝；真实环境无自动DDL。


## 当前：L2-F02-03与完整F02受控完成

L2-F02-03及完整F02 DONE / PASS_F_CONTROLLED：账号续学暂停/恢复、状态修订代次与课节CAS、双客户端冲突保留/比较/明确采用、原请求UUID幂等、只读确认及保存中断恢复贯通。SQL022检查facade、账号/授权行锁、原入口撤权、最小回执与隐私清理/恢复重放；暂停不改访问期、不清原文或待办、不产生欠课/失败/达标/颁证。标签页sessionStorage恢复副本绑定当前本人/课程/授权，最长24小时；先确认身份再明确恢复，未知请求冻结同UUID/正文，applied只读确认，not_found不推断零次执行；显式退出或失效清理。服务器/PGlite真实重启保留暂停与原文，新会话恢复不覆盖记录。03与完整F02各518测试/60文件、10命令、原HTTP及权益/媒体/前置/目标/续学/恢复六浏览器通过；03具名38断言、整包94断言。同账号两个真实浏览器上下文交错冲突后明确采用一致，实际视频暂停，旧状态代次即使带新课节修订仍拒绝；提交成功后丢响应与未发出即中断均经同标签页重载恢复，只读确认不重复POST，明确原请求重试只写一修订。完整F02候选绑定当前源码，13包/39子任务DONE，下一L2-F03-01仅F。F03实际成果/评价/导师队列、原生PG并发/多实例/SSO/独立恢复/CI干净安装/目标镜像/同步耗时/性能/真实教学未验；L1-G-F仍仅039cd733原候选PASS/READY，其余8Gate及发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F02-03/attempt-01/review.md)。

Node24.22.1运行 `verify.mjs F --task L2-F02-03` 和 `verify.mjs F --task L2-F02`；[SQL022、暂停恢复与保存中断边界](../docs/continuation-recovery.md)。下一L2-F03-01，仅F，真实环境无自动DDL或外部发布。


## 当前：L2-F03-01个人尝试与原始成果受控完成

L2-F03-01 DONE / PASS_F_CONTROLLED：独立个人实践不绑定课程；本人目标/自学授权/任务创建固定条件快照，精确文本、附说明HTTPS外链、实际工具/AI/帮助/用时/来源声明，受控文件预约/流量/格式/实际长度与SHA-256核验、独立lease及显式恢复、20MiB单文件与100MiB合计边界贯通；源码仅保存不执行、不预览或主动抓取外链。CAS、同UUID幂等、明确拒绝保留输入/未知不自动重发、当前本人/CSRF与私有强制附件下载保护；账号清理/导出/恢复重放、课程到期本人原件保留及旧教材快照过滤接通。显式确认后形成不可改写原始成果、清单、快照和摘要，提交型仅写submitted；规则/导师型保留待判定，不造通过/失败/颁证。571测试/63文件（53本项、518前序回归），check/test/Web与Worker构建/原HTTP及权益/媒体/前置/目标/续学/恢复/尝试七浏览器共11命令通过，7项新浏览器检查包含真实页面创建/保存/附件/三类提交与隔离。L2-F03包IN_PROGRESS，仅01 DONE、02/03 NOT_STARTED；13包DONE/1包IN_PROGRESS、40子任务DONE，下一L2-F03-02仅F。F03-02完整判定/导师队列及F03-03更新迁移/迟到反馈/线下同管线尚未实现；真实SSO/原生PG并发/多实例/对象不可变部署/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F03-01/attempt-01/review.md)。

SQL023为显式首次安装增量，fixture先检查已安装表，真实Web/Worker无自动DDL。独立个人尝试不强制课程授权，课程尝试固定本人goal/enrollment/task；20MiB单文件/100MiB总量，源码不执行。仅本项登记，F03-02/03及整包仍拒绝；下一L2-F03-02。操作与边界见[学习应用个人尝试说明](../docs/personal-attempts.md)。


## 当前：L2-F03-02最终判定与个人导师队列受控完成

L2-F03-02 DONE / PASS_F_CONTROLLED：三类最终判定绑定实际不可改写原件，有限确定规则与创建时固定条件；明确责任导师、逐提交个人队列、独立个人作品本人选择服务并同意送审。导师仅看当前分配的已提交原件和必要依据，主管仅元数据；公开/内部反馈分离，选定证据与实际理由、追加纠错、双修订CAS和同UUID幂等，未知不自动重发。公布连续工作日历/时区，两个工作日截止及站内唯一超时升级持久化；真实本机服务/数据库重启、新会话CSRF轮换及主管重新分配不重置期限。旧结果撤回及下游失效、角色停用/目标删除/擦除/恢复隔离与最小Web/Worker权限贯通。615测试/65文件（44本项、571前序回归），check/test/Web与Worker构建/原HTTP及八浏览器共12命令通过，新增8项浏览器检查。L2-F03包IN_PROGRESS，01/02 DONE、03 NOT_STARTED；13包DONE/1包IN_PROGRESS、41子任务DONE，下一L2-F03-03仅F。样例节假日与受控时钟不等于真实工作日等待或教学验收；原生PG并发/多实例/SSO/角色迁移/私有OSS不可变性/独立清理恢复/干净安装/目标容器/性能/真实教学/独立人工QA未验。L1-G-F仍仅039cd733原候选PASS/READY，旧FAIL/BLOCKED保留，其余8Gate及发布NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F03-02/attempt-01/review.md)。

SQL024为显式幂等增量并升级角色授权，真实Web/Worker不执行DDL；Worker仅受限推进站内超时升级。规则实际评价，人工结论绑定明确原件分配、选定证据和理由；独立作品须本人明确送审。公布日历两个工作日，重启/重分配不重置期限；公开与内部反馈分离。01/02已登记，03及完整F03仍拒绝；下一L2-F03-03。详见[判定、队列与时限契约](../docs/evidence-reviews.md)。


## L2-F03整包受控验收

L2-F03-03及完整L2-F03已完成本机受控验收。仅展示标题或图修订号变化保留冻结条件。实质变化暂停旧草稿提交。本人确认后按新条件创建关联草稿，原稿及附件保留。迟到反馈只关联原提交，另一模式成果只记录来源。有效课次由同一管线保存草稿、校验附件并确认提交。L2-F03包为DONE，累计14包和42个子任务DONE，下一项L2-F04-01（F）。L1-G-F PASS/READY仅绑定039cd733原候选，其余8个Gate及发布为NOT_RUN。 [验收证据](../../../docs/execution/learn/L2-F03-03/attempt-01/review.md)。

SQL025接在SQL024之后执行。迁移保留旧原件并创建新草稿。线下按当前课次权限进入共用提交管线。 [操作与边界](../docs/attempt-transitions.md)。

## SQL026 工具成果固定引用

显式执行 SQL026，再应用当前 `permissions.sql`。SQL026 只新增 learn 引用表和具名函数，正式提交时将引用纳入原提交摘要。SQL 角色无直接引用表权限。 [使用与迁移说明](../docs/tool-evidence.md)

## SQL027 本人成果导出

显式执行 SQL027 后应用当前 `permissions.sql`。导出函数只返回本人的安全投影和可导出附件元数据。 [导出与清单格式](../docs/owner-evidence-export.md)

## SQL028 成果撤销与保留任务

显式执行 SQL028 并重新应用 `permissions.sql`。该迁移扩展现有回收入口及恢复围栏。 [成果撤销、恢复和回收](../docs/evidence-lifecycle.md)

## SQL029 首次复测确认

在 SQL028 后显式应用 SQL029，再重新应用 `permissions.sql`。新表只允许受限 Web 函数访问，已有成果无需回填。迁移后，符合条件的既有提交也要由本人确认。 [首次复测确认](../docs/first-retest.md)

## SQL030 首次复测排期

在 SQL029 后显式应用 SQL030，再应用 `permissions.sql`。原首次确认保留计划 ID，初始状态为待排期。反馈修订触发同一事务内的排期修订失效。 [排期接口及状态](../docs/first-retest.md)

## SQL031 复测待办与实际成果

在 SQL030 后应用 SQL031，再应用 `permissions.sql`。Worker 可领取与投递，Web 可读本人待办及关联成果，运行角色通过受限函数访问。 [复测说明](../docs/first-retest.md)

## SQL032 认证课程映射核查

在 SQL031 后应用 SQL032 和当前 `permissions.sql`。管理查询复用课程编辑权限，以当前学习步骤和前置图计算映射缺项。 [认证规格与资源映射](../docs/certification-specification.md)

## SQL033 认证题库

在 SQL032 后应用 SQL033 及当前 `permissions.sql`。题目正文、答案及复核记录保存在受限表中，Web 角色仅执行分权函数。审核席位由受信任管理员按课程、角色和有效期登记，应用内没有自授入口。 [题库操作](../docs/question-bank.md)

## SQL034 认证题库蓝图

在 SQL033 后应用 SQL034 和当前 `permissions.sql`。管理查询通过课程编辑权限读取蓝图元数据。紧急退役按题目修订登记，并使相关蓝图进入暂停状态。 [题库操作](../docs/question-bank.md)

## SQL035 个人诊断与练习会话

在 SQL034 后应用 SQL035 及当前 `permissions.sql`。会话与答案通过受限函数按本人课程授权访问。题序、题目修订及规则持久保存。 [个人诊断与练习](../docs/practice-sessions.md)

## SQL036 本人练习表现

在 SQL035 后应用 SQL036 及当前权限文件。报告查询只读取本人当前授权会话，紧急退役的题目暂停该会话报告。

## SQL037 错题复练与收藏

在 SQL036 后应用 SQL037 及当前权限文件。历史来自原始答案，收藏和自评独立保存并绑定本人课程授权代次。

## SQL038 固定模考试卷

在 SQL037 后应用 SQL038 及当前权限文件。模考快照保留固定题目修订及截止时间，读取绑定本人和课程授权代次。

## SQL039 模考作答与交卷

从 SQL038 前向应用一次 SQL039，再应用当前权限文件。SQL039 保留旧快照。Worker 的模考权限限于执行 learn_mock_sweep()。数据库所有者保留阻断事件接入权限，Web 和 Worker 均无模考表直接读写权限。 [模考试卷及交卷契约](../docs/mock-snapshots.md)

## SQL040 本人模考报告

从 SQL039 前向应用 SQL040，再应用当前权限文件。既有记录按开考时间回填同卷首次和复做，同一时刻以记录 ID 排序。新记录在开考事务内标记。learn_mock_report 只授予 Web 运行角色，摘要和受限复盘分别校验，Worker 沿用到期交卷职责。 [报告与复盘契约](../docs/mock-snapshots.md)

## SQL041 测评补弱与个人复测

从 SQL040 前向应用 SQL041，再应用当前权限文件。测评计划引用本人模考、目标和课程权益代次。复测会话绑定计划修订，保留作答时的练习题引用与实际间隔。模考有效性变化及作答写入触发即时重检，个人待办按当前计划投影。Web 角色仅获准执行受限入口，Worker 权限沿用原模考与实践复测。 [补弱与测评复测契约](../docs/assessment-remediation.md)

## SQL042 题目纠错与恢复围栏

从 SQL041 前向应用 SQL042，再应用当前权限文件。现有退役修订回填为持久限制，原有效时间未知的记录保留待核对。纠错和模考有效性日志追加关联，原答案和分数继续保存在模考记录。备份恢复使用受限安全日志重放精确题目修订限制。个人导出仅包含重新鉴权的测评摘要和计划元数据。 [题目纠错与恢复契约](../docs/question-corrections.md)

## SQL043 认证反馈审核与运营计数

从 SQL042 前向应用 SQL043，再应用当前权限文件。反馈与事件表由受限函数访问。安装后采集新事件，无需回填旧会话。纠错沿用 SQL042 的独立复核与恢复契约。 [反馈、统计与本机验证](../docs/certification-operations.md)

## SQL044–046 首批准入及成果来源

在 SQL043 后依次应用 SQL044、045 和 046，再应用当前权限文件。按当前发布范围明确登记自学内容摘要和受众，运行身份只使用服务端受限函数。SQL045 在撤销内容或受众时失效关联的自学权益，收回资料问答来源、复测租约、导师委托与当前反馈。重新登记后须显式授予本人权益，原委托和引用仍失效。SQL046 按成果关联目标的课程来源拒绝旧 ADP 目标创建个人实践，并在详情、分页、复测及导出时重检。历史数据保留。应用兼容回退时须保留 SQL044–046。 [首批准入与测试](../docs/first-batch-admission.md)
