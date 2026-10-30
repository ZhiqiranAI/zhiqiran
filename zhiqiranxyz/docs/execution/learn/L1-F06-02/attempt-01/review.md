# L1-F06-02 实际PDF Word与角色分包验收

2026-10-30 Asia/Shanghai。输入main/clean，父HEAD `07c981e19d8c6b98735419f266afe7bf1f2e0b29`。依据计划v2.3.18 L1-F06-02、技术2.1.14、PRD1.4.1 R-CLASS-02/03/05/06/08、线下规范1.5.1 FR05/FR12及AC01—04/09/13/16适用切片。输出计划v2.3.19、技术2.1.15。owner/reviewer为Codex实现及本地自检，没有独立人工/真实教学/生产签收。

结论：**L1-F06-02 DONE / PASS_F_CONTROLLED；F06包IN_PROGRESS**。255/255测试、30文件，Web及四个独立构建入口、40组回环HTTP/浏览器通过；实际生成中文课件PDF、指导PDF、教师讲义PDF与原生可编辑Word，5页原生预览、3页HTTP预览和1页独立Word渲染共9张最终图片已视检。学员包包含分别批准的课件/指导/Word，教师讲义另行批准和分包；另有HTTP真实后台学员/教师ZIP。**全部9个Gate NOT_RUN**；累计17子任务DONE、97 NOT_STARTED；5包DONE、F06 IN_PROGRESS、32包未开始。

## 实现及断言

| assertionId | 实测 |
| --- | --- |
| F0602-GENERATE | 受信入口从当前发布课程选择稳定节点/源块，真实ReportLab PDF与Python-docx Word；逐文件SHA/来源正文摘要、角色/环节、配方与代数登记；新文件无target/批准；终态台账只留元数据、不留正文 PASS |
| F0602-APPROVAL | 新生成文件加入当前内容后仍403，旧候选attestation不能批准；逐页真实PNG取回/独立用途确认后才下载；课件/指导/Word各自批准后进学员ZIP，教师讲义单独批准进教师ZIP PASS |
| F0602-ROLE | 学员来源拒绝教师/内部块、错科目节点、重复源与伪造受众；含未发放stage的整体PDF即使单独获批仍不能取；学员不能取教师原件/包 PASS |
| F0602-CURRENT | 标题元数据变化也使旧产物/target和已生成ZIP拒绝；正文依赖与既有隐藏/环节规则继承；A→B→A不复活，重新生成新asset再独立审核 PASS |
| F0602-FAIL | 真实渲染失败/来源中途变化/过期提交均不登记可读asset；writing无字节网关；活动准备被回收保护，失败/到期候选能清理 PASS |
| F0602-SQL | Web/ZIP Worker无源模型/prepare或表权；专用document角色仅4个具名生成函数，不能审批/发布；实际SET ROLE准备通过 PASS |
| F0602-PERSIST | 文件目录SQL关闭重开后保留来源配方/资产、无自动批准 PASS |
| F0602-EDIT | Word打开后原始3字段、中文表格均在；原生单元格编辑、保存、重开后值保持，非扁平图片 PASS |
| F0602-STATIC | 不能解析的必需图片输入实际失败，不发布缺图替代件；静态HTML/脚本等也在渲染器中拒绝，未发起图片网络请求 PASS |
| F0602-HTTP | 构建服务真实生成PDF/DOCX→当前可选未批文件→原件HEAD403→逐页PNG→用途批准→原件SHA/角色ZIP；学员教师讲义直链403 PASS |

[逐测试JSON](./runner/vitest.json)、[机器回执](./runner/receipt.json)、[HTTP产物回执](./http-artifacts/receipt.json)、[四份ZIP独立校验](./archive-review.json)、[9张逐页视检及哈希](./visual-review.json)。[合成产物与来源](./artifacts/generation.json)及[角色包内产物元数据](./artifacts/package-generation.json)分别来自两个受控场景，资产ID各自独立，不把不同请求当同一审批。

## 正式链路与权限

独立受信生成入口为 `node scripts/production-document-generator.mjs request.json`，生产guard先拒fixture；没有Web生成或对象登记权限。请求仅subjectId/nodeId/kind/blockIds，kind固定四种；只有handout_pdf能读教师源且输出teacher，其他源必须独立learner正文。源当前节点/祖先隐藏与跨科目均拒绝，输入受上限及10分钟期限控制。原始资料继续原格式经F05交付，不以转换件代替任务必需原件。

013增加私有生成记录和writing对象，prepare固定当前发布摘要；输入/提交按科目→记录→对象锁序重检。渲染子进程清理服务环境、拒网络、限时/资源；只接本任务JSON/脚本/输出，无DB/OSS身份。写入SHA/大小一致后才原子登记所有源与代数，生成不会创建下载批准。完成/失败清输入正文，到期collector清理，只留来源ID/摘要/条件/配方；无教材历史选择或回退。

