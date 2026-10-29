# L1-F03-02 固定候选预览、独立审核与当前内容原子发布

2026-10-29（Asia/Shanghai）。输入main/clean，HEAD `6e9a213774bb2d50a283b89518cc13b3d2857691`；实际验证为本任务dirty实现候选，最终代码与证据提交由Git记录。依据计划v2.3.9 L1-F03-02、PRD1.4.1 R-COURSE-05/06/07/08与AC-COURSE-04/05、技术2.1.5第6/8章、线下规范FR11/RV03/RV05及F01 UPDATE-01/02/06、USE/AUTH契约。输出计划2.3.10、技术2.1.6；releaseScope=`L1-course-review-atomic-publish-controlled`，stage=F。执行/复核=Codex实现与本地自检，无独立人工验收或真实教学签收。

结论：**L1-F03-02 DONE / PASS_F_CONTROLLED；F03包IN_PROGRESS，9Gate均NOT_RUN。** 前置01已DONE；不将本地数据库的内容状态切换或合成formal准入记录当外部发布、真实试点、功能/容量/教学Gate或发布授权。文件见[changes](./changes.md)，源码/配置/锁/固定字节与规则摘要见[fingerprints](./fingerprints.md)，逐命令输出与测试JSON见[runner receipt](./runner/receipt.json)。

## 1. 原子断言与结果

