# L1-F07-01 三样章来源核实与受限导入验收

2026-10-30 Asia/Shanghai。依据实施计划v2.3.20 L1-F07-01、技术2.1.16、R-CLASS-04/05/08及线下D02/D06/D16、AC07—09适用切片，输出计划v2.3.21、技术2.1.17。父HEAD `13527d58ff71ddcf09cd522280e33b9d9db78de5`，main起点clean。Codex实现及本地自检，没有独立内容权利人、人工教学或生产签收。

**L1-F07-01 DONE / PASS_F_CONTROLLED；F07包IN_PROGRESS。** 已逐项核对10项母稿/索引，复制67份当前原件（992728字节），包含18个六类材料槽位、21份原始输入和D16教师参考Word；实际导入D02/D06/D16教师工作稿及当前来源登记到本地SQL，关闭重开保留。learn 271/271测试、34文件、44组本地HTTP/Chromium、Web及五个独立入口构建，www 21/21测试/公共SSR及构建通过；10页原件、7页独立Word渲染和1张管理截图已视检。累计19/114子任务DONE，95未开始；6/38包DONE、F07 IN_PROGRESS、31未开始；全部9个Gate仍NOT_RUN。

本任务完成的是来源、权利证据/缺项核查及受限导入。**逐文件平台发布权保持UNKNOWN_RELEASE_RIGHTS，下载NOT_APPROVED**，没有发给学员的正式发布物。不会把“找到文件”、作者原创情境声明、文稿自校或本地格式打开当作平台发布许可、真实Skill调用、独立复做或试讲PASS。下一可执行F07-02可继续独立学员草稿及分时编排；正式发布及下载仍受权利和审批阻断。

## 实现与实测

| 断言 | 本轮执行结果 |
| --- | --- |
| F0701-SOURCES | 10个SRC对应不同实际原件；67原件集合/大小/SHA及原格式核对；D02六输入、D06五输入、D16十输入保留，63项历史定位中10份变化另记，D16补入四项配套 |
| F0701-CLASSIFY | 三日教师来源工作稿，所有正文teacher/internal_answer、节点隐藏、教学NOT_RUN；原称学员讲义也不直接交付，教师Word及答案不降级 |
| F0701-INTEGRITY | 变更/缺失/额外文件、符号链接、路径穿越、伪装PDF/Word在写库前拒绝；原件不重写，工作稿只作安全文本规范化 |
| F0701-RIGHTS | 每文件登记本地导入用途、作者情境声明的实际证据引用或无逐件许可；伪造许可/不存在的声明、跨日槽位/缺SRC拒绝；UNKNOWN不填PASS |
| F0701-IMPORT/CAS | 三日真实正文与67文件metadata同事务导入；工作稿及来源摘要双CAS，来源冲突全部回滚；明确匹配重导保留稳定身份，不存多份教材历史 |
| F0701-AUTH | 无创建/编辑、停用或过期身份拒绝；真实SET ROLE下Web仅有具名函数、无来源表访问，Worker不能导入；不创建学员权益、当前课程、asset/下载目标/审批或发放 |
| F0701-HOLD | 普通编辑即使改review_ready、增加测试目录到达准备SQL，来源候选仍被触发器拒绝；既有受限稳定ID不能改学员身份，导入前候选会退役 |
| F0701-PERSIST | 文件型本地SQL关闭重开，实际来源正文/登记仍在，当前课程为空；独立CLI导入和再次打开同样验证 |
| F0701-PAGEFIELD | 只接受word/footer数字.xml中的精确自闭合PAGE；非页脚PAGE、DATE、额外属性、复合域、INCLUDETEXT、DDE及外部关系/压缩炸弹仍拒绝 |
| F0701-HTTP/ORIGINALS | 实际管理API/浏览器读取三日来源配置，匿名/纯学员及未经授权教师拒绝；真实原件静态路径404，公共客户端包无原稿；2原PDF、3原Word经隔离转换打开10页 |

[最终runner](./runner/receipt.json)、[逐测试JSON](./runner/vitest.json)、[www逐测试](./runner/www-vitest.json)、[HTTP日志](./runner/http.log)、[来源/原件回执](./source-import/receipt.json)、[显式CLI导入](./source-import/cli.json)、[CLI目录再次打开](./source-import/cli-reopen.json)、[独立Word渲染](./word-render/receipt.json)、[18项视检及哈希](./visual-review.json)。完整变更见[清单](./changed-files.json)。F06浏览器与权限回归见[browser-regression](./browser-regression/receipt.json)、[permission-regression](./permission-regression/receipt.json)，旧任务历史证据未修改。