生成后先把新文件作为可选未批artifact审核发布，随后现有文件管理独立逐页审阅。需要作为必需输入时，独立批准后再将模板设为required并审核发布；批准前不宣称实训可开始。新PDF/Word不能走历史固定字节候选审批，不继承母稿/其他角色许可。完整讲义默认不下载，只能另批教师用途，学员用途始终拒绝。

ZIP沿用F05当前每文件/逐块与提交重检。清单增加角色、分类、确切绑定、课节/环节及发放提示。mayDistributeToLearner只描述本次获准的学员用途，不授予对任意账号或外部公开分发权；教师备课包不授学员分发权。关闭学员课次后学员文件拒绝，独立教师备课仍需自己的当前批准。已合法下载的本地字节不能远程撤回，离线前重新核对当前清单。

## 命令与结果

仓库根：`node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F06-02`，exit0，**PASS_F_CONTROLLED**。实际子命令：

| 命令（apps/learn工作目录） | 结果 |
| --- | --- |
| `node scripts/run.mjs check` | exit0，路由/TypeScript PASS |
| `node scripts/run.mjs test --reporter=json --outputFile=<receipt>/vitest.json` | exit0，255/255、30文件、0失败/跳过/todo；新增9项 |
| `node scripts/run.mjs build` | exit0，Web、ZIP/preview/collector/document四独立入口 PASS，非镜像构建 |
| `node scripts/run.mjs test:smoke` | exit0，40组（此前38+本次2），含F06-01真实Chromium回归及生成文件实际审批/原件/ZIP |
| bundled Python `render_docx.py ... --output_dir ... --emit_pdf`（显式FONTCONFIG_FILE） | exit0，当前原始Word独立渲染1页，中文/表格可读；[日志](./word-render/render.log) |
| bundled Python stdlib zipfile + pypdf/python-docx | exit0，4份包CRC/每文件大小SHA、角色清单及正文/表格私有标记扫描 PASS |

Node24.12.0、本机bundled ReportLab/Python-docx/Poppler/LibreOffice。根锁及外部工程未改；www未消费新增独立documents子路径，publicConsumer=false，本轮未重跑www。真实云调用0，未装依赖、运行real、构建/拉取镜像、推送、部署或外部发布。

## 缺陷与最终自检

[首轮类型检查](./preliminary/f0602-check1.log)的offeringId null及packageResource方法名已修正，首轮254测试已通过。新增HTTP场景继承前一场景已撤销的试用账号，SQL正确拒绝；只收窄本场景名单，不恢复其成员/权益。ZIP入队的202被测试误当200，按异步契约修正。[首次HTTP回执](./preliminary/first-receipt.json)及[202断言失败](./preliminary/f0602-http2.log)保留。

指定Word渲染器初次字体发现不完整，出现缺字；检查日志与输出后配置系统中文字体及bundled字体目录，最终独立渲染已逐页通过。[原失败图片/PDF](./preliminary/word-missing-font/page-1.png)独立保留，不混入最终视检。最终自检补全源提交锁序、代码缩进、终态输入正文清理、原模板编辑检查、旧ZIP拒绝及学员三类文件分包。最终源码/配置/锁与回执一致，[fingerprints](./fingerprints.md)。本任务受控范围无未解决阻断，不虚构人工签收。

## 风险与移交

- **下一可执行L1-F06-03**：完整直接调用/SSR/hydration/预加载/复制/缩略图/下载与实际断网打开角色包，之后再做F06整包。02只完成生成/审批/分包及适用切片，不提前完成03。
- **所有9个Gate NOT_RUN**，01/02受控完成不签发L1-G-F、生产、工具启动或发布准入。计划同步17 DONE/97未开始。
- 静态生成支持文字/标题/列表/代码与最多6列表格；未解析图片、HTML或动态/图表脚本明确失败。后续正式样章需要的图示须补受控静态处理后复验，不输出缺图版本。
- 实际Linux容器/字体/SAE隔离执行端、RDS多连接争用/序列化重试、既有数据前向SQL及最小身份/SSO/OSS/STS、Node22/镜像/Flow/远端CI均NOT_RUN。镜像定义有Python/库与TrueType中文字体，未将静态配置当部署/安全证明。
- Word/浏览器/投影设备矩阵、真实教材与师生、容量/翻页耗时/并发/恢复留I/P/RELEASE；本轮未测性能或宣称离线AI工具可用。

原始日志逐字节保留于[压缩副本](./raw-logs.tar.gz)，阅读用.log仅去行尾空白/EOF空行；[双副本摘要](./log-format.json)保留核对关系，不改测试结果或错误内容。
