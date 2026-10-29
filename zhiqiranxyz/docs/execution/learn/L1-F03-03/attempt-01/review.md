# L1-F03-03及课程包整包受控复核

2026-10-29（Asia/Shanghai）。输入main/clean，HEAD `bd0ef006a13ce01ae3102d30b425e2d6e87128cf`，验证为本任务dirty实现候选；最终代码/证据提交由Git记录，源码/锁/配置/夹具指纹见[fingerprints](./fingerprints.md)。依据实施计划v2.3.10 L1-F03-03及包级验收、PRD1.4.1 R-COURSE-01/06/07、R-CLASS-01/07、AC-COURSE-01/04/05与AC-CLASS-01、技术2.1.6第6—8章、线下FR02/FR11、AC01/AC17和RV02—06。输出计划2.3.11、技术2.1.7；stage=F，releaseScope=`L1-course-configuration-review-arrangement-current`。owner/reviewer=Codex实现与本地自检，不虚构独立人工签收。

结论：**L1-F03-03与L1-F03整包DONE / PASS_F_CONTROLLED，全部Gate NOT_RUN。** 本轮并集复验01/02/03全部已登记F断言，原01/02证据保留；不把固定产物、SQL预置班级/发放或合成formal准入当真实教材、F04管理操作、云/教学/性能或外部发布通过。完整文件见[changes](./changes.md)，实际命令/退出码与逐文件测试见[runner receipt](./runner/receipt.json)，未执行义务见[handoffs](./handoffs.md)。

## 1. 子任务断言与实测