| assertionId | 来源 / 预期 | 实现与实测 | 结论 |
| --- | --- | --- | --- |
| F0302-ATOMIC | UPDATE-01/02、FR11；工作稿→候选→审核→原子提交 | prepare固定工作稿/当前摘要、payload、计划、内容绑定/产物指纹、draft/policy代数及publish_nonce；准备和候选审批不写当前正文。publish事务同切当前正文/目录/绑定/下载目标/网站状态、当前摘要、审计/outbox，激活原准备时nonce；候选批准前不能教学下载，成功后可按原有效权益读取 | PASS_F_CONTROLLED |
| F0302-AUDIENCE | UPDATE-06、R-COURSE-05；内部试用须明确受众且不造权益 | trial须content/safety审核及必需文件批准；仅未过期/未撤销内部测试登记且已有课程权益/教师职责的指定用户。另一合法但未指定学员不能读取trial；教师依其身份读讲义，学员DTO无讲义/内部/未发讲评；撤销测试登记收紧trial_access，恢复登记不复活旧许可 | PASS_F_CONTROLLED |
| F0302-PREVIEW | USE-01、技术6.1/8.2；审核同一固定候选 | 管理/学员/教师预览都从候选快照取回，按管理职责鉴权，学员视角投影无教师原件/内部答案/未发讲评/路径/媒体键。审核前需本人该candidateDigest管理预览取回记录；只取学员视角不能作为完整候选取回。取回不产生教学或候选文件下载权，也不证明真人已读完原件 | PASS_F_CONTROLLED |
| F0302-REVIEW | 技术6.1、UPDATE-02；必需输入阻断，可选文件不阻断无关正文 | content/safety/teaching/artifact审核各有独立职责与证据引用。必需产物未批准拒绝提交；可选未批准产物不提供下载，在线正文可独立提交。导入工作稿teachingCheck=verified不产生有效教学审核，当前教学标记由实际审核记录生成 | PASS_F_CONTROLLED |
| F0302-FINGERPRINT | 技术6.1、RV03/05；指纹与nonce一致 | 每个目标按assetId+bindingId+fileSha256+subjectId+audience+purpose+conditionDigest+approvalNonce规范JSON哈希；错误指纹/nonce/陈旧审核序号拒绝，撤销再批准变更序号；成功目标沿用候选同approvalNonce，publish_nonce也不重生成；重复提交409 | PASS_F_CONTROLLED |
| F0302-CONFLICT | UPDATE-01、RV05；工作稿变化后旧准备不得覆盖 | SQL触发器维护单调draft_revision，A→B→A即便最终draftDigest相同也使旧候选失效且移除其payload；新准备也替代旧未提交候选。预期当前摘要和当前候选状态在最终提交重验，不提供教材历史回退API | PASS_F_CONTROLLED |
| F0302-NONCE / REVOKE | RV03/05；旧字节/条件/批准不得复活 | 资产/对象/绑定收紧或当前批准撤销将对应下载目标inactive；文件A→B→A、approved false→true不恢复旧目标。已经审核的候选遇到当前批准撤销即拒绝；新准备生成新nonce并须明确批准，不能从历史任意approved行寻址 | PASS_F_CONTROLLED |
| F0302-POLICY | UPDATE-02、RV05；重验最新事实 | 单调policy_revision覆盖资产/对象/来源依赖、当前正文/目录/条件/批准、账号/权益/职责。文件、发布职责、成员或源依赖在准备后变化均拒绝提交；账号只影响相关课程，不使无关课程候选失效。SQL序列化/死锁沿原端口映射为可重试503，无隐藏重试或内存回退 | PASS_F_CONTROLLED |
| F0302-REUSE | RV03；普通纠错/排序不无故重置其他批准 | 稳定binding身份与条件digest分开；普通标题/排序及不变文件/条件复用当前有效目标和nonce。一条引用release条件变化产生该条新nonce，另一同资产合法引用保留有效批准。候选级审核仍绑定本候选，不跨准备任务迁移 | PASS_F_CONTROLLED |
| F0302-ROLLBACK | UPDATE-02、技术8.2；晚期失败整事务回滚 | 用本地数据库触发器在outbox写入时注入异常，实际验证正文、目录/权限、当前摘要、审计/outbox均回滚、旧当前可读、新候选仍未提交；移除注入后同候选可正常提交。提交后outbox未处理不回退当前或绕过权限；它不等于通知已送达/对象已回收 | PASS_F_CONTROLLED |
| F0302-FORMAL | UPDATE-06、R-COURSE-05；同候选正式准入 | formal需authored、teaching审核，以及独立DB管理身份登记的同candidateDigest/publishNonce/releaseScope教学/功能/容量/试点确认。缺记录或错nonce拒绝，完全匹配的纯合成本地记录通过协议分支；Web无创建准入表权限，真实证据/Gate未生成 | PASS_F_CONTROLLED（协议测试） |
| F0302-AUTH | AUTH-05、技术4/6；岗位职责分开 | 只有editor能prepare；content/safety/teaching/artifact/publish逐科目独立授权，中央isAdmin/教师/编辑不自动审批或发布。固定management路由复验候选科目归属；SET ROLE实际拒绝Web直接读候选表和内部授权helper，只能执行具名API函数。所有新表RLS且撤销PUBLIC | PASS_F_CONTROLLED |
| F0302-PREPARE / MEDIA | 技术6/8、R-COURSE-08；固定产物准备与媒体条件 | 拒绝错科目/受众/开课、未ready对象、来源依赖不匹配、缺少媒体、错误MIME及媒体使用条件比正文阶段宽松；三媒体格式完整性也在准备前检查。只处理已登记固定字节，不调用转换器或私有对象云接口 | PASS_F_CONTROLLED |
| F0302-OUTPUT | 技术6.1、RV03；派生件独立审批 | input.txt与output.txt按各自实际字节登记；只批准输入无法提交必需派生输出，输入指纹不能批准输出。独立输出正确批准后才能同事务激活；源正文工作稿变而旧输出字节不变时新准备拒绝使用旧依赖 | PASS_F_CONTROLLED |
| F0302-PERSIST | SQL端口、R-OPS；固定候选不能仅驻内存 | 实际关闭/重开本地PGlite文件目录，候选快照、审核记录、文件/发布nonce保留，重开后按同一SQL发布成功；不代表真实RDS备份/多连接或恢复时限成绩 | PASS_F_CONTROLLED |
| F0302-API | 技术9、RV05；真实同源接口贯通 | GET/POST /api/manage/courses/:subjectId/publication，匿名401、无职责403、Origin/会话CSRF、严格输入400、冲突409、private/no-store。实际HTTP准备→固定预览→内容/安全/文件审核→trial发布→学员DTO，重复发布409、SQL重开后同nonce已激活，客户端产物无SQL/私有标记 | PASS_F_CONTROLLED |
| F0302-UI | 计划02；实际页面可操作及失败说明 | /manage/courses可编辑工作稿并准备候选，显示独立教学/网站状态、固定配置/摘要/nonce和审核证据，按职责提供按钮；未保存编辑不能准备或提交，formal缺准入不能启用。固定预览取自服务器，切换候选忽略迟到响应；冲突保留证据输入。响应丢失只报告结果未知并要求重读，不能虚称已回滚 | PASS_F_CONTROLLED |

AC-COURSE-04/05及RV03/05仍有F03-03/F05/F06和I/P组合义务，不将以上切片当整条AC通过。完整增删编排/共享引用、必需依赖图、两班与结课当前一致、源更新后的所有旧派生件及包失效仍须03及后续任务收口。

## 2. 实际验证命令及结果

从仓库根执行：

```sh
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F03-02
```