## 来源、使用权与缺项

[十来源及18槽位](./sources.md)、[67件逐文件清单](./inventory.md)、[权利复核](./rights-review.md)、[缺项与移交](./handoffs.md)。外部源目录只读，当前编写计划1.45；早期1.36及63文件指纹仅保历史范围，不能把它们当本轮当前版本。D16补入本地解析核查稿、预制输出/错误案例及两个核查JSON；历史本地检查不是本轮工具执行结果。

[原路径核对](./source-import/origin-audit.json)逐67件比较外部与仓库字节一致。引用159条在本快照内，170条指向范围外但实际存在的本地源（含历史目录），35条外部概念参考保原日期与范围，本轮不联网复核。这些范围外引用未作为本次平台已交付路径；管理端安全文本也不把原始相对链接转换成导航。没有失效必需原件或占位文件冒充交付。

所有原件保存在content/private，未登记网关对象或批准。014将manifest及其摘要与工作稿同事务保存，固定SOURCE_IMPORT_ONLY；普通工作稿编辑不能清掉数据库围栏。当前没有解围接口；后续须具备独立学员版、明确用途/发布权及逐文件审批后再实现受控解围，不给来源文件“临时放行”。Docker上下文排除私有源，公共构建包无源ID/正文/教师Word指纹。窄路径Git属性仅用于保存原件硬换行及原格式字节，源码/现行文档照常检查，另核原件SHA与Git blob。

D02 M04仍为先保存V0再发的来源，D06 R01仍限X01分支，D16 M06历史v0.8与M09/M10冲突原件原样留存；本任务没有提前发放或裁定这些教学输入。分时编排、独立学员版、原件用途批准/交付及三样章演练属于02/03。

## 命令与结果

从仓库根执行：

```bash
node zhiqiranxyz/apps/learn/scripts/verify.mjs F --task L1-F07-01
node zhiqiranxyz/apps/learn/scripts/audit-source-origin.mjs /Users/anray/Documents/Obsidian/FDE相关
node zhiqiranxyz/apps/learn/scripts/import-sample-sources.mjs
node zhiqiranxyz/docs/execution/learn/L1-F07-01/attempt-01/meta-check.mjs
git diff --check
```

首条最终PASS_F_CONTROLLED，包含check、271测试、Web/ZIP/preview/collector/document/sources构建、44组HTTP/浏览器和www21测试/构建。其余分别为PASS_LOCAL_SOURCE_ORIGIN_COMPARISON、PASS_FIXTURE_SOURCE_IMPORT、PASS_LOCAL_META和Git检查通过。CLI首次写独立.artifacts/fde-source-workspace，重导必须显式给expected-draft/expected-sources；禁止静默覆盖。独立canonical-qa.mjs使用官方documents/render_docx.py及捆绑LibreOffice，在网络deny下渲染三份原Word共7页，只将helper临时目录固定到隔离作业内；没有改renderer或文档内容。根锁/依赖版本不变。

首轮类型缺泛型、测试错误SQL列/准备前置、PAGE误拒和canonical helper强制/private/tmp导致沙箱写拒绝已纠正；来源审查初轮将目录引用当文件未命中，现已按目录存在记录，不虚称原源有死链。原始失败日志保留于[preliminary](./preliminary/f0701-test1.log)。[raw-logs.tar.gz](./raw-logs.tar.gz)封存原始字节，可读日志只清尾空白，见[log-format](./log-format.json)。既有构建chunk大小/Node模块外置非阻断警告保留，无跳过或零执行PASS。

## 风险、Gate及下一项

本任务的受限来源导入无未决阻断；平台逐件发布权、独立学员发布物/输入许可和真实工具/教学仍未完成，不能签发F07整包或阶段Gate。Linux/SAE隔离端/字体、真实RDS并发/身份/前向SQL、SSO/OSS/STS、Node22干净安装/镜像/CI、全部性能/恢复和实际师生/Word设备矩阵仍待I/P/RELEASE。未连接真实云、调用真实计费模型、推送、部署或外部发布。

下一可执行 **L1-F07-02**：D02先V0后M04、D06 X01—X03/R01隔离及D16十原件编排；另制独立学员版，并接通实训步骤、对应输入与许可。不自动开始下一任务。全部9Gate NOT_RUN，F07包IN_PROGRESS。候选绑定见[fingerprints](./fingerprints.md)。