| assertionId | 来源 / 预期 | 实现与实测 | 结论 |
| --- | --- | --- | --- |
| F0303-EDIT | R-COURSE-01、FR02、AC-COURSE-01；无代码编排 | 实际管理面板及POST arrangement提供添加共享课节引用/分组、名称编号、同级上下移动、换分组、隐藏恢复、移除节点及子节点；保留源课节/块ID和分类。只改工作稿，显式editor、同源CSRF和expectedDigest；无职责403、陈旧409、树环/错引用拒绝。空目录可暂存但不能发布 | PASS_F_CONTROLLED |
| F0303-SQL | FR02/RV05；不能只靠UI | 严格输入/服务校验之外，005里的准备函数同事务检查必需课节缺失/隐藏/环；直接调用实际PG函数验证隐藏依赖反例也拒绝；服务层另覆盖循环反例，可见目录按父子与order稳定排列 | PASS_F_CONTROLLED |
| F0303-INPUT | FR05、AC01、必需输入规则 | 课节requirements.lessons/assets；准备拒绝必需输入缺合法可见同课节/开课下载绑定或未标required，提交沿02核对批准。读取时再验当前条件，输入批准撤销后availability=blocked、课节正文不下发、内容直连也拒绝；教师自己的阅读不被学员下载许可代替或扩权 | PASS_F_CONTROLLED |
| F0303-SHARED | FR02、AC17、RV06；单引用隐藏不误删共享素材 | 同课节多节点和同文件多绑定各自生效；隐藏一处后另一合法引用仍读，隐藏最后一处后对象直连拒绝；物理对象仍ready且未删除。恢复仍检查原分类/条件，学员DTO无讲义/内部答案，源母稿不因目录变动复制或删除 | PASS_F_CONTROLLED |
| F0303-CURRENT | R-CLASS-01/07、AC-CLASS-01；班级不锁旧教材 | 本地实际两个班，一个在读、一个archived且明确alumni_access_enabled，分别权益/成员/课次；同次更新后当前digest和学员正文一致。关闭结课准入或成员到期立即拒绝，归档不延权；旧If-Match拒绝CONTENT_CHANGED/409 | PASS_F_CONTROLLED（受控读取） |
| F0303-DERIVED | RV04、AC17；源变而旧PDF字节未变仍停用 | 固定PDF依赖当前正文，固定ZIP依赖PDF和原始输入。源更新后递归invalid并退役输出下载目标，PDF自身SHA不变但PDF/ZIP均拒绝；A→B→A不恢复invalid，显式新generation及独立新批准后才恢复，审批nonce不沿用历史 | PASS_F_CONTROLLED |
| F0303-COMPOSITE | RV02、AC17；合法外壳不替全体包含项授权 | 已批准的混合件含未发放学员讲评，仍因包含项read权限拒绝；该班明确发放后可用、撤销后又拒绝。对象依赖递归核对每个源对象的下载与当前性，教师源不能借学员文件分类通过 | PASS_F_CONTROLLED |
| F0303-REFERENCE | AC17、RV06；精确包含路径 | use_dependencies固定source binding/conditionDigest/releaseNonce；即使相同正文另一合法路径仍可读，包含了隐藏路径的复合件仍拒绝，不能用“任意一个可见引用”替整体授权 | PASS_F_CONTROLLED |
| F0303-HISTORY | R-COURSE-06、FR11；只有当前内容 | 无历史正文/回退接口，原已发布候选payload清空且不供预览重放；API显式version/candidateId/digest/asOf/rollback参数400，旧摘要409，移除/隐藏node直链404。稳定节点/块ID不随改名/排序变化，页面旧锚点缺失引导回当前目录 | PASS_F_CONTROLLED |
| F0303-AUTH | AUTH/USE、SQL职责 | arrangement实际API匿名401、CSRF拒绝、有效editor保存及陈旧409；PG SET ROLE证明Web不能写/读派生代数表、登记generation或调用原base授权绕过当前检查。新表RLS及具名端口，个人对象原所有权路径保持，角色由URL固定 | PASS_F_CONTROLLED |
| F0303-REGENERATE | RV04；草稿不影响当前、新产物另审 | 正文草稿B使旧PDF不能用于新准备，但当前A及其旧合法PDF仍可读；B成功后旧输出拒绝。受信端为当前B登记固定新generation并独立审核，才重新提供当前输出，不由工作稿或登记本身激活下载许可 | PASS_F_CONTROLLED |
| F0303-PROVENANCE | R-COURSE-07、AC17；完整依赖图与分类 | 来源含teacher原件的learner输出准备拒绝，循环的对象来源图拒绝；依赖/摘要/使用条件变动收紧有效性，并使旧候选策略代数失配。算法依赖可信生产者声明，不声称自动解析任意文件隐藏内容 | PASS_F_CONTROLLED |
| F0303-TRIAL | UPDATE-06、R-COURSE-05/07 | 课程对象和共享直连也检查当前trial_access；同课程有效权益但未列入本次内部受众的用户仍拒绝，不能因文件批准或另一引用而越过trial名单 | PASS_F_CONTROLLED |
| F0303-UI / READER | 包级页面/API路径 | 编排面板操作真实CAS API，未保存JSON及只读职责禁用；失败不伪造成功。学员/教师固定角色SSR以同一当前SQL快照返回DTO，private/no-store；稳定目录/块锚点，共享正文无重复DOM ID，输入阻断不显示正文。恢复/登出先清空再鉴权，无浏览器正文持久化；路由保留已解析cohort context，不丢班级/课次或双重编码 | PASS_F_CONTROLLED |
| F0303-HIDDEN | R-COURSE-05、FR02；筹备不制造无关前置 | 未完成的隐藏视频/混合课节保留母稿库，不阻断无关可见内容；恢复显示后仍须媒体类型/就绪和使用条件完整。必需内容若依赖隐藏课节照常阻断，不能用隐藏抹掉已承诺的必修要求 | PASS_F_CONTROLLED |

F03-03包含17个服务/SQL用例、5个新增UI用例；基线105合计127。上述局部断言不将AC-COURSE/CLASS、线下AC01—18、RV全部义务整体记PASS，真实授权/授课/文件生成与I/P矩阵继续移交。

## 2. 整包复核与命令

从仓库根实际执行：

```sh
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F03
```

最终exit0 / PASS_F_CONTROLLED，逐命令日志及测试JSON均在runner目录；等价包入口为`pnpm --dir zhiqiranxyz/apps/learn run verify:f -- --task L1-F03`，本次实际使用Node。三个子任务精确集合均已登记，最终选择并集整包一次完成验证，不为不同任务ID重复全量运行。