最终退出0 / PASS_F_CONTROLLED。等价包入口为`pnpm --dir zhiqiranxyz/apps/learn run verify:f -- --task L1-F03-02`；本次实际走Node入口。runner依次执行（子命令工作目录apps/learn）：

| 命令 | 实测 |
| --- | --- |
| `node scripts/run.mjs check` | exit 0，路由生成/TypeScript通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt目录>/vitest.json` | exit 0，13文件105测试全部通过、无skip/todo；原81+新SQL/协议19+新UI5 |
| `node scripts/run.mjs build` | exit 0，SSR和浏览器产物构建通过 |
| `node scripts/run.mjs test:smoke` | exit 0，16组实际本地HTTP/持久SQL/客户端边界检查，通过审核/文件指纹/nonce到trial发布与已授权学员读取 |
| `node ../www/scripts/verify-local.mjs` | exit 0，www TypeScript、11文件21测试、构建、3公开SSR/私有ID404及hydration/产物私有标记扫描通过 |

本轮受控测试共126项通过；测试/构建日志用时不是性能验收。fixture启动器继承环境白名单、禁用.env读取和非回环TCP/DNS/UDP，真实云/SSO/模型调用0；本机监听沿用已授权受控测试权限，仅127.0.0.1。镜像未构建、没有推送、没有通知发送或对象删除。Node v24.12.0；无新增依赖、安装、根锁或允许目录外受控仓库修改，使用既有本地缓存。

另实际执行`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F03-03`，按预期exit1 / MISSING_STAGE_ASSERTIONS，不运行未完成任务；整包F03也仍拒绝。

## 3. 失败记录及实际限制

初次SQL回归因共用触发器条件直接访问另一张表的NEW字段而失败44项，修正为按表名分支后通过；[原失败](./preliminary/sql-trigger-failure.log)保留。首轮功能回归另暴露固定fixture先审批后从draft改published导致新撤销规则生效、角色撤销返回403的预期、两个status提示的UI测试定位问题；改为先固定绑定再独立审批，显式测试撤下恢复不能复活批准，按实际职责拒绝码断言及命名提示定位后通过；[原失败](./preliminary/first-feature-failures.log)保留。初次新增测试返回联合类型及PGlite unknown行类型的[类型错误](./preliminary/initial-type-failures.log)补齐实际类型后通过。后续完整验证随源依赖策略与异步预览/未知响应处理变更按影响重跑，最终回执覆盖当前源。没有自动审批拒绝；真实阶段未提前执行。

固定产物均为本地合成TXT字节；output是预先登记的独立输出，未调用PDF/DOCX转换器，不冒充原件栅格预览或实际教学材料。预览取回记录仅证明本账号请求过同候选，不证明人工看完文件/教学审阅；真实原件预览/授权/转换在F05/F06与I/P验收。当前教学状态来自受控审核；真实教学/功能/容量/试点证据仍NOT_RUN，formal正例中四种证据引用均明确LOCAL_TEST且只写本地库。

本地嵌入式PG证明受控事务/权限/回滚/代数结果；真实RDS多连接锁序、死锁/序列化重试、角色网络和SSO/OSS/SAE留I。部分触发器与提交事务会争用同一科目/代数记录，须真实联调验证正确重试，不能用单进程替代；所有性能/时限留P。目标Node22、完整干净安装、正式镜像、远端CI仍NOT_RUN。www既有Skill静态路径/Node模块externalize及chunk警告仍存在，未扩大到共享仓库修复，分别由F08/F09收口。

无通知/清理消费者，本任务只原子登记outbox，未实际发送消息或回收对象；旧候选payload在新稿/新准备/成功提交时清空，不提供历史正文API，策略变化后的拒绝候选由后续新准备/维护处理。www仍读独立公开清单，本轮未更新或向外发布目录数据；教材trial/formal状态不自动转换为公开试看。正式准入表为受信DB管理入口，真实证据导入与受控部署推广由F08、I/P/RELEASE承接，Web不能自建PASS。

## 4. 任务状态与下一项

[阶段移交](./handoffs.md)保留所有未执行义务。现为38包/114子任务：8子任务DONE、106 NOT_STARTED；F01/F02包DONE，F03包IN_PROGRESS（01/02 DONE，03 NOT_STARTED），其余35包NOT_STARTED。9Gate均NOT_RUN，3次实际RELEASE未执行。

下一可执行任务：**L1-F03-03：实现增删排序隐藏、共享引用和必需输入校验；两班及获准结课用户读取同一当前内容，源更新使旧派生件失效，禁止教材历史回退。** 本轮到02止，按用户要求生成本地Git提交，不推送或外部发布。