| 命令（learn工作目录） | 实测 |
| --- | --- |
| `node scripts/run.mjs check` | exit0，路由及TypeScript通过 |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt目录>/vitest.json` | exit0，15文件127测试全通过，无skip/todo/漏收集 |
| `node scripts/run.mjs build` | exit0，SSR/浏览器构建通过 |
| `node scripts/run.mjs test:smoke` | exit0，19组本地HTTP/SQL/产物检查；实际编排保留旧当前→固定预览/复核→原子发布、有效旧文件批准保留、学员/教师SSR隔离、旧摘要409/历史400/旧node404 |
| `node ../www/scripts/verify-local.mjs` | exit0，www类型、11文件21测试、构建、3公开SSR/私有ID404和hydration/浏览器产物私有标记扫描通过 |

合计148个受控功能测试。Node v24.12.0，根锁/依赖版本未改变，未安装新依赖；没有修改允许目录外受控仓库文件。环境白名单、禁止.env读取与非回环TCP/DNS/UDP出站，真实云/SSO/模型调用0。本机HTTP监听仅127.0.0.1，临时服务与数据目录已关闭清理；没有镜像构建、推送、通知发送、实际对象删除或外部发布。工具日志用时/包体积不是性能验收。

| 子任务 | 本轮整包回归 | 结论 |
| --- | --- | --- |
| F03-01 | 两门合成配置、三媒体模型/角色DTO、稳定ID/安全文本、工作稿持久导入、www独立公开数据仍通过；原回执不改 | DONE，F受控 |
| F03-02 | 候选/预览/审核/指纹与nonce、A→B→A/角色/正式准入拒绝、晚期失败回滚/持久重开及HTTP流程通过；formal正例仍纯本地合成记录 | DONE，F受控 |
| F03-03 | 编排/必需依赖/当前内容/跨班及获准结课/派生与混合交付授权/SSR通过 | DONE，F受控 |

## 3. 失败、限制与未决风险

初次新增SQL的局部记录变量与表别名重名，报`record d has no field binding_id`，统一别名后回归通过；[SQL失败](./preliminary/sql-record-alias-failure.log)保留。第一次类型检查暴露visibleNodes导入和局部变量重名，改名后通过，[原输出](./preliminary/initial-type-failure.log)保留。首次HTTP课程页返回307规范化重定向，继而暴露context被路由JSON解析为对象后按字符串处理而丢失、最终500；改成共享search规范化并以有界JSON传给固定角色服务器函数，加入明确单元回归及实际SSR验证后通过。[首次HTTP机器回执](./preliminary/http-attempt-1-receipt.json)、[第二次](./preliminary/http-attempt-2-receipt.json)及对应http.log保留FAIL，不计通过。后续源码复核收窄隐藏筹备媒体的校验，新增恢复显示反例后最终整包通过；不因中间通过而跳过新变更验证。无自动审批拒绝。

派生产物检查以完整、可信的来源和使用条件清单为前提；固定PDF/ZIP确有固定字节和SHA，但不是实际教学转换或原件预览质量验收，不自动扫描任意压缩包内部隐藏素材。F05/F06必须把实际生成/解析与完整清单登记接到此端口。新generation登记目前只交独立受信管理身份，Web/通用Worker无权自封有效；真实作业委托在相应任务接入。隐藏/移除不删除物理对象，共享对象回收和outbox消费者仍由F05/F08按当前引用重检执行。

本地PG证明受控SQL/权限/原子结果，不证明真实RDS多连接锁争用、死锁/序列化重试、SAE/RAM/STS、跨应用真实SSO/OSS、网络或恢复指标；这些I/P均NOT_RUN。Node22、干净安装、镜像、远端CI未验；www既有Skill路径/Node externalize/chunk警告仍保留，F08/F09收口，未扩大到共享仓库修复。安全文本Markdown子集、实际视频/字幕、真实原件/转换器/下载网关、真实教材/教学和正式交付仍有后续任务，包DONE只覆盖本卡受控功能。

## 4. 状态与下一项

38包/114子任务不变：F01/F02/F03三包9子任务DONE，其余35包105子任务NOT_STARTED；9Gate均NOT_RUN，实际I/P/RELEASE未执行。任务与技术/导航/复核文档同步，前序证据原样保留。

下一可执行任务：**L1-F04-01：交付邀请、课程职责、班级成员、授课教师、结课期限及撤销管理；自学不因此获得班级或被强制加入班级。** 其F03前置已完成，本轮不自动继续F04；按用户要求生成本地Git提交，不推送或外部发布。
